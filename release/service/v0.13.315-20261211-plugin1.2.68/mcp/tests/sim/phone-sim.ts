import measuredD1MS from "../fixtures/d1-upload-duration-ms.json" with { type: "json" };
import assert from "node:assert/strict";
import {AsyncLocalStorage,AsyncResource} from "node:async_hooks";
import {mock} from "node:test";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {readFileSync, readdirSync} from "node:fs";
import {randomBytes, randomUUID} from "node:crypto";
import {Miniflare} from "miniflare";
import jpegCodec from "jpeg-js";
import {BridgeEngine, hash} from "../../lib/bridge-engine.ts";
import {FrameUploadPermits} from "../../lib/frame-upload-permit.ts";
import {handleDeviceRequest} from "../../lib/device-api.ts";
import {handleMcp} from "../../lib/mcp-protocol.ts";
import {staticInputQuery} from "../../lib/static-input-freshness.ts";
import {runWithBridgeContext} from "../../lib/bridge-context.ts";

type Fields = Record<string,unknown>;
export type Event = {
  type:string; t:number; pixels?:string; state?:string; action?:string; kind?:string; source?:string;
  latency_ms?:number; rtt_ms?:number; lost?:boolean; fail?:boolean; unsafe?:boolean;
  orientation?:string; width?:number; height?:number; epoch?:number;
  args?:Fields; expect_status?:number; expect_code?:string|string[]; replay?:boolean;
  serverReject?:string; receiptError?:string; legacyReceiptError?:string; wake?:string; expect_refresh?:boolean; expect_refresh_tag?:boolean; advertise_refresh_upload?:boolean; after_refresh?: "registered"|"received"; expect?:Fields;
};
export type Scenario = {
  id:string; events:Event[]; auto_heartbeat?:boolean; no_journal?:boolean; expected_pixels?:string; release_delay_ms?:number;
  fps?:number[]; phase_count?:number; d1_latency_ms?:number[]; stages?:string[]; interruptions?:string[];
};
export const scenarios:Scenario[]=JSON.parse(readFileSync("contracts/freshness-scenarios.v1.json","utf8")).scenarios;
for(const scenario of scenarios){
  const inputs=scenario.events.filter(e=>e.type==="input");
  if(scenario.id==="change_before_click"){
    // Before the new upload, the Worker still issues the A binding. Replay a
    // device refusal; once B commits, the Worker itself must reject admission.
    for(const input of inputs.slice(0,2)){
      input.receiptError="SCREEN_CHANGED_SINCE_IMAGE";
      input.expect={...input.expect,mode:"static"};
    }
    inputs[2].serverReject="SCREEN_CHANGED_SINCE_IMAGE";
  }
  if(scenario.id==="static_120s")for(const input of inputs)input.legacyReceiptError="ABSOLUTE_GEOMETRY_TOO_OLD";
  if(scenario.id==="stop_everything")inputs[0].serverReject="REVIEWED_POINT_NOT_READY";
}
const jpeg=(pixels:string)=>pixels.startsWith("flow:")
  ? jpegCodec.encode({width:16,height:32,data:Buffer.alloc(16*32*4,Number(pixels.slice(5))*5%251)},90).data
  : readFileSync("tests/fixtures/sim-"+pixels+".jpg");
const decoded=(v:unknown)=>v as Fields;
const url="https://offline.invalid";
export const epoch=Date.UTC(2026,11,11);
export function replaceSimClock(sql:string){
  return sql.replace(/CAST\s*\(\s*(?:ROUND\s*\(\s*\(\s*julianday\('now'\)\s*-\s*2440587\.5\s*\)\s*\*\s*86400000\s*\)|\(\s*julianday\('now'\)\s*-\s*2440587\.5\s*\)\s*\*\s*86400000)\s+AS\s+INTEGER\s*\)/gi,"(SELECT now FROM sim_clock)");
}
const currentWorker={BridgeEngine,FrameUploadPermits,handleDeviceRequest,handleMcp};
export function localRuntime(slots=1){
  const names=Array.from({length:slots},(_,i)=>String(i));
  return new Miniflare({modules:true,script:"export default {fetch(){return new Response()}}",
    compatibilityDate:"2026-05-22",host:"127.0.0.1",port:0,
    d1Databases:names.map(name=>"DB"+name),r2Buckets:names.map(name=>"BUCKET"+name)});
}

