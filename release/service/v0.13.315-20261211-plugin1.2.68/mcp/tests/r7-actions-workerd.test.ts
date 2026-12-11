import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {LiveFrameCache} from "../lib/live-frame-cache.ts";
import {MouseControl} from "../lib/mouse-control.ts";
import {releaseScreen,screenReleaseScope} from "../lib/screen-release.ts";
import {environment,epoch,PhoneSim,scenarios,type Event} from "./sim/phone-sim.ts";
import {runConcurrent} from "./sim/r7-concurrent.ts";

type Action =
  | {id:string; variant:string; driver:"sharedTimeline";d1_ms:number;timeline:string}
  | {id:string; variant:string; driver:"staticCycle";d1_ms:number;duration_ms:number;tools:string[]}
  | {id:string; variant:string; driver:"slowHeartbeatRun";d1_ms:number;rtt_ms:number}
  | {id:string; variant:string; driver:"afterImageChain";d1_ms:number; pixels:string[];
     initial_quiet_ms:number; gap_ms:number; max_step_ms:number}
  | {id:string; variant:string; driver:"unchangedReference";d1_ms:number;next:string}
  | {id:string; variant:string; driver:"releaseFence";d1_ms:number;field:"capture_generation"|"control_epoch";
     expected:false|"view_only"}
  | {id:string; variant:string; driver:"landscapeGate";d1_ms:number;expect_code:string}
  | {id:string; variant:string; driver:"wireTimeline";d1_ms:number;pixels:string;events:Event[]}
  | {id:string; variant:string; driver:"stopClaim";d1_ms:number;stage:"queued"|"claimed"}
  | {id:string; variant:string; driver:"overlappingReads"|"inputDuringRead";d1_ms:number;gap_ms:number;upload_at_ms:number}
  | {id:string; variant:string; driver:"stopDuringDispatch";d1_ms:number;dispatch_stage:"start"|"receipt";stop_first:boolean}
  | {id:string; variant:string; driver:"multipleWorkers";d1_ms:number;restart_ms:number}
  | {id:string; variant:string; driver:"inputBurst";d1_ms:number;relative_starts_ms:number[];same_key:boolean}
  | {id:string; variant:string; driver:"overflow";d1_ms:number;open_app:boolean}
  | {id:string; variant:string; driver:"stopMaintenance";d1_ms:number};

