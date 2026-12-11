import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import jpeg from "jpeg-js";
import {Miniflare} from "miniflare";
import {BridgeEngine,hash} from "../lib/bridge-engine.ts";
import {handleMcp} from "../lib/mcp-protocol.ts";

test("T216 workerd D1: MCP waits for generation-scoped frames with the caller's real deadline",async t=>{
  const runtime=new Miniflare({modules:true,script:"export default {fetch(){return new Response()}}",
    compatibilityDate:"2026-05-22",d1Databases:["DB"],r2Buckets:["BUCKET"]});
  t.after(()=>runtime.dispose());
  const db=await runtime.getD1Database("DB") as unknown as D1Database;
  const bucket=await runtime.getR2Bucket("BUCKET") as unknown as R2Bucket;
  const schema=readdirSync("drizzle").filter(f=>f.endsWith(".sql")).sort()
    .flatMap(f=>readFileSync("drizzle/"+f,"utf8").split("--> statement-breakpoint").map(s=>s.trim()).filter(Boolean));
  await db.batch(schema.map(sql=>db.prepare(sql)));
  const owner={id:crypto.randomUUID(),label:"tester"},device=crypto.randomUUID(),token=crypto.randomUUID().repeat(2);
  await db.prepare("INSERT INTO sb_devices(id,owner_id,name,token_hash,token_expires,confirmed_at,created_at) VALUES(?,?,'Test',?,?,?,?)")
    .bind(device,owner.id,await hash(token),Date.now()+60000,Date.now(),Date.now()).run();
  const producer=new BridgeEngine({db,bucket,schedule:()=>{}});
  const actor=await producer.authenticate(new Request("https://offline.invalid",{headers:{Authorization:"Bearer "+token}}));
  const broadcast=crypto.randomUUID(),worker=crypto.randomUUID();
  const session=await producer.createSession(actor,{mode:"broadcast",broadcast_id:broadcast,request_id:crypto.randomUUID(),control_enabled:false,control_protocol:"share.v1"});
  const route={bridge_session_id:session.bridge_session_id,broadcast_id:broadcast,worker_id:worker};
  const claim=await producer.claimWorker(actor,{...route,worker_kind:"broadcast"});
  const scope={...route,lease_epoch:claim.lease_epoch};
  let sequence=0,frameSeq=0;
  type BeatReply={repeated_frame_accepted?:boolean;read_refresh?:{refresh_request_id:string;capture_generation:string;remaining_ms:number}};
  const beat=(visibility:string,generation:string=crypto.randomUUID(),extra:Record<string,unknown>={}):Promise<BeatReply>=>producer.heartbeat(actor,{...scope,capture_state:"active",
    heartbeat_seq:++sequence,usb_connected:false,capture_visibility_generation:generation,capture_visibility:visibility,...extra}) as Promise<BeatReply>;
  const pixels=jpeg.encode({width:16,height:32,data:Buffer.alloc(16*32*4,150)},70).data;
  const publish=async(generation:string,extra:Record<string,unknown>={})=>{
    const clock=await producer.clockProbe(actor),frame_id=crypto.randomUUID();
    await producer.acceptFrame(actor,{...scope,frame_id,frame_seq:++frameSeq,capture_visibility_generation:generation,
      captured_at:clock.server_time,capture_age_ms:0,capture_mono_ms:10000+frameSeq,width:16,height:32,native_width_px:16,native_height_px:32,
      orientation:"portrait",orientation_epoch:0,content_rect:{x:0,y:0,width:16,height:32},transform_version:"1",provenance:"device_capture",
      sampling_reason:"initial",content_sha256:await hash(pixels),capture_clock_verified:true,clock_probe_id:clock.clock_probe_id,capture_offset_ms:0,clock_rtt_ms:10,source_seq:frameSeq,...extra},pixels);
    return frame_id;
  };
  // Run a separate producer after the first real miss. Keep the actual monotonic clock and timer.
  let onFirstWait:(()=>Promise<unknown>)|undefined,sleeps=0;
  const reader=new BridgeEngine({db,bucket,readTiming:{now:()=>performance.now(),sleep:async ms=>{
    sleeps++;
    const pending=onFirstWait;onFirstWait=undefined;
    await Promise.all([new Promise(resolve=>setTimeout(resolve,ms)),pending?.()]);
  }}});
  const read=async(wait:number,extra:Record<string,unknown>={})=>{
    sleeps=0;
    const started=performance.now();
    const response=await handleMcp(new Request("https://offline.invalid/mcp",{method:"POST",
      headers:{"Content-Type":"application/json","MCP-Protocol-Version":"2026-07-28"},
      body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"read_screen",arguments:{device_id:device,wait_for_new_ms:wait,...extra}}})}),
      {engine:()=>reader,caller:()=>owner,origin:"https://offline.invalid"});
    const {result}=await response.json() as {result:{structuredContent:Record<string,unknown>;content:{type:string;data?:string}[]}};
    return {fields:result.structuredContent,images:result.content.filter(i=>i.type==="image"),elapsed:performance.now()-started};
  };
  const initial=crypto.randomUUID(),reopened=crypto.randomUUID();
  await beat("waiting",initial);
  await t.test("a 5000 ms request caps frame finding at 2200 ms and keeps the existing next step",async()=>{
    await publish(initial);
    await db.prepare("UPDATE sb_frames SET capture_lower=? WHERE device_id=?").bind(Date.now()-10000,device).run();
    await beat("waiting",initial);
    const result=await read(5000);
    assert.deepEqual(result.images,[]);assert.equal(result.fields.reason,"NO_FRESH_FRAME");
    assert.match(String(result.fields.user_next_step),/Please wait\./);
    assert.ok(result.elapsed>=2150&&result.elapsed<3000,`elapsed=${result.elapsed}`);
    assert.ok(sleeps>1);t.diagnostic(`2200 ms finding budget: ${Math.round(result.elapsed)} ms wall time`);
  });
  await t.test("SaySo concealment waits and protected screens return immediately",async()=>{
    for(const [visibility,reason] of [["hidden","SAYSO_SCREEN_HIDDEN"],["protected","PROTECTED_SCREEN_HIDDEN"]]){
      await beat(visibility);const result=await read(5000);
      assert.equal(result.fields.reason,reason);assert.deepEqual(result.images,[]);
      if(visibility==="hidden"){
        assert.ok(sleeps>1);assert.ok(result.elapsed>=2150&&result.elapsed<3000);
      }else{
        assert.equal(sleeps,0);assert.ok(result.elapsed<1000);
      }
    }
  });
  await t.test("actual reopen times out with WAITING, then returns only a mid-wait current generation JPEG",async()=>{
    await beat("waiting",reopened);
    const waiting=await read(650);
    assert.equal(waiting.fields.reason,"WAITING_FOR_NEW_SCREEN");assert.deepEqual(waiting.images,[]);
    assert.ok(waiting.elapsed>=645&&waiting.elapsed<1600);assert.ok(sleeps>1);
    const startUpload=Promise.withResolvers<void>();
    const uploaded=startUpload.promise.then(()=>publish(reopened));
    onFirstWait=()=>{startUpload.resolve();return uploaded;};
    const fresh=await read(3000,{result_projection:"full"});
    assert.equal(fresh.images.length,1,JSON.stringify(fresh.fields));assert.equal(fresh.images[0].data,Buffer.from(pixels).toString("base64"));
    assert.equal((fresh.fields.metadata as {frame_id:string}).frame_id,await uploaded);
    assert.ok(sleeps>=1&&fresh.elapsed<3000);
    const same=await read(3000,{result_projection:"full",if_unchanged_since:fresh.fields.image_ref});
    assert.equal(same.fields.state,"unchanged");assert.deepEqual(same.images,[]);assert.equal(sleeps,0);
  });
  await t.test("post-command read requires a confirmed receipt and strictly later phone capture",async()=>{
    await beat("waiting",reopened);
    const id=crypto.randomUUID(),hardware=crypto.randomUUID(),boot=crypto.randomUUID(),ack=10000+frameSeq;
    await db.prepare(`INSERT INTO sb_mouse_commands(id,owner_id,device_id,session_id,hardware_id,board_boot_id,
      kind,payload,digest,idempotency_key,state,control_epoch,worker_id,lease_epoch,created_at,expires_at)
      SELECT ?,owner_id,device_id,id,?,?,'pointer.click','{}','fixture',?,'queued',control_epoch,?,?,?,? FROM sb_sessions WHERE id=?`)
      .bind(id,hardware,boot,crypto.randomUUID(),worker,scope.lease_epoch,Date.now(),Date.now()+10000,route.bridge_session_id).run();
    const after=()=>read(0,{after_command_id:id,result_projection:"full"});
    const pending=await after();assert.equal(pending.fields.reason,"COMMAND_NOT_CONFIRMED");assert.deepEqual(pending.images,[]);
    await db.prepare("UPDATE sb_mouse_commands SET state='board_acked',phone_ack_mono_ms=? WHERE id=?").bind(ack,id).run();
    const before=await after();assert.equal(before.fields.reason,"WAITING_POST_COMMAND_FRAME");assert.deepEqual(before.images,[]);
    const fresh=await publish(reopened),denied=await after();
    assert.deepEqual(denied.images,[]);
    await db.batch([
      db.prepare("INSERT INTO sb_hardware(device_id,owner_id,hardware_id,board_boot_id,metadata,usb_connected) VALUES(?,?,?,?,'{}',1)").bind(device,owner.id,hardware,boot),
      db.prepare("UPDATE sb_sessions SET mouse_enabled=1,input_end=? WHERE id=?").bind(Date.now()+10000,scope.bridge_session_id),
      db.prepare("UPDATE sb_mouse_commands SET result_digest='fixture',input_attempted=1 WHERE id=?").bind(id),
    ]);
    const result=await after();
    assert.equal(result.images.length,1);assert.equal((result.fields.metadata as {frame_id:string}).frame_id,fresh);
    assert.equal((result.fields.after_command as {relation:string}).relation,"capture_after_phone_board_ack");
  });
  await t.test("pruned head after first admission and repeated visible heartbeat cannot revive WAITING",async()=>{
    await db.prepare("DELETE FROM sb_frames WHERE device_id=?").bind(device).run();
    await beat("waiting",reopened);
    const missing=await read(500);
    assert.equal(missing.fields.reason,"NO_FRESH_FRAME");assert.deepEqual(missing.images,[]);
    assert.ok(missing.elapsed>=495&&missing.elapsed<1500);
    onFirstWait=()=>beat("protected");
    const concealed=await read(5000);assert.equal(concealed.fields.reason,"PROTECTED_SCREEN_HIDDEN");
    assert.deepEqual(concealed.images,[]);assert.equal(sleeps,1);assert.ok(concealed.elapsed<1000);
  });

  await t.test("D310: renewed quiet head survives a signed no-input rejection and only later proof clears an acknowledged click",async()=>{
    const gen=crypto.randomUUID(),capable={read_refresh_supported:true};
    await beat("waiting",gen,capable);
    const frameID=await publish(gen),capture=10000+frameSeq;
    const present=async(age:number)=>{
      const probe=await producer.clockProbe(actor);
      const response=await beat("waiting",gen,{...capable,
        repeated_frame:{is_repeated:true,resolution:"latest_accepted",presentation_seq:sequence+1,
          presentation_mono_ms:capture+age,source_capture_mono_ms:capture,source_quiet_ms:age,source_width:16,
          source_height:32,source_orientation:"portrait",source_orientation_epoch:0,source_content_sha256:await hash(pixels),
          clock_probe_id:probe.clock_probe_id,presentation_offset_ms:0,clock_rtt_ms:10},
        capture_freshness:{callback_idle:true,pending_queue_empty:true,last_callback_processed:true,sharing_state:"active",last_callback_age_ms:age-60,last_callback_source_seq:frameSeq}});
      assert.equal(response.repeated_frame_accepted,true);
    };
    const hardware=(await db.prepare("SELECT hardware_id,board_boot_id FROM sb_hardware WHERE device_id=?").bind(device).first())!;
    const action=crypto.randomUUID();
    await db.prepare(`INSERT INTO sb_mouse_commands(id,owner_id,device_id,session_id,hardware_id,board_boot_id,kind,payload,digest,
      idempotency_key,state,control_epoch,worker_id,lease_epoch,created_at,expires_at,result_digest,error,input_attempted)
      SELECT ?,owner_id,device_id,id,?,?,'pointer.click','{}','fixture',?,'failed',control_epoch,?,?,?,?,'fixture','ABSOLUTE_GEOMETRY_TOO_OLD',0 FROM sb_sessions WHERE id=?`)
      .bind(action,hardware.hardware_id,hardware.board_boot_id,crypto.randomUUID(),worker,scope.lease_epoch,Date.now(),Date.now()+30000,scope.bridge_session_id).run();
    for(const age of [60000,120000,300000]){
      await db.prepare("UPDATE sb_frames SET capture_lower=? WHERE frame_id=?").bind(Date.now()-age,frameID).run();
      await present(age);
      for(let i=0;i<3;i++){
        const r=await read(2400,{result_projection:"full"});
        assert.equal(r.images.length,1);assert.ok(r.elapsed<3000);assert.equal((r.fields.metadata as {frame_id:string}).frame_id,frameID);
      }
    }
    const ack=capture+300001;
    await db.prepare("UPDATE sb_mouse_commands SET state='board_acked',error=NULL,input_attempted=1,phone_ack_mono_ms=? WHERE id=?").bind(ack,action).run();
    assert.equal((await read(0)).images.length,0);
    await present(301500);assert.equal((await read(0)).images.length,0);
    await present(301501);
    // The normal release fence requires a live grant and the acknowledged board.
    await db.batch([
      db.prepare("UPDATE sb_sessions SET mouse_enabled=1,input_end=? WHERE id=?").bind(Date.now()+10000,scope.bridge_session_id),
      db.prepare("UPDATE sb_hardware SET usb_connected=1 WHERE device_id=?").bind(device)
    ]);
    const r=await read(2400,{result_projection:"full"});assert.equal(r.images.length,1);
    assert.equal(r.fields.warning,"ACTION_NO_SCREEN_CHANGE");assert.equal((r.fields.metadata as {usable_for_input:boolean}).usable_for_input,false);
    assert.equal(r.fields.image_ref,undefined);
  });
  await t.test("D310: protected and hidden reads never queue demand; reopen, refresh and Stop fence the receipt",async()=>{
    const pending=()=>db.prepare("SELECT count(*) AS n FROM sb_refreshes WHERE capture_generation IS NOT NULL AND state IN ('read_wait','claimed') AND expires_at>?").bind(Date.now()).first<number>("n");
    const capable={read_refresh_supported:true};
    for(const [visibility,reason] of [["hidden","SAYSO_SCREEN_HIDDEN"],["protected","PROTECTED_SCREEN_HIDDEN"]]){
      await beat(visibility,crypto.randomUUID(),capable);
      assert.equal((await read(2400)).fields.reason,reason);assert.equal(await pending(),0);
    }
    const current=crypto.randomUUID();await beat("waiting",current,capable);
    onFirstWait=async()=>{
      assert.equal(await pending(),1);
      const reply=await beat("waiting",current,capable);
      const demand=reply.read_refresh!;
      assert.equal(demand.capture_generation,current);assert.ok(demand.remaining_ms>0&&demand.remaining_ms<=2400);
      // A retry may recover the same claim, keeping the original server anchor.
      const anchor=await db.prepare("SELECT created_at FROM sb_refreshes WHERE id=?").bind(demand.refresh_request_id).first<number>("created_at");
      assert.deepEqual((await beat("waiting",current,capable)).read_refresh?.refresh_request_id,demand.refresh_request_id);
      assert.equal(await db.prepare("SELECT created_at FROM sb_refreshes WHERE id=?").bind(demand.refresh_request_id).first<number>("created_at"),anchor);
      const refresh={refresh_request_id:demand.refresh_request_id,refresh_received_mono_ms:20000};
      await assert.rejects(publish(current,{...refresh,capture_mono_ms:20000}),/OLD_CAPTURE/);
      await publish(current,{...refresh,capture_mono_ms:20001});
      assert.equal(await db.prepare("SELECT capture_lower FROM sb_frames WHERE device_id=?").bind(device).first<number>("capture_lower"),anchor!+1);
    };
    const success=await read(2400);
    assert.equal(success.images.length,1);assert.ok(success.elapsed<3000);assert.equal(await pending(),0);
    // Drop the head and change visibility while a claim is in flight.
    await db.prepare("DELETE FROM sb_frames WHERE device_id=?").bind(device).run();
    onFirstWait=async()=>{
      const claim=(await beat("waiting",current,capable)).read_refresh!;
      assert.ok(claim);await beat("protected",crypto.randomUUID(),capable);
      assert.equal(await pending(),0);
      await assert.rejects(publish(current,{refresh_request_id:claim.refresh_request_id,refresh_received_mono_ms:30000,capture_mono_ms:30001}));
    };
    const hidden=await read(2400);
    assert.equal(hidden.images.length,0);assert.equal(hidden.fields.reason,"PROTECTED_SCREEN_HIDDEN");
    const stopGeneration=crypto.randomUUID();await beat("waiting",stopGeneration,capable);
    onFirstWait=async()=>{
      assert.equal(await pending(),1);await producer.stop(actor,scope.bridge_session_id as string);assert.equal(await pending(),0);
    };
    const stopped=await read(2400);assert.equal(stopped.images.length,0);
  });
});
