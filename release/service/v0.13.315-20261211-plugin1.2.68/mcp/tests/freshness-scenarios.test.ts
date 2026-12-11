import {MouseControl} from "../lib/mouse-control.ts";
import {allMcpTools} from "../lib/mcp-tool-catalog.ts";
import {handleMcp} from "../lib/mcp-protocol.ts";
import {latencyScenario} from "./sim/latency-scenarios.ts";
import assert from "node:assert/strict";
import {afterEach,beforeEach,test} from "node:test";
import {environment,PhoneSim,scenarios,writeSimClock} from "./sim/phone-sim.ts";
import {runWithBridgeContext} from "../lib/bridge-context.ts";

let env:Awaited<ReturnType<typeof environment>>;
beforeEach(async()=>{env=await environment();});
afterEach(async()=>{if(env)await env.runtime.dispose();});
// Replay the exact shared timestamps once. The independent latency matrix below
// also exercises each scenario with a nonzero D1 round trip.
for(const scenario of scenarios.filter(s=>s.events.every(event=>event.kind!=="open_app_search"))){
  test("R7 workerd "+scenario.id,async()=>{
    const sim=await PhoneSim.start(env,{d1Delay:0});
    sim.load(scenario.id==="low_frequency"?latencyScenario(scenario,0):scenario);
    await sim.play();
  });
}

for(const delay of [100,300,500])for(const scenario of scenarios.filter(s=>s.events.every(event=>event.kind!=="open_app_search"))){
  test(`R7 timed ${scenario.id} / ${delay} ms`,async()=>{
    const sim=await PhoneSim.start(env,{d1Delay:delay});
    sim.load(latencyScenario(scenario,delay));
    await sim.play();
  });
}

// With one upload, the verified still transition must carry later reads
// once that live frame has aged out.
for(const delay of [100,300,500])test("R7 one upload plus automatic heartbeat / "+delay+" ms",async()=>{
  const scenario=scenarios.find(s=>s.id==="leave_sayso")!;
  const sim=await PhoneSim.start(env,{d1Delay:delay});
  sim.load(scenario);
  await sim.play();
});

const stops=scenarios.find(s=>s.id==="stop_everything")!;
for(const delay of [100,300,500])for(const interruption of stops.interruptions!)for(const phase of stops.stages!){
  test("R7 "+interruption+" "+phase+" closes server dispatch / "+delay+" ms",async()=>{
    const sim=await PhoneSim.start(env,{d1Delay:delay});
    await sim.interrupted(phase,interruption);
  });
}

for(const id of ["flowing_wifi","static_120s","upload_response_refresh"]){
  test("R7 3465 wire "+id,async()=>{
    const sim=await PhoneSim.start(env,{app:"3465",d1Delay:0});
    sim.load(scenarios.find(s=>s.id===id)!);
    await sim.play();
  });
}

for(const d1Delay of [undefined,100,300,500,634])test("R7 query latency advances SQL and Worker clocks / "+(d1Delay===undefined?"measured samples":d1Delay+" ms"),async()=>{
  const sim=await PhoneSim.start(env,{d1Delay});
  sim.load({id:"delay",events:[{t:0,type:"callback",pixels:"A"},{t:0,type:"upload",latency_ms:0}]});
  await sim.runUntil(0);
  const start=sim.time;
  const result=await sim.mcp("read_screen",{wait_for_new_ms:0});
  assert.equal(result.content.filter(block=>block.type==="image").length,1);
  assert.equal(sim.time-start,d1Delay===undefined?305+301:2*d1Delay);
  assert.equal(await env.raw.prepare("SELECT now FROM sim_clock").first("now"),sim.service.now());
});

for(const delay of [100,300,500])test("R7 open_app_continuous full tool, claims and receipts / "+delay+" ms admission",async()=>{
  const sim=await PhoneSim.start(env);
  const plan=scenarios.find(s=>s.id==="open_app_continuous")!;
  await sim.openApp(plan.fps!.at(-1)!,plan.d1_latency_ms![0],delay);
});