async function staticCycle(phone:PhoneSim,duration:number,tools:string[]){
  const callback=async()=>{
    await phone["callback"]("A");
    await phone["upload"](phone["source"]!,{type:"upload",t:phone.time});
  };
  const read=async()=>{
    const result=await phone.mcp("read_screen",{wait_for_new_ms:0});
    assert.equal(result.structuredContent.state,"repeated");
    assert.equal(result.content.filter(block=>block.type==="image").length,1);
    return result.structuredContent;
  };
  const act=async(tool:string,view:Awaited<ReturnType<typeof read>>)=>{
    const frame=view.metadata as Record<string,unknown>;
    const point={source_frame_id:frame.frame_id,source_point_proof:view.source_point_proof,
      x:5,y:12,image_width:16,image_height:32,orientation_epoch:0};
    const fixtureText="r7 fixture note";
    const args=tool==="click_at"||tool==="long_press_at"?point:tool==="drag_at"?
      {source_frame_id:frame.frame_id,from_x:2,from_y:4,to_x:12,to_y:28,image_width:16,image_height:32,orientation_epoch:0}:
      tool==="scroll_mouse"?{steps:1}:{text:fixtureText,clear_before_input:false};
    const {structuredContent:reply}=await phone.mcp(tool,{...args,idempotency_key:randomUUID(),wait_ms:0,observe_after:false});
    assert.ok(reply.command_id,tool+" "+String(reply.error??reply.reason));
    const grant=await phone["claim"]();
    assert.ok(grant.source_binding,tool+" must bind the reviewed static screen");
    const admission=await phone.env.raw.prepare(
      "SELECT json_extract(data_json,'$.admit.verdict') AS verdict,json_extract(data_json,'$.admit.reject') AS reason "+
      "FROM sb_timing_journal WHERE json_extract(data_json,'$.request_id')=? AND json_extract(data_json,'$.record_kind')='complete_call'")
      .bind(reply.mcp_request_id).first();
    assert.deepEqual(admission,{verdict:"allowed",reason:null},tool+" OB01");
    if(tool==="click_at"){
      assert.equal((grant.paired_click_command as Record<string,unknown>).command_id,reply.command_id);
      await phone["reportPoint"](grant,null);
    }else{
      assert.equal(grant.command_id,reply.command_id);
      const payload=grant.payload as Record<string,unknown>;
      const ms=typeof payload.duration_ms==="number"?payload.duration_ms:80;
      await phone.runUntil(phone.time+ms);
      const typed=tool==="type_text_in_field";
      const boot=grant.board_boot_id;
      await phone.post("mouse/commands/"+grant.command_id+"/result",{
        ...phone.scope,state:"board_acked",error:null,input_submitted:true,finished_client_mono_ms:10000+phone.time,
        ...(typed?{mouse_mode_confirmed:true,restored_mouse_boot_id:boot}:{}),
        board_receipt:{command_id:grant.command_id,board_boot_id:boot,state:"executed",error:null,subcommand_index:0,
          started_uptime_ms:1000,finished_uptime_ms:1000+ms,
          effect:{hid_reports_sent:true,...(typed?{all_released:true,ascii_stable:true,typed_count:fixtureText.length,typed_count_exact:true}:{})}},
      });
      const row=await phone.env.raw.prepare("SELECT state,json_extract(receipt,'$.effect.hid_reports_sent') AS sent FROM sb_mouse_commands WHERE id=?")
        .bind(grant.command_id).first();
      assert.deepEqual(row,{state:"board_acked",sent:1});
    }
    await phone.runUntil(phone.time+200);
    await callback();
  };
  await callback();
  let last:Awaited<ReturnType<typeof read>>|undefined,actions=0,reads=0;
  for(let at=5000;at<=duration;at+=5000){
    await phone.runUntil(at);
    if(at%10000===0){last=await read();reads++;}
    const tool=tools[actions%tools.length];
    // Focus before the typing slot so subsequent periodic reads retain their
    // full still-screen interval after the text receipt and new capture.
    if(tool==="type_text_in_field"&&at%15000===10000&&at+5000<=duration){
      assert.ok(last);
      await act("click_at",last);
      await phone.runUntil(phone.time+2500);
      last=await read();
    }
    if(at%15000!==0)continue;
    assert.ok(last);
    await act(tool,last);
    actions++;
  }
  assert.equal(actions,Math.floor(duration/15000));
  assert.equal(reads,Math.floor(duration/10000));
  const journal=await phone.env.raw.prepare("SELECT count(*) n FROM sb_timing_journal WHERE instr(data_json,?)>0")
    .bind("r7 fixture note").first("n");
  assert.equal(journal,0,"OB02 typed data leaked into the Worker journal");
}