export async function environment({runtime=localRuntime(),slot=0,workerRoot}:{
  runtime?:Miniflare;slot?:number;workerRoot?:string
}={}){
  try {
    let worker=currentWorker;
    if(workerRoot){
      const read=(name:string)=>import(pathToFileURL(resolve(workerRoot,"lib",name+".ts")).href);
      const [bridge,permits,device,mcp]=await Promise.all(["bridge-engine","frame-upload-permit","device-api","mcp-protocol"].map(read));
      worker={BridgeEngine:bridge.BridgeEngine,FrameUploadPermits:permits.FrameUploadPermits,
        handleDeviceRequest:device.handleDeviceRequest,handleMcp:mcp.handleMcp};
    }
    const raw=await runtime.getD1Database("DB"+slot) as unknown as D1Database;
    const bucket=await runtime.getR2Bucket("BUCKET"+slot) as unknown as R2Bucket;
    await raw.prepare("CREATE TABLE sim_clock (now INTEGER NOT NULL)").run();
    await raw.prepare("INSERT INTO sim_clock VALUES(?)").bind(epoch).run();
    const migrations=resolve(workerRoot??".","drizzle");
    const schema=readdirSync(migrations).filter(f=>f.endsWith(".sql")).sort().flatMap(file=>
      readFileSync(resolve(migrations,file),"utf8").split("--> statement-breakpoint").map(s=>s.trim()).filter(Boolean));
    const rewritten=schema.map(replaceSimClock);
    assert.ok(rewritten.every(sql=>!/julianday\(\s*'now'\s*\)/i.test(sql)),"migration clock leaked");
    await raw.batch(rewritten.map(sql=>raw.prepare(sql)));
    return {runtime,raw,bucket,replaceClock:replaceSimClock,worker,legacy:workerRoot!==undefined};
  } catch(error) {
    await runtime.dispose();
    throw error;
  }
}
// The isolated lab has one clock writer. Repeating this absolute SET after a
// lost loopback response is safe even if D1 already applied it.
export async function writeSimClock(db:D1Database,at:number){
  const write=()=>db.prepare("UPDATE sim_clock SET now=?").bind(at).run();
  try{await write();}
  catch(error){
    if(!(error instanceof TypeError)||error.message!=="fetch failed")throw error;
    console.warn("Simulator clock: local Miniflare fetch failed; repeating the same timestamp once");
    await write();
  }
}
type Env=Awaited<ReturnType<typeof environment>>;
type Geometry={width:number;height:number;orientation:string;orientation_epoch:number};
type Frame={bytes:Buffer;geometry:Geometry;visibility:string;id:string; seq:number; t:number; generation:string; pixels:string; digest:string; probe:string; probeT:number};
type SimTask={t:number; run:()=>Promise<void>};
export type D1Fault={number?:number; sql?:RegExp; at?:number; device?:boolean; delay?:number; fail?:boolean};
export type WireResponse={at:number; route:string; status:number; request?:Fields; reply:Fields};
type MCPResult={structuredContent:Fields;content:{type:string;data?:string}[];isError:boolean};
export class PhoneSim {
  time=0;
  app:"3465"|"3466";
  env:Env;
  service:BridgeEngine;
  owner={id:randomUUID(),label:"offline test"};
  device="";
  private token="";
  scope:Fields={};
  generation=randomUUID();
  ui="other";
  private captureState="active";
  private geometry:Geometry={width:16,height:32,orientation:"portrait",orientation_epoch:0};
  readonly frames=new Map<string,Frame>();
  readonly trace:Fields[]=[];
  readonly readMetrics:Fields[]=[];
  observeResponse?:(record:WireResponse)=>void;
  private queries=0;
  private captureJournal=false;
  private execution=new AsyncLocalStorage<{device?:boolean;journal?:boolean;advancing?:boolean}>();
  private clockQueue:Promise<void>=Promise.resolve();
  private faults:D1Fault[]=[];
  private readonly appliedFaults=new Set<D1Fault>();
  private recording=false;
  plugged=true;
  seq=0;
  intent=0;
  controlEpoch=0;
  captureSeq=0;
  localInputCount=0;
  private protocols:Fields={};
  private boot=randomUUID();
  private readonly hardware=randomUUID();
  private readonly uiGeneration=randomUUID();
  private source?:Frame;
  private head?:Frame;
  private refresh?:{id:string;t:number;expires:number};
  private tasks:SimTask[]=[];
  private phoneErrors:unknown[]=[];
  private broadcasting=true;
  private lastBeat=0;
  private pendingWake=false;
  private wakeSends:number[]=[];
  private staticAt=Infinity;
  private scenario?:Scenario;
  private outputs:MCPResult[]=[];
  private observedReads:{summary:Fields;result:MCPResult;frame?:Frame;authoritative:boolean;generation:string}[]=[];
  private readonly observedClaims:{at:number;authorized:boolean}[]=[];
  private allowed=true;
  private readonly inputs:{at:number;command:unknown;deviceRefusal:boolean}[]=[];
  afterQueryDelay?: (sql:readonly string[])=>void;
  private dbDelay:number|undefined;
  private d1Sample=0;
  private admissionDelay=0;
  private get inDevice(){return this.execution.getStore()?.device===true;}
  private producerContext=new AsyncResource("phone-simulator-device");
  lastClaim:Fields={};
  private constructor(env:Env,app:"3465"|"3466",delay:number,schedule:(delay:number,job:()=>Promise<void>)=>void){
    this.env=env;this.app=app;this.dbDelay=delay;
    // Only this test adapter substitutes D1's clock. All query predicates,
    // triggers, transactions and storage are executed by real local workerd D1.
    const originals=new WeakMap<object,D1PreparedStatement>();
    const statementSQL=new WeakMap<object,string>();
    const before=async(sql:string[])=>{
      if(this.execution.getStore()?.journal)return;
      const fault=this.faults.find(rule=>!this.appliedFaults.has(rule)
        && (rule.device??false)===this.inDevice
        && (rule.at===undefined||this.time>=rule.at)
        && (rule.number===undefined||this.queries+1===rule.number)
        && (!rule.sql||sql.some(query=>rule.sql!.test(query))));
      if(fault)this.appliedFaults.add(fault);
      if(this.inDevice&&!fault)return;
      this.queries++;
      const admission=sql.some(query=>query.includes("action_released AS MATERIALIZED"));
      const latency=fault?.delay??(admission&&this.admissionDelay?this.admissionDelay:
        this.dbDelay??measuredD1MS[this.d1Sample++%measuredD1MS.length]);
      if(latency){
        if(this.inDevice)await this.clock(this.time+latency);
        else await this.runUntil(this.time+latency);
      }
      if(fault?.fail)throw new Error("R7 injected D1 failure");
      this.afterQueryDelay?.(sql);
    };
    const wrap=(statement:D1PreparedStatement,sql:string):D1PreparedStatement=>{
      const result=new Proxy(statement,{get(target,key){
        if(key==="bind")return (...bound:unknown[])=>wrap(target.bind(...bound),sql);
        if(["all","first","run","raw"].includes(String(key)))return async(...args:unknown[])=>{
          await before([sql]);return Reflect.apply(Reflect.get(target,key),target,args);
        };
        return Reflect.get(target,key);
      }});
      statementSQL.set(result,sql);originals.set(result,statement);return result;
    };
    const db={prepare:(sql:string)=>wrap(env.raw.prepare(env.replaceClock(sql)),env.replaceClock(sql)),
      batch:async(items:D1PreparedStatement[])=>{
        await before(items.map(s=>statementSQL.get(s)??""));
        return env.raw.batch(items.map(s=>originals.get(s)??s));
      }} as D1Database;
    this.service=new env.worker.BridgeEngine({db,bucket:env.bucket,schedule,now:()=>epoch+this.time,
      framePermits:new env.worker.FrameUploadPermits(randomBytes(32).toString("hex")),
      readTiming:{now:()=>this.time,sleep:ms=>this.runUntil(this.time+ms)}});
  }
  // READ_PIPELINE_REVIEW_OPUS_20261210.md, lines 102-116: Worker D1 P50 410 / P95 634 ms,
  // atomic snapshots 404-841 ms. Default to the chronological D-only upload
  // samples in DATA_5G_20261209 as a proxy for a round trip, not raw SQL timings.
  static async start(env:Env,{app="3466",d1Delay,schedule=()=>{},seed=42,faults=[],journal=false,
      observeResponse}:{app?:"3465"|"3466";d1Delay?:number;seed?:number;faults?:D1Fault[];
      schedule?:(delay:number,job:()=>Promise<void>)=>void;journal?:boolean;observeResponse?:(record:WireResponse)=>void}={}){
    const sim=new PhoneSim(env,app,0,schedule);
    sim.observeResponse=observeResponse;
    sim.captureJournal=journal;
    await sim.clock(0);
    const code=await sim.service.createPairingCode(sim.owner,"fixture",url);
    const pair=await sim.post("pair",{pairing_code:code.pairing_code,name:"sim",request_id:randomUUID()});
    sim.token=String(pair.device_token);sim.device=String(pair.device_id);
    const broadcast_id=randomUUID(),worker_id=randomUUID();
    const session=await sim.post("sessions",{mode:"broadcast",broadcast_id,request_id:randomUUID(),control_protocol:"share.v1",control_enabled:false});
    const id={bridge_session_id:session.bridge_session_id,broadcast_id,worker_id};
    const claim=await sim.post("worker/claim",{...id,worker_kind:"broadcast"});
    sim.scope={...id,lease_epoch:claim.lease_epoch};
    await sim.bindHardware();
    await sim.beat();
    await sim.grant(true);
    await sim.beat();
    await sim.claim(false);
    sim.dbDelay=d1Delay;
    sim.queries=0;
    sim.d1Sample=(seed>>>0)%measuredD1MS.length;
    if(seed===42)sim.d1Sample=0;
    sim.faults=faults;
    sim.recording=true;
    return sim;
  }
  private async clock(t:number){
    await writeSimClock(this.env.raw,epoch+t);
    this.time=t;
  }
  async post(path:string,body:Fields,extra:Record<string,string>={},status?:number,code?:string|string[]){
    return this.reply(new Request(url+"/v1/device/"+path,{method:"POST",headers:{Authorization:"Bearer "+this.token,
      "Content-Type":"application/json","cf-connecting-ip":this.owner.id,...extra},body:JSON.stringify(body)}),status,code,body);
  }
  private async reply(request:Request,status=200,code?:string|string[],body?:Fields){
    const res=await this.execution.run({...this.execution.getStore(),device:true},
      ()=>this.env.worker.handleDeviceRequest(request,{engine:()=>this.service}));
    const reply=res.status===204?{}:decoded(await res.json());
    const route=new URL(request.url).pathname;
    const reason=decoded(reply.error??{}).code;
    // Pair responses contain a generated token. They are never recorded.
    if(route!=="/v1/device/pair")this.observeResponse?.({at:this.time,route,status:res.status,request:body,reply});
    if(this.recording)this.trace.push({at:this.time,route:route.replaceAll(/[0-9a-f]{8}-[0-9a-f-]{27}/gi,":id"),status:res.status,reason});
    assert.equal(res.status===204&&status===200?200:res.status,status,route+" "+String(reason??""));
    if(Array.isArray(code))assert.ok(code.includes(String(reason)),route+" "+String(reason));
    else if(code)assert.equal(reason,code,route);
    return reply;
  }
  async bindHardware(boot=this.boot){
    const reply=await this.post("hardware/bind",{...this.scope,hardware_id:this.hardware,board_boot_id:boot,protocol_version:"1.0",
      descriptor_version:"fixture",transport:"usb_ncm",lease_epoch_floor:0,capabilities:{"hid.mouse.relative":true,"hid.mouse.click":true,
        "hid.mouse.absolute":true,"sayso.action_geometry.v1":true,"hid.keyboard.system_search":true,"sayso.system_search":true,
        "sayso.system_search.scope_only.v1":true,"sayso.focused_text":true,"sayso.focused_text.no_visual.v1":true,
        "hid.keyboard.ascii_stable":true,"sayso.focused_text_clear_before_input":true,"hid.keyboard.ascii_clear_stable":true,
        "hid.mouse.scroll":true,"hid.mouse.drag_absolute":true,"hid.mouse.drag_absolute.v2":true,"sayso.drag_at":true},led_config:{}});
    assert.equal(reply.bound,true);
    this.boot=boot;
  }
  private async grant(enable:boolean){
    const grant=await this.post("mouse/grant",{...this.scope,control_protocol:"share.v1",intent_seq:++this.intent,
      expected_control_epoch:this.controlEpoch,control_enabled:enable,request_id:randomUUID(),hardware_id:this.hardware,board_boot_id:this.boot});
    if(typeof grant.control_epoch==="number")this.controlEpoch=grant.control_epoch;
    this.allowed=enable;
  }
  private async claim(negotiate=true){
    this.lastClaim=await this.post("mouse/commands/claim",{...this.scope,control_epoch:this.controlEpoch,raw_dispatch_protocol:"raw_mouse_claim_start.v1",
      point_protocol:"paired_mouse_point.v1",spotlight_dispatch_protocol:"spotlight_claim_start.v1",...(negotiate&&this.protocols.source_binding==="v1"?{source_binding_protocol:"v1"}:{})});
    if(this.lastClaim.command_id)this.observedClaims.push({at:this.time,
      authorized:this.allowed&&this.plugged&&this.ui==="other"&&this.captureState==="active"});
    return this.lastClaim;
  }
  private async beat(replay?:boolean,e?:Event){
    const {head,time}=this, seq=++this.seq;
    this.lastBeat=time;
    this.pendingWake=false;
    const quiet=head&&this.source?.seq===head.seq&&this.ui==="other"?time-head.t:0;
    const probe=this.captureState==="active"&&(replay??quiet>=1050)&&head?await this.post("clock-probes",{}):null;
    const reply=await this.post("worker/heartbeat",{...this.scope,control_protocol:"share.v1",ui_generation:this.uiGeneration,
      ui_background:this.ui==="other",input_interrupted:false,heartbeat_seq:seq,capture_state:this.captureState,usb_connected:this.plugged,
      board_boot_id:this.boot,mouse_relay_enabled:true,capture_visibility_generation:this.generation,
      capture_visibility:this.ui==="other"?"waiting":this.ui==="sayso"?"hidden":"protected",read_refresh_supported:true,...(this.app==="3466"?{device_protocols_query:true}:{}),
      ...(probe&&head?{repeated_frame:{is_repeated:true,resolution:"latest_accepted",presentation_seq:seq,presentation_mono_ms:10000+time,
        source_capture_mono_ms:10000+head.t,source_quiet_ms:quiet,source_width:head.geometry.width,source_height:head.geometry.height,source_orientation:head.geometry.orientation,
        source_orientation_epoch:head.geometry.orientation_epoch,source_content_sha256:head.digest,clock_probe_id:probe.clock_probe_id,presentation_offset_ms:0,clock_rtt_ms:10},
        capture_freshness:{sharing_state:"active",callback_idle:true,pending_queue_empty:true,last_callback_processed:true,
          last_callback_age_ms:quiet,last_callback_source_seq:head.seq}}:{})},{},e?.expect_status,e?.expect_code);
    if(e?.expect_status&&e.expect_status!==200)return reply;
    if(!reply.stale_heartbeat)this.protocols=decoded(reply.device_protocols??{});
    this.controlEpoch=Number(reply.control_epoch);
    this.rememberRefresh(reply);
    return reply;
  }
  private rememberRefresh(reply:Fields){
    if(reply.read_refresh){
      const r=decoded(reply.read_refresh),id=String(r.refresh_request_id);
      if(id!==this.refresh?.id){
        this.refresh={id,t:this.time,expires:this.time+Number(r.remaining_ms)};
        this.pendingWake=true;
      }
    }
  }
  private async callback(pixels:string){
    const probe=await this.post("clock-probes",{});
    let bytes=jpeg(pixels);
    if(this.geometry.width!==16||this.geometry.height!==32){
      const decoded=jpegCodec.decode(bytes);
      bytes=jpegCodec.encode({width:this.geometry.width,height:this.geometry.height,data:decoded.data},90).data;
    }
    this.source={id:randomUUID(),seq:++this.captureSeq,t:this.time,pixels,generation:this.generation,bytes,
      digest:await hash(bytes),probe:String(probe.clock_probe_id),probeT:this.time,
      geometry:{...this.geometry},visibility:this.ui};
    this.frames.set(this.source.id,this.source);
    this.staticAt=this.time+1050;
  }
  private async upload(frame:Frame,e:Event){
    const bytes=frame.bytes,refresh=this.refresh&&this.time<this.refresh.expires&&frame.t>this.refresh.t?this.refresh:undefined;
    const meta={...this.scope,frame_id:frame.id,frame_seq:frame.seq,source_seq:frame.seq,capture_visibility_generation:frame.generation,
      captured_at:new Date(epoch+frame.t).toISOString(),capture_age_ms:this.time-frame.t,capture_mono_ms:10000+frame.t,
      ...frame.geometry,native_width_px:frame.geometry.width,native_height_px:frame.geometry.height,
      content_rect:{x:0,y:0,width:frame.geometry.width,height:frame.geometry.height},transform_version:"1",provenance:"device_capture",sampling_reason:"initial",
      content_sha256:frame.digest,capture_clock_verified:true,clock_probe_id:frame.probe,capture_offset_ms:frame.t-frame.probeT,clock_rtt_ms:10,
      ...(refresh?{refresh_request_id:refresh.id,refresh_received_mono_ms:10000+refresh.t}:{})};
    const cap:Record<string,string>=e.advertise_refresh_upload||this.protocols.read_refresh_upload==="upload.v1"?{"X-SaySo-Read-Refresh":"upload.v1"}:{};
    const observed=this.head?.pixels===frame.pixels&&this.head.geometry.orientation_epoch===frame.geometry.orientation_epoch&&!refresh;
    const outOfOrder=Boolean(this.head&&this.head.seq>frame.seq);
    const status=e.expect_status??(outOfOrder?409:200);
    const reason=e.expect_code??(outOfOrder?"OLD_FRAME":undefined);
    const deliver=async()=>observed?await this.post("frame-observation",meta,cap,status,reason):
      await this.reply(new Request(url+"/v1/device/frame",{method:"POST",body:Uint8Array.from(bytes).buffer,headers:{...cap,
        Authorization:"Bearer "+this.token,"Content-Type":"image/jpeg","Content-Length":String(bytes.length),"X-Frame-Geometry":JSON.stringify(meta)}}),status,reason,meta);
    const reply=await deliver();
    if(status!==200)return;
    if(e.expect_refresh!==undefined)assert.equal(Boolean(reply.read_refresh),this.app==="3466"&&e.expect_refresh,"upload refresh negotiation");
    if(e.expect_refresh_tag&&this.app==="3466")assert.ok(refresh,"next capture tagged");
    this.head=frame;
    if(refresh)this.refresh=undefined;
    this.rememberRefresh(reply);
  }
  async mcp(tool:string,args:Fields={}){
    let delay=this.scenario?.release_delay_ms??0;
    const started=this.time,queries=this.queries;
    const legacyClock=this.env.legacy?mock.method(performance,"now",()=>this.time):undefined;
    try {
    const deferred:(()=>Promise<unknown>)[]=[];
    const pending:Promise<unknown>[]=[];
    const invoke=()=>this.env.worker.handleMcp(new Request(url+"/mcp",{method:"POST",headers:{"Content-Type":"application/json","MCP-Protocol-Version":"2026-07-28"},
      body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:tool,arguments:{device_id:this.device,result_projection:"full",...args}}})}),
      {engine:()=>this.service,caller:()=>this.owner,origin:url,retention:false,wallNow:()=>epoch+this.time,performance:{log:()=>{},now:()=>this.time},
        refreshImageReleaseClock:async()=>{if(delay){const target=this.time+delay;delay=0;await this.runUntil(target);}return true;}});
    const res=await runWithBridgeContext({waitUntil:job=>pending.push(job),defer:job=>deferred.push(job)},invoke);
    const body=await res.json() as {result:MCPResult;error?:{code:number;message:string}};
    const result=body.result;
    const summary={at:started,tool,elapsed:this.time-started,queries:this.queries-queries,
      state:result?.structuredContent?.state,reason:result?.structuredContent?.reason??result?.structuredContent?.error??body.error?.message??null,
      images:result?.content.filter(block=>block.type==="image").length,
      usable:decoded(result?.structuredContent?.metadata??{}).usable_for_input??Boolean(result?.structuredContent?.source_point_proof)};
    this.trace.push(summary);
    if(tool==="read_screen"){
      this.readMetrics.push(summary);
      this.observedReads.push({summary,result,frame:this.frames.get(String(decoded(result?.structuredContent?.metadata??{}).frame_id)),
        authoritative:this.allowed&&this.plugged&&this.ui==="other"&&this.captureState==="active",generation:this.generation});
    }
    await this.execution.run({...this.execution.getStore(),journal:true},async()=>{
      await Promise.allSettled(pending);
      for(const job of deferred)await job();
    });
    this.assertPhoneEvents();
    return result;
    } finally {legacyClock?.mock.restore();}
  }
  private enqueue(task:SimTask){this.tasks.push(task);this.tasks.sort((a,b)=>a.t-b.t);}
  load(scenario:Scenario){
    this.scenario=scenario;
    for(const e of scenario.events){
      if(e.type==="input"||e.type==="read")continue;
      const run=async()=>{
        if(e.after_refresh&&!this.env.legacy&&this.app==="3466"){
          const ready=e.after_refresh==="received" ? this.refresh&&this.refresh.t<this.time&&
            (e.type!=="upload"||this.source&&this.source.t>this.refresh.t) : await this.env.raw.prepare(
            "SELECT id FROM sb_refreshes WHERE device_id=? AND capture_generation=? AND state='read_wait' AND expires_at>?")
            .bind(this.device,this.generation,epoch+this.time).first("id");
          if(!ready){
            assert.ok(this.time<e.t+2100,"No "+e.after_refresh+" refresh request for "+e.type);
            this.enqueue({t:this.time+10,run});
            return;
          }
        }
        switch(e.type){
          case "local_input": this.localInputCount++;break;
          case "drop": ++this.captureSeq;this.source=undefined;this.staticAt=Infinity;break;
          case "callback": await this.callback(e.pixels!);break;
          case "upload":{
            const source=this.source;assert.ok(source);
            if(!e.fail)this.enqueue({t:this.time+(e.latency_ms??0),run:()=>this.upload(source,e)});
            break;
          }
          case "geometry":this.geometry={width:e.width!,height:e.height!,orientation:e.orientation!,orientation_epoch:e.epoch!};break;
          case "lifecycle":await this.lifecycle(e.action!);break;
          case "ui":
            if(this.ui!=="other"&&e.state==="other")this.pendingWake=true;
            this.ui=String(e.state);this.generation=randomUUID();this.source=undefined;this.head=undefined;
            this.refresh=undefined;this.staticAt=Infinity;
            break;
          case "heartbeat":
            if(e.lost){this.lastBeat=this.time;this.pendingWake=false;}
            else if(!(e.wake&&this.app==="3465")){
              this.enqueue({t:this.time+Math.floor((e.rtt_ms??0)/2),run:async()=>{await this.beat(e.replay,e);}});
            }
            break;
          case "control":
            if(e.action==="unplug"){this.plugged=false;await this.beat();}
            else if(e.action==="rotate")this.geometry={width:this.geometry.height,height:this.geometry.width,
              orientation:this.geometry.orientation==="portrait"?"landscape_left":"portrait",orientation_epoch:this.geometry.orientation_epoch+1};
            else if(e.action==="allow"||e.action==="stop"){await this.grant(e.action==="allow");await this.beat();}
            else throw new Error("Unknown control action "+e.action);
            break;
          default:throw new Error("Unsupported event "+e.type);
        }
      };
      this.enqueue({t:e.t,run});
    }
  }
  private async lifecycle(action:string){
    switch(action){
      case "lock": case "end_share":
        this.allowed=false;
        this.broadcasting=false;
        await this.post("sessions/"+this.scope.bridge_session_id+"/stop",{...this.scope});
        this.head=undefined;
        return;
      case "pause": case "resume":
        this.captureState=action==="pause"?"paused":"active";
        if(action==="pause")this.staticAt=Infinity;
        await this.beat();
        return;
      case "extension_restart":{
        const worker_id=randomUUID();
        const claim=await this.post("worker/claim",{...this.scope,worker_id,worker_kind:"broadcast"});
        this.scope={...this.scope,worker_id,lease_epoch:claim.lease_epoch};
        this.seq=0;this.source=undefined;this.head=undefined;this.refresh=undefined;
        await this.beat();
        return;
      }
    }
    throw new Error("Unknown lifecycle action "+action);
  }
  private nextHeartbeat(){
    if(!this.broadcasting||this.scenario?.auto_heartbeat===false)return Infinity;
    const waiting=this.refresh!==undefined&&this.refresh.expires>this.time;
    const interval=this.app==="3466"&&waiting?1000:2500;
    const regular=this.lastBeat+interval;
    if(this.app!=="3466")return regular;
    const wake=this.pendingWake?Math.max(this.time,this.lastBeat+400):Infinity;
    const nextWake=()=>{
      const earliest=Math.min(wake,Math.max(this.staticAt,this.lastBeat+400));
      const recent=this.wakeSends.filter(at=>at>earliest-10000);
      return recent.length<6?earliest:Math.max(earliest,recent[0]+10000);
    };
    return Math.min(regular,nextWake());
  }
  assertPhoneEvents(){
    if(!this.phoneErrors.length)return;
    throw new AggregateError(this.phoneErrors.splice(0),"Phone events failed: "+this.trace.filter(row=>row.phone_error)
      .map(row=>String(row.phone_error)).join("; "));
  }
  async runUntil(t:number){
    const context=this.execution.getStore();
    if(context?.advancing)return this.advanceUntil(t);
    // A wall-clock watchdog may finish while a virtual phone event is still
    // in flight. Complete that event before another request advances the clock.
    const next=this.clockQueue.then(()=>this.execution.run({...context,advancing:true},()=>this.advanceUntil(t)));
    this.clockQueue=next.catch(()=>{});
    return next;
  }
  private async advanceUntil(t:number){
    while(true){
      const beatAt=this.nextHeartbeat(), eventAt=this.tasks[0]?.t??Infinity;
      const at=Math.min(beatAt,eventAt);
      if(at>t)break;
      if(at>this.time)await this.clock(at);
      const task=eventAt<=beatAt?this.tasks.shift()!:{t:at,run:async()=>{
        if(this.staticAt<=this.time)this.staticAt=Infinity;
        const interval=this.app==="3466"&&this.refresh&&this.refresh.expires>this.time?1000:2500;
        if(this.time-this.lastBeat<interval){
          this.wakeSends=this.wakeSends.filter(at=>at>this.time-10000);
          this.wakeSends.push(this.time);
        }
        await this.beat();
      }};
      try{await this.producerContext.runInAsyncScope(()=>this.execution.run({device:true,advancing:true},task.run));}
      catch(error){
        this.phoneErrors.push(error);
        this.trace.push({at:this.time,phone_error:error instanceof Error?error.message:"Unknown phone event failure"});
      }
    }
    if(t>this.time)await this.clock(t);
  }
  async journal(){
    return this.env.raw.prepare("SELECT data_json FROM sb_timing_journal WHERE EXISTS(SELECT 1 FROM json_each(data_json,'$.scope_device_ids') WHERE value=?) ORDER BY received_utc_ms").bind(this.device).all();
  }
  async play(){
    assert.ok(this.scenario);
    for(const e of this.scenario.events){
      if(e.type!=="read"&&e.type!=="input")continue;
      await this.runUntil(e.t);
      if(e.type==="input"){
        this.assertPhoneEvents();
        await this.input(e);
        continue;
      }
      const before=this.time;
      const result=await this.mcp("read_screen",e.args);
      this.outputs.push(result);
      const q=result?.structuredContent??{}, images=result?.content.filter(b=>b.type==="image")??[];
      const state=images.length===0?"no_image":q.state==="repeated"?"static_image":"image";
      const expected=Array.isArray(e.expect!.result)?e.expect!.result:[e.expect!.result];
      const label:string=this.scenario.id+" @"+e.t+" "+JSON.stringify({state:q.state,reason:q.reason,error:q.error,elapsed:this.time-before});
      if(expected.length===1)assert.equal(state,expected[0],label);
      else assert.ok(expected.includes(state),label);
      if(Array.isArray(e.expect!.reason))assert.ok(e.expect!.reason.includes(q.reason),String(q.reason));
      else if(Object.hasOwn(e.expect!,"reason"))assert.equal(q.reason??null,e.expect!.reason);
      if(state==="no_image"&&e.expect!.no_image_reason)assert.equal(q.reason,e.expect!.no_image_reason);
      if(e.expect!.usable_for_input!==undefined)assert.equal(decoded(q.metadata??{}).usable_for_input??Boolean(q.source_point_proof),e.expect!.usable_for_input);
      assert.ok(this.time-before<=Number(e.expect!.max_ms),label);
      if(e.expect!.min_ms)assert.ok(this.time-before>=Number(e.expect!.min_ms),"read returned before lower bound");
      if(this.scenario.expected_pixels&&images.length){
        const frame=this.frames.get(String(decoded(q.metadata??{}).frame_id));
        assert.equal(frame?.pixels,this.scenario.expected_pixels);
        assert.equal(images[0]?.data,frame?.bytes.toString("base64"));
      }
    }
    await this.runUntil(Math.max(this.time,...this.scenario.events.map(e=>e.t+Math.max(e.latency_ms??0,Math.floor((e.rtt_ms??0)/2)))));
    this.assertPhoneEvents();
  }
  async checkInvariants(){
    const failures:string[]=[];
    const require=(condition:unknown,id:string,at:unknown,detail:string)=>{
      if(!condition)failures.push(id+" @"+String(at)+": "+detail);
    };
    const dispatched=await this.env.raw.prepare(
      "SELECT id, input_attempted, state FROM sb_mouse_commands WHERE device_id=?").bind(this.device).all();
    const jobsByID=new Map(dispatched.results.map(job=>[job.id,job]));
    for(const attempt of this.inputs){
      const row=jobsByID.get(attempt.command);
      require(row?.input_attempted===(attempt.deviceRefusal?0:1),"INV1",attempt.at,"input_attempted differs from the simulated receipt");
    }
    require(!dispatched.results.some(row=>row.state==="claimed")||this.allowed,"INV3",this.time,"a command remains claimed without authorization");
    for(const claim of this.observedClaims)require(claim.authorized,"INV3",claim.at,"input dispatched during interruption");
    // Each scenario owns its database, including owner-scoped diagnostic rows
    // written before a device can be established by a read.
    const journal=await this.env.raw.prepare("SELECT data_json FROM sb_timing_journal").all();
    const entries=journal.results.map(row=>JSON.parse(String(row.data_json)));
    const matched=new Set<string>();
    if(this.scenario?.no_journal)require(entries.length===0,"OB01",this.time,"session wrote timing journal rows "+JSON.stringify(entries.map(row=>({
      kind:row.record_kind??"verbose",tool:row.tool??null,scoped:row.scope_device_ids?.includes(this.device)??false
    }))));
    for(const {summary,frame,result,authoritative,generation} of this.observedReads){
      const {at,elapsed,images,reason}=summary;
      const content=result?.structuredContent;
      const metadata=decoded(content?.metadata??{});
      if(images){
        require(frame?.visibility==="other"&&frame.generation===generation,"INV2",at,"image source is from a private or prior capture generation");
        const age=Number(at)+Number(elapsed)-(frame?.t??-Infinity);
        require(age<2000||(content?.state==="repeated"&&decoded(metadata.static_screen??{}).proven===true),
          "INV7",at,"released image is stale without a static proof");
      }else{
        require(typeof reason==="string"&&/^[A-Z_][A-Z0-9_]+$/.test(reason)
          ||content?.state==="unchanged","INV5",at,"reason="+String(reason));
      }
      if(!authoritative&&images){
        require(metadata.usable_for_input===false,"INV6",at,"read-only image omitted its false flag");
        require(!content?.source_point_proof,"INV6_PROOF",at,"read-only image retained an input proof");
      }
      const requestID=content?.mcp_request_id;
      // Some minimal no-image responses omit the public request ID. The
      // isolated lab can still correlate the production row by its exact
      // ingress and release timestamps, with each row consumed at most once.
      const call=entries.find(row=>row.record_kind==="complete_call"&&row.tool==="read_screen"&&row.read
        && !matched.has(row.request_id) && (requestID ? row.request_id===requestID :
          row.received_utc_ms===epoch+Number(at)&&row.released_utc_ms===epoch+Number(at)+Number(elapsed)));
      if(call?.request_id)matched.add(call.request_id);
      const over=Number(call?.read?.over_deadline_ms);
      if(this.captureJournal&&!this.scenario?.no_journal){
        const expected=images?(content?.state==="repeated"?"static_image":"image"):"no_image";
        require(call?.read?.result===expected&&call?.read?.reason===(reason??null),
          "OB01",at,"read journal result/reason differs from public response");
        require(call?.read?.elapsed_ms===elapsed,"OB03",at,"read journal elapsed differs from virtual clock");
      }
      require(Number(elapsed)<=3000||(over>0&&over>=Number(elapsed)-3000),"INV4",at,"elapsed="+String(elapsed));
    }
    for(const row of journal.results)require(!/"(?:authorization|(?:device_|access_|refresh_)?token|jpeg|pixels|coordinates|x|y|typed_text|inline_jpeg)"\s*:/.test(String(row.data_json)),
      "INV8",this.time,"journal contains private content");
    assert.deepEqual(failures,[]);
  }

  async replug(){
    const point=async(pixels:string)=>{
      await this.callback(pixels);
      await this.upload(this.source!,{type:"upload",t:this.time});
      const {structuredContent:read}=await this.mcp("read_screen",{wait_for_new_ms:0});
      return this.mcp("click_at",{source_frame_id:decoded(read.metadata).frame_id,source_point_proof:read.source_point_proof,
        x:5,y:12,image_width:16,image_height:32,orientation_epoch:0,wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
    };
    const old=await point("A"), oldBoot=this.boot;
    assert.ok(old.structuredContent.command_id);
    assert.equal((await this.claim()).board_boot_id,oldBoot);
    this.plugged=false;
    await this.beat();
    const newBoot=randomUUID();
    await this.bindHardware(newBoot);
    this.plugged=true;
    await this.beat();
    assert.equal((await this.claim()).command_id,undefined);
    await this.grant(true);
    await this.beat();
    assert.equal((await this.claim()).command_id,undefined,"Re-advertise the point protocol on the replacement boot");
    const previous=await this.env.raw.prepare("SELECT state,input_attempted FROM sb_mouse_commands WHERE id=?")
      .bind(old.structuredContent.command_id).first();
    assert.ok(previous&&["cancelled","outcome_unknown","failed"].includes(String(previous.state)));
    assert.equal(previous.input_attempted??0,0);
    // New authority cannot use capture timing that predates the new grant.
    await this.runUntil(this.time+100);
    const replacement=await point("B");
    assert.ok(replacement.structuredContent.command_id,String(replacement.structuredContent.reason??replacement.structuredContent.error));
    const envelope=await this.claim();
    assert.equal(decoded(envelope.paired_click_command??{}).command_id,replacement.structuredContent.command_id);
    assert.equal(envelope.board_boot_id,newBoot);
    assert.notEqual(envelope.command_id,old.structuredContent.command_id);
    await this.reportPoint(envelope,null);
  }

  async blinkChangedAtInput(){
    const timeline:Event[]=[];
    for(let t=0;t<=3000;t+=500)timeline.push({t,type:"callback",pixels:t%1000?"B":"A"},{t,type:"upload"});
    this.load({id:"blink_changed_at_input",events:timeline});
    await this.runUntil(3000);
    const read=await this.mcp("read_screen",{wait_for_new_ms:0});
    assert.equal(read.structuredContent.state,"available");
    const source=decoded(read.structuredContent.metadata);
    await this.callback("B");
    await this.upload(this.source!,{type:"upload",t:this.time});
    const reply=await this.mcp("click_at",{source_frame_id:source.frame_id,source_point_proof:read.structuredContent.source_point_proof,
      x:5,y:12,image_width:16,image_height:32,orientation_epoch:0,wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
    assert.equal(reply.structuredContent.screen_changed_since_source,true);
    const claim=await this.claim();
    assert.equal(decoded(claim.paired_click_command??{}).command_id,reply.structuredContent.command_id);
    assert.ok(claim.command_id);
    assert.equal(claim.source_binding,undefined);
    await this.reportPoint(claim,null);
  }

  async staticKind(tool:string,quietMS:number,callbacks:boolean){
    const events:Event[]=[{t:0,type:"callback",pixels:"A"},{t:0,type:"upload"}];
    if(callbacks)for(let t=500;t<=quietMS-2500;t+=500)events.push({t,type:"callback",pixels:"A"},{t,type:"upload"});
    this.load({id:"static_action_"+tool,events});
    await this.runUntil(quietMS);
    const read=await this.mcp("read_screen",{wait_for_new_ms:0});
    assert.equal(read.structuredContent.state,"repeated");
    const source=decoded(read.structuredContent.metadata);
    const point={source_frame_id:source.frame_id,source_point_proof:read.structuredContent.source_point_proof,
      x:5,y:12,image_width:16,image_height:32,orientation_epoch:0};
    const args=tool==="click_at"||tool==="long_press_at"?point:tool==="drag_at"?
      {source_frame_id:source.frame_id,from_x:2,from_y:4,to_x:12,to_y:28,image_width:16,image_height:32,orientation_epoch:0}:
      tool==="scroll_mouse"?{steps:1}:{text:"r7 fixture note",clear_before_input:false};
    const reply=await this.mcp(tool,{...args,wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
    assert.ok(reply.structuredContent.command_id,String(reply.structuredContent.error??reply.structuredContent.reason));
    const grant=await this.claim();
    const command=tool==="click_at"?decoded(grant.paired_click_command??{}).command_id:grant.command_id;
    assert.equal(command,reply.structuredContent.command_id);
    assert.ok(grant.source_binding,"3466 claim must carry the static source proof");
    if(tool==="click_at")await this.reportPoint(grant,null);
  }

  async retentionDuringShare(){
    await this.callback("A");
    await this.upload(this.source!,{type:"upload",t:this.time});
    const old=this.source!;
    for(const at of [40000,61000]){
      // Renew the capture before the maintenance pass in the active session.
      await this.runUntil(at-2500);
      await this.callback(at===40000?"B":"C");
      await this.upload(this.source!,{type:"upload",t:this.time});
      await this.runUntil(at);
      await this.env.raw.prepare("UPDATE sb_maintenance_state SET due_at=? WHERE id=1").bind(epoch+at).run();
      const before=this.time;
      await this.execution.run({...this.execution.getStore(),device:true},()=>this.service.pruneMetadata("maintenance"));
      assert.equal(this.time,before);
      const run=await this.env.raw.prepare("SELECT state FROM sb_maintenance_runs WHERE started_at=?")
        .bind(epoch+at).first("state");
      assert.ok(run==="partial"||run==="success","maintenance must execute at "+at);
      const fact=await this.env.raw.prepare("SELECT acceptance_json FROM sb_frame_proofs WHERE device_id=? AND frame_id=?")
        .bind(this.device,old.id).first("acceptance_json");
      // R3.2 preserves the existing upper retention policy (one day).
      assert.ok(fact,"old proof fact must survive the maintenance pass");
      const {structuredContent:read}=await this.mcp("read_screen",{wait_for_new_ms:0});
      assert.equal(read.state,"repeated");
      assert.equal(decoded(read.metadata).frame_id,this.source!.id);
      const input=await this.mcp("click_at",{source_frame_id:this.source!.id,source_point_proof:read.source_point_proof,
        x:5,y:12,image_width:16,image_height:32,orientation_epoch:0,wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
      const grant=await this.claim();
      assert.equal(decoded(grant.paired_click_command??{}).command_id,input.structuredContent.command_id);
      assert.ok(grant.source_binding);
      await this.reportPoint(grant,null);
    }
    assert.equal(await this.env.raw.prepare("SELECT id FROM sb_clock_probes WHERE id=?").bind(old.probe).first("id"),null);
  }

  async heartbeatBoundary(age:number){
    this.load({id:"heartbeat_loss",auto_heartbeat:false,events:[
      {t:0,type:"callback",pixels:"A"},{t:0,type:"upload"},
      {t:1200,type:"heartbeat",replay:true}
    ]});
    await this.runUntil(2200);
    const read=(await this.mcp("read_screen",{wait_for_new_ms:0})).structuredContent;
    assert.equal(read.state,"repeated");
    const frame=decoded(read.metadata);
    const source=await this.service.resolveVisualReadPointProof(this.owner,this.device,String(frame.frame_id),String(read.source_point_proof));
    assert.ok(source.proof);
    const stored=await this.env.raw.prepare("SELECT repeat_presented_at,repeat_received_at FROM sb_frames WHERE device_id=?")
      .bind(this.device).first<{repeat_presented_at:number;repeat_received_at:number}>();
    assert.ok(stored&&stored.repeat_presented_at<stored.repeat_received_at);
    const before=this.time;
    const delay=this.dbDelay??0;
    const target=stored.repeat_presented_at-epoch+age;
    assert.ok(target-delay>=before);
    await this.runUntil(target-delay);
    const query=staticInputQuery(this.owner,source.proof);
    const valid=await this.service.stmt(query.sql,...query.values).first("valid");
    assert.equal(this.time,target,"boundary is measured when the SQL executes");
    assert.equal(valid===1,age<5000,"static authority at conservative presentation age "+age);
  }

  async openApp(fps:number,delay:number,admissionDelay:number,phase=0){
    // The phase sweep separately exercises the atomic admission predicate. This
    // replay drives a complete MCP call with real search/type claims and ACKs.
    const start=this.time;
    if(!this.head){await this.callback("A");await this.upload(this.source!,{type:"upload",t:start});}
    let seq=0;
    const seen:string[]=[];
    const stepTimes:number[]=[];
    const period=1000/fps;
    for(let n=1;n*period+phase<12000;n++)this.enqueue({t:start+Math.round(n*period+phase),run:async()=>{
      await this.callback("flow:"+ ++seq);await this.upload(this.source!,{type:"upload",t:this.time});
    }});
    for(let t=250;t<12000;t+=250)this.enqueue({t:start+t,run:async()=>{
      const cmd=await this.claim();
      if(!cmd.command_id)return;
      assert.ok(!seen.includes(String(cmd.kind)),"duplicate "+cmd.kind);
      seen.push(String(cmd.kind));
      stepTimes.push(this.time-start);
      await this.post("mouse/commands/"+cmd.command_id+"/result",{...this.scope,state:"board_acked",error:null,
        input_submitted:true,finished_client_mono_ms:10000+this.time,mouse_mode_confirmed:true,restored_mouse_boot_id:this.boot,
        board_receipt:{command_id:cmd.command_id,board_boot_id:this.boot,state:"executed",subcommand_index:0,error:null,
          started_uptime_ms:1000,finished_uptime_ms:1100,effect:{hid_reports_sent:true,system_search_stable:true,all_released:true,ascii_stable:true,
            ...(cmd.kind==="keyboard.type_text"?{clear_before_input:true}:{})}}});
    }});
    for(let t=2500;t<12000;t+=2500)this.enqueue({t:start+t,run:async()=>{await this.beat();}});
    this.dbDelay=delay;this.admissionDelay=admissionDelay;
    const r=await this.mcp("open_app_search",{app_name:"Maps",idempotency_key:randomUUID()});
    assert.deepEqual(seen,["keyboard.open_search","keyboard.type_text"],JSON.stringify(r.structuredContent));
    assert.equal(r.structuredContent.code,"NEEDS_TARGET_REVIEW",JSON.stringify(r.structuredContent));
    assert.ok(this.time-start<=12000,"open_app_search total "+(this.time-start));
    assert.ok(stepTimes[0]<=3000&&stepTimes[1]-stepTimes[0]<=3000,"open_app_search steps "+stepTimes.join(","));
    return stepTimes;
  }
  async interrupted(stage:string,interruption:string){
    await this.callback("A");await this.upload(this.source!,{type:"upload",t:0});
    const read=(await this.mcp("read_screen",{wait_for_new_ms:0})).structuredContent;
    const result=await this.mcp("click_at",{source_frame_id:decoded(read.metadata).frame_id,source_point_proof:read.source_point_proof,
      x:5,y:12,image_width:16,image_height:32,orientation_epoch:0,wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
    assert.ok(result.structuredContent.command_id);
    const claimedEpoch=this.controlEpoch;
    if(stage!=="queued")assert.ok((await this.claim()).command_id);
    if(stage==="before_first_write")await this.runUntil(this.time+1);
    switch(interruption){
      case "stop": await this.grant(false);break;
      case "end_share":case "lock":await this.lifecycle(interruption);break;
      case "enter_sayso":
        this.ui="sayso";this.generation=randomUUID();
        await this.beat();break;
      default:throw new Error("Unknown interruption "+interruption);
    }
    // Once a grant has crossed the wire the physical write fence is on iOS.
    // Assert the server's observable boundary: retrying the original claim cannot deliver input.
    this.controlEpoch=claimedEpoch;
    let next:Fields;
    try{next=await this.claim();}catch(e){
      assert.match(String(e),/STALE_SESSION|STALE_LEASE|CONTROL_CHANGED|MOUSE_DISABLED/);next={};
    }
    assert.equal(next.command_id,undefined);
    if(interruption==="end_share"||interruption==="lock"){
      const stopped=await this.mcp("read_screen",{wait_for_new_ms:0});
      assert.equal(stopped.structuredContent.reason,"START_SAYSO_BROADCAST");
      assert.equal(stopped.content.filter(block=>block.type==="image").length,0);
    }
  }
  async afterImageChain(pixels:string[],initialQuietMS:number,gapMS:number,maxStepMS:number){
    await this.callback("A");
    await this.upload(this.source!,{type:"upload",t:this.time});
    if(initialQuietMS){
      await this.runUntil(initialQuietMS-900);
      await this.beat(true);
      await this.runUntil(initialQuietMS);
    }
    let source=(await this.mcp("read_screen",{wait_for_new_ms:0})).structuredContent;
    assert.equal(source.state,initialQuietMS?"repeated":"available");
    const ids=new Set<unknown>(),times:number[]=[];
    for(const pixel of pixels){
      const started=this.time;
      const frame=decoded(source.metadata);
      const point=await this.mcp("click_at",{source_frame_id:frame.frame_id,
        ...(source.source_point_proof?{source_point_proof:source.source_point_proof}:{}),
        x:5,y:12,image_width:frame.width,image_height:frame.height,orientation_epoch:frame.orientation_epoch,
        wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
      const command=point.structuredContent.command_id;
      assert.ok(command&&!ids.has(command),String(point.structuredContent.reason??point.structuredContent.error));
      ids.add(command);
      const envelope=await this.claim();
      assert.equal(decoded(envelope.paired_click_command??{}).command_id,command);
      await this.reportPoint(envelope,null);
      // Only the phone produces a new image. The model requests the original
      // command's after-image, and the next iteration uses that exact frame.
      await this.runUntil(this.time+gapMS);
      if(this.time>=2500)await this.beat(false);
      await this.callback(pixel);
      await this.upload(this.source!,{type:"upload",t:this.time});
      const after=await this.mcp("get_mouse_result",{device_id:undefined,command_id:command,include_after_screen:true});
      assert.equal(after.content.filter(block=>block.type==="image").length,1,
        String(decoded(after.structuredContent.after_screen??{}).reason??after.structuredContent.reason??
          after.structuredContent.error??after.structuredContent.code??"after-image missing"));
      source=decoded(after.structuredContent.after_screen);
      const observed=decoded(source.metadata);
      assert.equal(observed.frame_id,this.source!.id);
      assert.notEqual(observed.frame_id,frame.frame_id);
      assert.equal(decoded(source.after_command).command_id,command);
      times.push(this.time-started);
      assert.ok(times.at(-1)!<=maxStepMS,"step duration "+times.at(-1)+" ms");
    }
    assert.equal(this.readMetrics.length,1);
    return times;
  }

  async unchangedReference(next:string){
    await this.callback("A");
    await this.upload(this.source!,{type:"upload",t:this.time});
    const first=await this.mcp("read_screen",{wait_for_new_ms:0});
    assert.equal(first.content.filter(block=>block.type==="image").length,1);
    const reference=first.structuredContent.image_ref;
    assert.equal(typeof reference,"string");
    let unchanged=await this.mcp("read_screen",{if_unchanged_since:reference,wait_for_new_ms:0});
    assert.equal(unchanged.structuredContent.state,"unchanged");
    assert.equal(unchanged.content.filter(block=>block.type==="image").length,0);
    await this.callback(next);
    await this.upload(this.source!,{type:"upload",t:this.time});
    unchanged=await this.mcp("read_screen",{if_unchanged_since:reference,wait_for_new_ms:0});
    assert.equal(unchanged.structuredContent.state,"available");
    assert.equal(unchanged.content.filter(block=>block.type==="image").length,1);
  }

  private async input(e:Event){
    const read=this.outputs[Number(e.source?.split("#")[1])-1]?.structuredContent;
    assert.ok(read,"click has a source read");
    const frame=decoded(read.metadata);
    const result=await this.mcp("click_at",{source_frame_id:frame.frame_id,...(read.source_point_proof?{source_point_proof:read.source_point_proof}:{}),
      x:5,y:12,image_width:frame.width,image_height:frame.height,orientation_epoch:frame.orientation_epoch,
      wait_ms:0,observe_after:false,idempotency_key:randomUUID(),...e.args});
    const disposition=result.structuredContent;
    if(e.unsafe)assert.equal(e.expect?.first_write,false,"Unsafe scenario must record zero first writes");
    if(e.serverReject){
      assert.equal(disposition.command_id,undefined);
      assert.equal(disposition.error??disposition.reason,e.serverReject);
      return;
    }
    assert.ok(disposition.command_id,JSON.stringify(disposition));
    const envelope=await this.claim();
    assert.equal(decoded(envelope.paired_click_command??{}).command_id,disposition.command_id);
    if(this.app==="3465"||this.env.legacy)assert.equal(envelope.source_binding,undefined);
    else {
      assert.equal(envelope.source_binding?"static":"live",e.expect?.mode);
      if(envelope.source_binding)assert.equal(decoded(envelope.source_binding).content_sha256,
        this.frames.get(String(frame.frame_id))?.digest);
    }
    const refusal=(this.app==="3465"||this.env.legacy?e.legacyReceiptError:undefined)??e.receiptError??null;
    if(e.unsafe)assert.ok(refusal,"Unsafe dispatch must have a recorded device refusal");
    await this.reportPoint(envelope,refusal);
  }
  private async reportPoint(envelope:Fields,error:string|null){
    const part=(cmd:Fields,click:boolean):Fields=>error===null?{
      state:"board_acked",input_submitted:true,error:null,finished_client_mono_ms:10000+this.time,
      board_receipt:{command_id:cmd.command_id,board_boot_id:this.boot,state:"executed",effect:{hid_reports_sent:true,
        ...(click?{}:{absolute_requested_x:decoded(cmd.payload).x,absolute_requested_y:decoded(cmd.payload).y})}}
    }:{state:"failed",input_submitted:false,error:click?"POINT_CLICK_NOT_SUBMITTED":error,board_receipt:{}};
    this.inputs.push({at:this.time,command:envelope.command_id,deviceRefusal:error!==null});
    await this.post("mouse/commands/"+envelope.command_id+"/result",{...this.scope,...part(envelope,false),
      ...(envelope.paired_click_command?{point_result:{protocol:"paired_mouse_point.v1",click:part(decoded(envelope.paired_click_command),true)}}:{})});
    const stored=await this.env.raw.prepare("SELECT state,error,input_attempted FROM sb_mouse_commands WHERE id=? AND device_id=?")
      .bind(envelope.command_id,this.device).first();
    assert.deepEqual(stored,{state:error?"failed":"board_acked",error,input_attempted:error?0:1});
  }
}