for(const mode of ["park","wheel","relative","click","orientation","dimensions","epoch","unpublished"]){
  test("D336 positioned input binds the delivered frame / "+mode,async()=>{
    const sim=await PhoneSim.start(env,{d1Delay:0});
    const geometry={t:400,type:"geometry",width:16,height:32,orientation:"portrait",epoch:0};
    if(mode==="orientation")geometry.orientation="portrait_upside_down";
    if(mode==="dimensions"){geometry.width=32;geometry.height=16;}
    if(mode==="epoch")geometry.epoch=1;
    sim.load({id:"position-source",events:[
      {t:0,type:"callback",pixels:"A"},{t:0,type:"upload",latency_ms:0},geometry,
      {t:400,type:"callback",pixels:"B"},{t:400,type:"upload",latency_ms:0}]});
    await sim.runUntil(100);
    let frame;
    if(mode!=="unpublished"){
      const read=await sim.mcp("read_screen",{wait_for_new_ms:0});
      assert.equal(read.content.filter(block=>block.type==="image").length,1);
      frame=(read.structuredContent.metadata as {frame_id:string}).frame_id;
    }
    await sim.runUntil(500);
    const head=await env.raw.prepare("SELECT frame_id FROM sb_frames WHERE device_id=?").bind(sim.device).first("frame_id");
    assert.ok(head);assert.notEqual(head,frame);
    const published=await env.raw.prepare("SELECT frame_id FROM sb_released_system_search_field_proofs WHERE device_id=? AND published=1").bind(sim.device).all();
    assert.deepEqual(published.results.map(r=>r.frame_id),frame?[frame]:[]);
    const point={x:5,y:12,image_width:16,image_height:32,orientation_epoch:0};
    const args={idempotency_key:crypto.randomUUID(),wait_ms:0,device_id:sim.device};
    if(mode==="relative"||mode==="click"){
      await new MouseControl(sim.service).enqueue(sim.owner,mode==="click"?"pointer.click":"pointer.move_relative",{...args,dx:1,dy:1});
    }else{
      const result=await sim.mcp(mode==="wheel"?"scroll_mouse":"move_mouse_to",{...point,...args,...(mode==="wheel"?{steps:1}:{})});
      if(["orientation","dimensions","epoch","unpublished"].includes(mode)){
        assert.equal(result.structuredContent.error,mode==="unpublished"?"source_frame_not_published":"ABSOLUTE_GEOMETRY_CHANGED");
        assert.equal(result.structuredContent.next_step,"read_screen");
        assert.equal(await env.raw.prepare("SELECT count(*) AS n FROM sb_mouse_commands").first("n"),0);
        return;
      }
      assert.equal(result.isError,false,String(result.structuredContent.error));
    }
    const commands=await env.raw.prepare("SELECT state,json_extract(precondition,'$.source_frame_id') AS frame FROM sb_mouse_commands ORDER BY rowid").all();
    assert.deepEqual(commands.results,mode==="wheel"?[{state:"queued",frame},{state:"embedded",frame}]:[{state:"queued",frame}]);
  });
}