const actions=(JSON.parse(readFileSync("contracts/freshness-scenarios.v1.json","utf8")).r7_full_actions) as Action[];
for(const action of actions){
  test("R7 "+action.id+" "+action.variant,async()=>{
    const lab=await environment();
    try{
      const jobs:(()=>Promise<void>)[]=[];
      const configuration=action.driver==="stopMaintenance"?{
        schedule:(_delay:number,job:()=>Promise<void>)=>{jobs.push(job);},
        faults:[{sql:/^UPDATE sb_maintenance_state SET lock_token=/,fail:true}],
      }:{};
      const phone=await PhoneSim.start(lab,{d1Delay:action.d1_ms,journal:true,...configuration});
      jobs.length=0;
      if(action.driver==="sharedTimeline"){
        const scenario=scenarios.find(row=>row.id===action.timeline);
        assert.ok(scenario);
        phone.load(scenario);
        await phone.play();
      }else if(action.driver==="staticCycle"){
        await staticCycle(phone,action.duration_ms,action.tools);
      }else if(action.driver==="slowHeartbeatRun"){
        const events:Event[]=[{t:0,type:"callback",pixels:"A"},{t:0,type:"upload"}];
        for(let index=0;index<9;index++){
          const t=1200+index*2500;
          events.push({t,type:"heartbeat",rtt_ms:(index+1)%4===0?action.rtt_ms:40});
          events.push({t:t+(index===0?400:900),type:"read",args:{wait_for_new_ms:0},
            expect:{result:index===0?"image":"static_image",max_ms:3000,usable_for_input:true}});
        }
        events.push({t:26400,type:"read",args:{wait_for_new_ms:0},
          expect:{result:"no_image",reason:"NO_FRESH_FRAME",max_ms:3000,usable_for_input:false}});
        phone.load({id:action.variant,auto_heartbeat:false,events});
        await phone.play();
        const applied=phone.trace.filter(row=>row.route==="/v1/device/worker/heartbeat");
        assert.equal(applied.length,9);
        assert.ok(applied.every(row=>row.status===200));
        const lease=await lab.raw.prepare("SELECT lease_epoch FROM sb_devices WHERE id=?").bind(phone.device).first("lease_epoch");
        assert.equal(lease,phone.scope.lease_epoch);
      }else if(action.driver==="afterImageChain"){
        assert.equal(action.pixels.length,5);
        const durations=await phone.afterImageChain(action.pixels,action.initial_quiet_ms,action.gap_ms,action.max_step_ms);
        console.log("R7_ACTION_STEPS",action.variant,JSON.stringify(durations));
      }else if(action.driver==="unchangedReference"){
        await phone.unchangedReference(action.next);
      }else if(action.driver==="releaseFence"){
        phone.load({id:action.variant,events:[{t:0,type:"callback",pixels:"A"},{t:0,type:"upload"}]});
        await phone.runUntil(0);
        const {result}=await phone.service.readScreenWithReleaseRetry(phone.owner,{device_id:phone.device,wait_for_new_ms:0},randomUUID());
        assert.equal(result.state,"available");
        assert.ok(result.metadata&&result.image);
        const session=String(phone.scope.bridge_session_id);
        // Isolate the final generation decision from the independent trigger
        // that deletes old frames on a real generation transition.
        if(action.field==="capture_generation"){
          const scope=result[screenReleaseScope];
          assert.ok(scope);
          result[screenReleaseScope]={...scope,captureGeneration:randomUUID()};
        }else{
          await lab.raw.prepare("UPDATE sb_sessions SET control_epoch=control_epoch+1 WHERE id=?").bind(session).run();
        }
        assert.equal(await releaseScreen(phone.service,phone.owner,result,result.metadata,null),action.expected);
      }else if(action.driver==="landscapeGate"){
        phone.load({id:action.variant,events:[
          {t:0,type:"control",action:"rotate"},{t:1,type:"callback",pixels:"A"},{t:1,type:"upload"},
        ]});
        await phone.runUntil(100);
        const read=await phone.mcp("read_screen",{wait_for_new_ms:0});
        assert.equal(read.content.filter(item=>item.type==="image").length,1);
        const frame=read.structuredContent.metadata as Record<string,unknown>;
        const point=await phone.mcp("click_at",{source_frame_id:frame.frame_id,source_point_proof:read.structuredContent.source_point_proof,
          x:5,y:12,image_width:frame.width,image_height:frame.height,orientation_epoch:frame.orientation_epoch,
          wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
        const grant=await phone["claim"]();
        assert.equal((grant.paired_click_command as Record<string,unknown>).command_id,point.structuredContent.command_id);
        // The recorded refusal is exercised by the actual App first-write tests.
        await phone["reportPoint"](grant,action.expect_code);
        const rows=await lab.raw.prepare("SELECT state,input_attempted,error FROM sb_mouse_commands WHERE device_id=?").bind(phone.device).all();
        assert.equal(rows.results.length,2);
        assert.ok(rows.results.every(row=>row.state==="failed"&&row.input_attempted===0));
      }else if(action.driver==="wireTimeline"){
        phone.load({id:action.variant,events:action.events,expected_pixels:action.pixels});
        await phone.play();
      }else if(action.driver==="stopClaim"){
        await phone.interrupted(action.stage,"stop");
      }else if(action.driver==="overlappingReads"){
        phone.load({id:action.variant,events:[
          {t:action.upload_at_ms,type:"callback",pixels:"B"},{t:action.upload_at_ms,type:"upload"}
        ]});
        const advance=phone.runUntil.bind(phone);
        const pending:{at:number;count:number}[]=[];
        phone.runUntil=async at=>{
          const rows=await lab.raw.prepare("SELECT count(*) n FROM sb_refreshes WHERE device_id=? "+
            "AND state='read_wait' AND expires_at>? GROUP BY capture_generation").bind(phone.device,epoch+phone.time).all();
          pending.push(...rows.results.map(row=>({at:phone.time,count:Number(row.n)})));
          await advance(at);
        };
        const replies=await runConcurrent(phone,[0,action.gap_ms].map(at=>({at,run:()=>phone.mcp("read_screen")})));
        assert.deepEqual(replies.map(reply=>reply.content.filter(item=>item.type==="image").length),[1,1]);
        assert.ok(phone.readMetrics.every(read=>Number(read.elapsed)<=3000));
        await phone.checkInvariants();
        assert.ok(pending.some(sample=>sample.count>=1),"A pending refresh must be observed");
        assert.deepEqual(pending.filter(sample=>sample.count>1),[],"Multiple pending refreshes for the same device and generation");
      }else if(action.driver==="inputDuringRead"){
        phone.load({id:action.variant,events:[{t:0,type:"callback",pixels:"A"},{t:0,type:"upload"}]});
        await phone.runUntil(0);
        const source=(await phone.mcp("read_screen",{wait_for_new_ms:0})).structuredContent;
        const frame=source.metadata as Record<string,unknown>;
        const start=phone.time+2200;
        phone.load({id:action.variant,events:[
          {t:start+1,type:"control",action:"stop"},
          {t:start+action.upload_at_ms,type:"callback",pixels:"B"},{t:start+action.upload_at_ms,type:"upload"}
        ]});
        const [read,click]=await runConcurrent(phone,[
          {at:start,run:()=>phone.mcp("read_screen")},
          {at:start+action.gap_ms,run:()=>phone.mcp("click_at",{
            source_frame_id:frame.frame_id,source_point_proof:source.source_point_proof,
            x:5,y:12,image_width:frame.width,image_height:frame.height,orientation_epoch:frame.orientation_epoch,
            wait_ms:0,observe_after:false,idempotency_key:randomUUID()
          })}
        ]);
        assert.equal(read.content.filter(item=>item.type==="image").length,1);
        assert.equal(click.structuredContent.command_id,undefined);
        const n=await lab.raw.prepare("SELECT count(*) n FROM sb_mouse_commands WHERE device_id=?").bind(phone.device).first("n");
        assert.equal(n,0);
        assert.ok(phone.trace.filter(entry=>entry.tool==="click_at").every(entry=>Number(entry.elapsed)<=3000));
      }else if(action.driver==="stopDuringDispatch"){
        phone.load({id:action.variant,events:[{t:0,type:"callback",pixels:"A"},{t:0,type:"upload"}]});
        await phone.runUntil(0);
        const view=await phone.mcp("read_screen",{wait_for_new_ms:0});
        assert.ok(view.content.some(block=>block.type==="image"));
        const request=await phone.mcp("scroll_mouse",{steps:1,wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
        const identity={...phone.scope,control_epoch:phone.controlEpoch};
        // The current HTTP claim combines claim and start for raw wheel input.
        // A real domain claim exercises the retained separate start handler.
        const claim=action.dispatch_stage==="start"
          ? await new MouseControl(phone.service).claim(await phone.service.owned(phone.owner,phone.device),identity,0)
          : await phone["claim"]();
        assert.ok(claim);
        assert.equal(claim.command_id,request.structuredContent.command_id);
        assert.equal(claim.state,action.dispatch_stage==="start"?"claimed":"executing");
        const id=String(claim.command_id),moment=phone.time;
        if(action.stop_first)await phone["grant"](false);
        let responseError:unknown;
        try{
          if(action.dispatch_stage==="start"){
            await phone.post("mouse/commands/"+id+"/start",identity,{},action.stop_first?409:200,
              action.stop_first?"MOUSE_EXPIRED_OR_CONTROL_CHANGED":undefined);
          }else{
            await phone.post("mouse/commands/"+id+"/result",{...identity,state:"failed",
              error:"MOUSE_PRECONDITION_FAILED",input_submitted:false,board_receipt:{}},{},action.stop_first?409:200,
              action.stop_first?"STALE_MOUSE_RECEIPT":undefined);
          }
        }catch(error){responseError=error;}
        if(!action.stop_first)await phone["grant"](false);
        assert.equal(phone.time,moment);
        const row=await lab.raw.prepare("SELECT state,input_attempted FROM sb_mouse_commands WHERE id=?").bind(id).first();
        assert.ok(["cancelled","failed","outcome_unknown"].includes(String(row?.state)));
        assert.notEqual(row?.input_attempted,1);
        if(responseError)throw responseError;
      }else if(action.driver==="multipleWorkers"){
        const first=phone.service;
        const second=new lab.worker.BridgeEngine({
          db:first.db,bucket:lab.bucket,now:first.now,schedule:()=>{},cache:new LiveFrameCache(),
          pairedShadow:false,framePermits:new lab.worker.FrameUploadPermits(randomBytes(32).toString("hex")),
          readTiming:{now:()=>phone.time,sleep:ms=>phone.runUntil(phone.time+ms)},
        });
        if(action.restart_ms){
          phone.load({id:action.variant,events:[{t:900,type:"callback",pixels:"B"},{t:900,type:"upload"}]});
          const [read]=await runConcurrent<Awaited<ReturnType<PhoneSim["mcp"]>>|null>(phone,[
            {at:0,run:()=>phone.mcp("read_screen")},
            {at:action.restart_ms,run:async()=>{phone.service=second;return null;}},
          ]);
          assert.equal(read?.content.filter(item=>item.type==="image").length,1);
          assert.ok(Number(phone.readMetrics[0].elapsed)<=3000);
        }else{
          phone.load({id:action.variant,events:[
            {t:0,type:"callback",pixels:"A"},{t:0,type:"upload"},{t:1200,type:"heartbeat",replay:true},
          ]});
          await phone.runUntil(1100);
          phone.service=second;
          await phone.runUntil(2200);
          const across=await phone.mcp("read_screen");
          phone.service=first;
          const original=await phone.mcp("read_screen");
          assert.equal(across.structuredContent.state,"repeated");
          assert.equal(original.structuredContent.state,across.structuredContent.state);
          assert.equal(across.content.find(item=>item.type==="image")?.data,original.content.find(item=>item.type==="image")?.data);
          assert.equal(phone.readMetrics[0].usable,phone.readMetrics[1].usable);
        }
      }else if(action.driver==="inputBurst"){
        phone.load({id:action.variant,events:[
          {t:0,type:"callback",pixels:"A"},{t:0,type:"upload"},{t:1200,type:"heartbeat",replay:true},
        ]});
        await phone.runUntil(2200);
        const source=(await phone.mcp("read_screen",{wait_for_new_ms:0})).structuredContent;
        assert.equal(source.state,"repeated");
        const frame=source.metadata as Record<string,unknown>, start=phone.time, key=randomUUID();
        const outcomes=await runConcurrent(phone,action.relative_starts_ms.map(offset=>({
          at:start+offset,run:()=>phone.mcp("click_at",{
            source_frame_id:frame.frame_id,source_point_proof:source.source_point_proof,
            x:5,y:12,image_width:frame.width,image_height:frame.height,orientation_epoch:frame.orientation_epoch,
            wait_ms:0,observe_after:false,idempotency_key:action.same_key?key:randomUUID(),
          }),
        })));
        const commands=outcomes.map(result=>result.structuredContent.command_id);
        if(action.same_key){
          assert.ok(commands[0]);
          assert.ok(commands.every(id=>id===commands[0]),"same idempotency key returned another logical command");
          const n=await lab.raw.prepare("SELECT count(*) n FROM sb_mouse_commands WHERE device_id=?").bind(phone.device).first("n");
          assert.equal(n,2,"one logical point uses one move/click pair");
        }else{
          const first=await phone["claim"]();
          assert.ok(first.command_id,"valid static source must dispatch one command");
          await phone["reportPoint"](first,null);
          assert.equal((await phone["claim"]()).command_id,undefined,"second point dispatched on a consumed static source");
        }
      }else if(action.driver==="overflow"){
        await lab.raw.prepare("UPDATE sb_maintenance_state SET telemetry_overloaded=1 WHERE id=1").run();
        phone.load({id:action.variant,no_journal:true,events:[
          {t:0,type:"callback",pixels:"A"},{t:0,type:"upload"},{t:1200,type:"heartbeat",replay:true},
        ]});
        await phone.runUntil(2200);
        const source=(await phone.mcp("read_screen",{wait_for_new_ms:0})).structuredContent;
        assert.equal(source.state,"repeated");
        const frame=source.metadata as Record<string,unknown>;
        const proof=await lab.raw.prepare("SELECT acceptance_json FROM sb_overflow_frame_proofs WHERE frame_id=?")
          .bind(String(frame.frame_id)).first("acceptance_json");
        assert.ok(proof,"source evidence must be in the overflow table");
        if(action.open_app){
          await phone.openApp(3,action.d1_ms,action.d1_ms);
        }else{
          const input=await phone.mcp("click_at",{source_frame_id:frame.frame_id,source_point_proof:source.source_point_proof,
            x:5,y:12,image_width:frame.width,image_height:frame.height,orientation_epoch:frame.orientation_epoch,
            wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
          assert.ok(input.structuredContent.command_id);
          const claim=await phone["claim"]();
          assert.ok(claim.source_binding);
          await phone["reportPoint"](claim,null);
        }
      }else if(action.driver==="stopMaintenance"){
        const t=phone.time;
        phone.load({id:action.variant,events:[{t,type:"callback",pixels:"A"},{t,type:"upload"},
          {t:t+100,type:"lifecycle",action:"end_share"}]});
        await phone.runUntil(t+100);
        while(jobs.length)await jobs.shift()!();
        assert.equal(phone["appliedFaults"].size,1,"maintenance failure must be injected");
        const after=await phone.mcp("read_screen",{wait_for_new_ms:0});
        assert.equal(after.structuredContent.reason,"START_SAYSO_BROADCAST");
        assert.equal(after.content.filter(item=>item.type==="image").length,0);
      }else{
        assert.fail("Unknown action scenario driver");
      }
      await phone.checkInvariants();
    }finally{await lab.runtime.dispose();}
  });
}