test("D333 composite search uses only its internal receipt-bound observation", async t=>{
  const schema=allMcpTools.find(tool=>tool.name==="open_app_search")!.inputSchema;
  assert.deepEqual(Object.keys(schema.properties).sort(),["app_name","device_id","idempotency_key","result_projection"]);
  assert.equal(schema.additionalProperties,false);
  const sim=await PhoneSim.start(env,{d1Delay:0}),original=MouseControl.prototype.enqueueAuthorizedFieldObserved;
  const signed:string[]=[],issue=sim.service.issueVisualReadPointProof.bind(sim.service);
  t.mock.method(sim.service,"issueVisualReadPointProof",(...a:Parameters<typeof issue>)=>{signed.push(a[1].frame);return issue(...a);});
  for(const key of ["source_frame_id","serverSearch"]){
    const denied=await sim.mcp("open_app_search",{app_name:"Maps",idempotency_key:crypto.randomUUID(),[key]:crypto.randomUUID()});
    assert.equal(denied.structuredContent.error,"INVALID_ARGUMENTS");
  }
  let frame:string|undefined;
  const rows=(id:string)=>env.raw.prepare("SELECT count(*) AS n FROM sb_released_system_search_field_proofs WHERE device_id=? AND frame_id=?").bind(sim.device,id).first("n");
  t.mock.method(MouseControl.prototype,"enqueueAuthorizedFieldObserved",async function(this:MouseControl,...args:Parameters<typeof original>){
    const fence=args[3]?.serverSearch;
    if(!fence?.shortcut)return original.apply(this,args);
    const request=new Request("https://offline.invalid/mcp",{method:"POST",headers:{"Content-Type":"application/json","MCP-Protocol-Version":"2026-07-28"},
      body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"list_devices",arguments:{}}})});
    const reply=await (await handleMcp(request,{engine:()=>sim.service,caller:()=>sim.owner,origin:"https://offline.invalid",retention:false})).json();
    const listed=reply as {result:{structuredContent:{devices:{latest_frame?:{frame_id:string}}[]}}};
    frame=listed.result.structuredContent.devices[0]?.latest_frame?.frame_id;
    assert.ok(frame);assert.equal(frame,fence.frame);assert.equal(await rows(frame),0);
    const source={source_frame_id:frame,image_width:16,image_height:32,orientation_epoch:0};
    for(const [kind,input] of [["click_at",{...source,x:3,y:5}],["long_press_at",{...source,x:3,y:5}],
      ["drag_at",{...source,from_x:3,from_y:5,to_x:9,to_y:20}],["drag_at",{...source,from_x:3,from_y:5,reveal:"above",screens:0.25}],
      ["type_text_in_field",{text:"test"}],["scroll_mouse",{steps:1}]] as const){
      const result=await sim.mcp(kind,{...input,observe_after:false,wait_ms:0,idempotency_key:crypto.randomUUID()});
      assert.equal(result.structuredContent.error,"source_frame_not_published",kind);
    }
    assert.equal(await rows(frame),0);
    return original.apply(this,args);
  });
  await sim.openApp(3,0,0);
  assert.ok(frame);assert.equal(await rows(frame),0);assert.ok(signed.length>0);assert.ok(!signed.includes(frame));
  assert.equal(await env.raw.prepare("SELECT count(*) AS n FROM sb_mouse_commands").first("n"),2);
});

for (const reread of [false, true]) {
  test("B1 read-only delivery then allowed search types / reread=" + reread, async () => {
    const sim = await PhoneSim.start(env, {d1Delay:0});
    sim.load({id:"readonly_then_search", events:[
      {t:0,type:"control",action:"stop"},
      {t:10,type:"callback",pixels:"A"}, {t:20,type:"upload"},
      {t:100,type:"control",action:"allow"},
      {t:110,type:"callback",pixels:"B"}, {t:120,type:"upload"},
    ]});
    await sim.runUntil(50);
    const read = await sim.mcp("read_screen", {wait_for_new_ms:0});
    assert.equal(read.content.filter(block=>block.type==="image").length, 1);
    assert.equal(read.structuredContent.source_point_proof, undefined);
    const markers = env.raw.prepare("SELECT COUNT(*) AS n FROM sb_released_system_search_field_proofs WHERE device_id=? AND published=2").bind(sim.device);
    assert.equal(await markers.first("n"), 1);
    await sim.runUntil(150);
    if (reread) {
      const ready = await sim.mcp("read_screen", {wait_for_new_ms:0});
      assert.equal(typeof ready.structuredContent.source_point_proof, "string");
      assert.equal(await markers.first("n"), 1);
    }
    await sim.openApp(3,100,500);
  });
}

test("R3 open_app_search after a static read binds its own post-search image",async()=>{
  const sim=await PhoneSim.start(env,{d1Delay:0});
  const sample=scenarios.find(s=>s.id==="same_image_callbacks")!;
  sim.load({id:"static_before_search",events:sample.events.filter(e=>e.t<=2200)});
  await sim.play();
  const retained=await env.raw.prepare("SELECT json_extract(source_json,'$.staticScreen') AS is_static FROM sb_released_system_search_field_proofs WHERE device_id=? AND command_id='visual_read'").bind(sim.device).first();
  assert.equal(retained?.is_static,1);
  await sim.openApp(3,100,500);
});

test("R0 final journal includes every authorized replacement and its original refresh",async()=>{
  const sim=await PhoneSim.start(env,{d1Delay:0});
  sim.load(scenarios.find(s=>s.id==="find_then_expire")!);
  const jobs:Promise<unknown>[]=[];
  await runWithBridgeContext({waitUntil:job=>jobs.push(job)},()=>sim.play());
  await Promise.all(jobs);
  const journal=(await sim.journal()).results.map(row=>JSON.parse(String(row.data_json)));
  const row=journal.find(row=>row.record_kind==="complete_call"&&row.tool==="read_screen");
  assert.ok(row);
  assert.equal(row.read.result,"image");
  assert.equal(row.read.frames_seen,2);
  assert.equal(row.read.first_age_ms,1530);
  assert.equal(row.read.last_age_ms,625);
  assert.equal(row.read.release_age_ms,625);
  assert.deepEqual(row.read.refresh,{queued_ms:0,claimed_ms:20,via:"heartbeat"});
  assert.deepEqual(row.read.release_drop,["expired"]);
});

test("R0 a visibility generation change at release removes frame samples from the final journal",async()=>{
  const sim=await PhoneSim.start(env,{d1Delay:0});
  sim.load({id:"private_at_release",release_delay_ms:100,events:[
    {t:0,type:"callback",pixels:"A"},{t:0,type:"upload",latency_ms:0},
    {t:40,type:"ui",state:"protected"},{t:41,type:"heartbeat",rtt_ms:20}
  ]});
  await sim.runUntil(0);
  const jobs:Promise<unknown>[]=[];
  const result=await runWithBridgeContext({waitUntil:job=>jobs.push(job)},()=>sim.mcp("read_screen"));
  assert.equal(result.content.filter(b=>b.type==="image").length,0);
  await Promise.all(jobs);
  const rows=(await sim.journal()).results.map(row=>JSON.parse(String(row.data_json)));
  const row=rows.find(row=>row.record_kind==="complete_call"&&row.tool==="read_screen");
  assert.equal(row.read.result,"no_image");
  assert.equal(row.read.frames_seen,0);
  assert.equal(row.read.first_age_ms,null);
  assert.equal(row.read.last_age_ms,null);
  assert.equal(row.read.release_age_ms,null);
  assert.equal(row.read.generation_changed,true);
});

test("R2 find_then_expire returns the replacement before the 300 ms cleanup",async()=>{
  const jobs:(()=>Promise<void>)[]=[];
  const sim=await PhoneSim.start(env,{d1Delay:300,schedule:(delay,job)=>{if(delay===0)jobs.push(job);}});
  const original=scenarios.find(s=>s.id==="find_then_expire")!;
  sim.load(latencyScenario(original,300));
  await sim.play(); // Verifies B and the full 3 s deadline while DELETE is held.
  const marker=()=>env.raw.prepare("SELECT id FROM sb_refreshes WHERE device_id=?").bind(sim.device).first();
  assert.ok(await marker());
  const returned=sim.time;
  for(const job of jobs)await job();
  assert.equal(await marker(),null);
  assert.ok(sim.time>=returned+300);
});

test("simulator clock repeats only a lost transport response with the identical timestamp",async()=>{
  for(const fault of [new TypeError("fetch failed"),new Error("SQL failed")]){
    const bound:number[]=[];
    const db={prepare:(sql:string)=>{
      assert.equal(sql,"UPDATE sim_clock SET now=?");
      return {bind:(time:number)=>({run:async()=>{
        bound.push(time);
        if(bound.length===1)throw fault;
      }})};
    }} as unknown as D1Database;
    if(fault instanceof TypeError){
      await writeSimClock(db,42);
      assert.deepEqual(bound,[42,42]);
    }else{
      await assert.rejects(writeSimClock(db,42),fault);
      assert.deepEqual(bound,[42]);
    }
  }
});

for(const projection of ["full","compact_v1","image_only"])test("AU01 stopped input still returns explicit read-only metadata / "+projection,async()=>{
  const sim=await PhoneSim.start(env,{d1Delay:300});
  sim.load({id:"ordinary_after_stop",events:[
    {t:0,type:"control",action:"stop"},{t:20,type:"callback",pixels:"B"},{t:20,type:"upload"}]});
  await sim.runUntil(100);
  const jobs:Promise<unknown>[]=[];
  const read=await runWithBridgeContext({waitUntil:job=>jobs.push(job)},()=>sim.mcp("read_screen",{result_projection:projection}));
  assert.equal(read.content.filter(b=>b.type==="image").length,1);
  assert.equal((read.structuredContent.metadata as {usable_for_input?:boolean}).usable_for_input,false);
  assert.equal(read.structuredContent.source_point_proof,undefined);
  await Promise.all(jobs);
  const rows=(await sim.journal()).results.map(r=>JSON.parse(String(r.data_json)));
  assert.ok(rows.some(r=>r.read?.notes?.includes("no_point_proof")));
});

for(const fault of [1,2,3,"persistent"] as const)test("SV02 find snapshot failure / "+fault,async()=>{
  const sim=await PhoneSim.start(env,{d1Delay:300});
  sim.load({id:"retry_find",events:[{t:1350,type:"callback",pixels:"B"},{t:1350,type:"upload"}]});
  let snapshots=0,failures=0,reviews=0;
  sim.afterQueryDelay=sql=>{
    if(sql.some(s=>s.includes("AS readable")||s.includes("SAYSO_STATIC_RELEASE_CHANGED")))reviews++;
    if(sql.some(s=>s.startsWith("WITH candidates AS"))){
      snapshots++;
      if(fault==="persistent"||snapshots===fault){failures++;throw new Error("injected snapshot error");}
    }
  };
  const jobs:Promise<unknown>[]=[];
  const read=await runWithBridgeContext({waitUntil:job=>jobs.push(job)},()=>sim.mcp("read_screen"));
  const elapsed=sim.time,images=read.content.filter(b=>b.type==="image");
  assert.ok(elapsed<=3000,String(elapsed));
  assert.ok(failures>0);
  if(fault==="persistent"){
    assert.ok(failures>1);assert.equal(reviews,0);
    assert.equal(images.length,0);assert.equal(read.structuredContent.reason,"NO_FRESH_FRAME");
  }else{
    assert.equal(images.length,1);assert.ok(reviews>0);
    assert.ok(snapshots>fault);
  }
  await Promise.all(jobs);
  const rows=(await sim.journal()).results.map(r=>JSON.parse(String(r.data_json)));
  assert.ok(rows.some(r=>r.read?.notes?.includes("snapshot_query_error")));
});

test("SV02 recovered snapshot still fails closed if release query fails",async()=>{
  const sim=await PhoneSim.start(env,{d1Delay:300});
  sim.load({id:"recover_then_deny",events:[{t:0,type:"callback",pixels:"A"},{t:0,type:"upload"}]});
  await sim.runUntil(0);
  let snapshots=0,reviews=0;
  sim.afterQueryDelay=sql=>{
    if(sql.some(s=>s.startsWith("WITH candidates AS"))&&++snapshots===1)throw new Error("snapshot unavailable");
    if(sql.some(s=>s.includes("AS readable"))){reviews++;throw new Error("release unavailable");}
  };
  const read=await sim.mcp("read_screen");
  assert.equal(snapshots,2);assert.equal(reviews,1);
  assert.equal(read.content.filter(b=>b.type==="image").length,0);
  assert.equal(read.structuredContent.reason,"NO_FRESH_FRAME");
  assert.ok(sim.time<=3000);
});

for(const releaseDelay of [2050,2100])test("RD04 expired egress, 300 ms D1 / "+releaseDelay,async()=>{
  const sim=await PhoneSim.start(env,{d1Delay:300});
  sim.load({id:"expires_at_egress",release_delay_ms:releaseDelay,events:[
    {t:0,type:"callback",pixels:"A"},{t:0,type:"upload"}]});
  await sim.runUntil(100);
  const jobs:Promise<unknown>[]=[];
  const result=await runWithBridgeContext({waitUntil:job=>jobs.push(job)},()=>sim.mcp("read_screen"));
  const elapsed=sim.time-100;
  assert.ok(elapsed<=3000,String(elapsed));assert.equal(result.content.filter(b=>b.type==="image").length,0);
  assert.equal(result.structuredContent.reason,"LIVE_FRAME_FRESHNESS_UNPROVEN_AT_RELEASE");
  assert.equal(Object.hasOwn(result.structuredContent,"home_status"),releaseDelay===2050);
  assert.equal(await env.raw.prepare("SELECT count(*) FROM sb_released_system_search_field_proofs WHERE owner_id=? AND command_id='visual_read'").bind(sim.owner.id).first("count(*)"),0);
  await Promise.all(jobs);
  const rows=(await sim.journal()).results.map(r=>JSON.parse(String(r.data_json)));
  assert.ok(rows.some(r=>r.read?.release_drop?.includes("expired")));
  if(releaseDelay===2100)assert.ok(rows.some(r=>r.read?.notes?.includes("status_release_floor")));
});
