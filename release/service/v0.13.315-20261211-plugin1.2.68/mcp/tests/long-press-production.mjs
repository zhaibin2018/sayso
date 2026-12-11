// T218 exercises the compiled Worker with the production smoke's local D1 and phone routes.
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";

export async function verifyLongPress({db,device,scope,owner,token,boot,probe,bytes,mcp,post,nextImage,claimNext,raw}) {
  const pressArgs=(frame,extra={})=>({device_id:device,source_frame_id:frame.frame_id,x:15,y:15,
    image_width:16,image_height:32,orientation_epoch:0,idempotency_key:randomUUID(),...extra});
  const reviewSource=async frame=>{
    const {value}=await mcp("read_screen",{device_id:device,wait_for_new_ms:0,result_projection:"full"});
    assert.equal(value.structuredContent.image_handoff.source_frame_id,frame.frame_id);
    assert.equal(typeof value.structuredContent.source_point_proof,"string");
    return value.structuredContent.source_point_proof;
  };
  const reviewPress=async (frame,extra={})=>pressArgs(frame,{source_point_proof:await reviewSource(frame),...extra});
  const listed=async(actor=owner)=>{
    const response=await post("/mcp",{jsonrpc:"2.0",id:4,method:"tools/list"},{"oai-authenticated-user-id":actor});
    return (await response.json()).result.tools;
  };
  const catalogue=await listed();
  assert.equal(catalogue.filter(tool=>tool.name==="long_press_at").length,1);
  assert.deepEqual(await listed("other-owner"),catalogue);
  const hardwareRow=await db.prepare("SELECT metadata FROM sb_hardware WHERE device_id=?").bind(device).first();
  const setHardware=value=>db.prepare("UPDATE sb_hardware SET metadata=? WHERE device_id=?").bind(value,device).run();
  const countPress=async()=>(await db.prepare("SELECT count(*) AS n FROM sb_mouse_commands WHERE kind='pointer.drag_absolute'").first()).n;
  // App 3459 TaskQuota starts a session for click and absolute drag, never for the paired move.
  const confirmedInputs=async kind=>(await db.prepare(`SELECT count(*) AS n FROM sb_mouse_commands
    WHERE session_id=? AND kind=? AND state='board_acked' AND json_extract(receipt,'$.effect.hid_reports_sent')=1`)
    .bind(scope.bridge_session_id,kind).first()).n;
  assert.equal(await confirmedInputs("pointer.click"),1);
  const initialConfirmedDrags=await confirmedInputs("pointer.drag_absolute");
  const initialDrags=await countPress();
  const unavailableSource=await nextImage();
  const unavailableProof=await reviewSource(unavailableSource);
  const noInput=async(result,code,text)=>{
    assert.equal(result.isError,true);
    assert.equal(result.structuredContent.error,code);
    assert.equal(result.structuredContent.retry_input,false);
    assert.equal(result.structuredContent.next_step,"stop");
    assert.equal(result.structuredContent.action_outcome,"not_submitted");
    assert.deepEqual(result.content,[{type:"text",text}]);
    assert.equal(await countPress(),initialDrags);
    assert.equal(await confirmedInputs("pointer.drag_absolute"),initialConfirmedDrags);
  };
  const disconnected="配件没连好。请把配件插好，等 SaySo 的配件显示“已连接”后再试。\nYour accessory isn't connected. Plug it in, wait until SaySo shows the accessory as Connected, then try again.";
  const unplugged=`${disconnected}\nPlug in the SaySo accessory, then open SaySo and tap "Allow tapping".`;
  const update="请更新 SaySo 配件或 App，然后再试。\nUpdate your SaySo accessory or app, then try again.";
  const noDevice=await post("/mcp",{jsonrpc:"2.0",id:4,method:"tools/call",
    params:{name:"long_press_at",arguments:pressArgs(unavailableSource,{wait_ms:0})}},{"oai-authenticated-user-id":"other-owner"});
  assert.equal(noDevice.status,200);
  await noInput((await noDevice.json()).result,"START_MOUSE_SHARING",disconnected);
  const setRevoked=value=>db.prepare("UPDATE sb_devices SET revoked=? WHERE id=?").bind(value,device).run();
  const setConnected=value=>db.prepare("UPDATE sb_hardware SET usb_connected=? WHERE device_id=?").bind(value,device).run();
  const grant=await db.prepare("SELECT mouse_enabled,input_end,control_epoch FROM sb_sessions WHERE id=?").bind(scope.bridge_session_id).first();
  // Keep real revocation and detach triggers enabled. Restore the synthetic
  // grant between cases so the successful hold tests the original wire scope.
  const restoreGrant=()=>db.prepare("UPDATE sb_sessions SET mouse_enabled=?,input_end=?,control_epoch=? WHERE id=?")
    .bind(grant.mouse_enabled,grant.input_end,grant.control_epoch,scope.bridge_session_id).run();
  const deny=async(code,text)=>{
    assert.deepEqual(await listed(),catalogue);
    const {value}=await mcp("long_press_at",pressArgs(unavailableSource,{source_point_proof:unavailableProof,wait_ms:0}),true);
    await noInput(value,code,text);
  };
  await setRevoked(1);
  try { await deny("START_MOUSE_SHARING",disconnected); } finally { await setRevoked(0); }
  await setConnected(0);
  try { await deny("START_MOUSE_SHARING",unplugged); } finally { await setConnected(1); }
  await restoreGrant();
  try {
    for(const missing of ["hid.mouse.drag_absolute.v2","sayso.drag_at"]){
      const changed=JSON.parse(hardwareRow.metadata);
      delete changed.capabilities[missing];
      changed.capabilities["hid.mouse.gesture.v1"]=true;
      await setHardware(JSON.stringify(changed));
      await deny("DRAG_NOT_READY",update);
    }
  } finally { await setHardware(hardwareRow.metadata); }
  assert.deepEqual(await listed(),catalogue);
  const freshPress=await reviewPress(await nextImage());
  const invalid=await mcp("long_press_at",{...freshPress,source_point_proof:"invalid"},true);
  assert.equal(invalid.value.structuredContent.error,"VISUAL_READ_POINT_PROOF_INVALID");
  const pressed=mcp("long_press_at",freshPress);
  const held=await claimNext();
  assert.equal(held.kind,"pointer.drag_absolute");
  const baselinePayload='{"from_x":32767,"from_y":15855,"to_x":32766,"to_y":15855,"duration_ms":1000}';
  assert.equal(JSON.stringify(held.payload),baselinePayload);
  assert.equal((await db.prepare("SELECT payload FROM sb_mouse_commands WHERE id=?").bind(held.command_id).first()).payload,baselinePayload);
  const ack=10000+Date.now()-Date.parse(probe.server_time);
  const holdReceipt={...scope,state:"board_acked",input_submitted:true,error:null,finished_client_mono_ms:ack,
    board_receipt:{command_id:held.command_id,board_boot_id:boot,state:"executed",subcommand_index:0,error:null,
      started_uptime_ms:1000,finished_uptime_ms:2064,effect:{absolute_drag_v2:true,hid_reports_sent:true,
        all_released:true,button_report_id:2,position_report_id:3,motion_reports_sent:42,final_x:32766,final_y:15855}}};
  const sendResult=(id,body)=>post("/v1/device/mouse/commands/"+id+"/result",body,{Authorization:"Bearer "+token});
  assert.equal((await sendResult(held.command_id,holdReceipt)).status,200);
  const changed=await nextImage(),observed=(await pressed).value;
  assert.equal(observed.structuredContent.image_handoff.source_frame_id,changed.frame_id);
  assert.equal(observed.structuredContent.command_id,held.command_id);
  assert.equal(observed.content.find(b=>b.type==="image").data,Buffer.from(bytes).toString("base64"));
  const replayPress=await mcp("long_press_at",{...freshPress,observe_after:false,wait_ms:0});
  assert.equal(replayPress.value.structuredContent.command_id,held.command_id);
  assert.equal(await countPress(),initialDrags+1);
  const refused=mcp("long_press_at",await reviewPress(await nextImage(),{duration_ms:600,x:0}));
  const refusedGrant=await claimNext();
  assert.deepEqual(refusedGrant.payload,{from_x:0,from_y:15855,to_x:1,to_y:15855,duration_ms:600});
  const refusal={...scope,state:"failed",error:"QUOTA_EXHAUSTED",input_submitted:false,board_receipt:{}};
  assert.equal((await sendResult(refusedGrant.command_id,refusal)).status,200);
  const quota=(await refused).value.structuredContent;
  assert.equal(quota.error,"QUOTA_EXHAUSTED");
  assert.equal(quota.input_attempted,false);
  assert.equal(await confirmedInputs("pointer.drag_absolute"),initialConfirmedDrags+1);
  // Stop a pending hold before the phone claims it; replay cannot deliver a second command.
  const stopArgs=await reviewPress(await nextImage());
  const queued=(await mcp("long_press_at",{...stopArgs,wait_ms:0,observe_after:false})).value.structuredContent;
  assert.equal(queued.state,"queued");
  await mcp("cancel_current_operation",{device_id:device});
  const stoppedHold=(await mcp("long_press_at",{...stopArgs,wait_ms:0,observe_after:false})).value;
  assert.equal(stoppedHold.structuredContent.command_id,queued.command_id);
  assert.equal(stoppedHold.structuredContent.state,"cancelled");
  assert.equal(stoppedHold.content.some(b=>b.type==="image"),false);
  assert.equal((await post("/v1/device/mouse/commands/claim",raw,{Authorization:"Bearer "+token})).status,204);
  assert.equal(await countPress(),initialDrags+3);

  // After raw claim the original state stays uncertain until the phone supplies release evidence.
  const inFlight=await reviewPress(await nextImage(),{wait_ms:0,observe_after:false});
  const started=(await mcp("long_press_at",inFlight)).value.structuredContent;
  assert.equal((await claimNext()).command_id,started.command_id);
  const stopping=mcp("cancel_current_operation",{device_id:device});
  const deadline=Date.now()+4000;
  let pending;
  do {
    pending=await db.prepare("SELECT state,cancel_requested,cancel_receipt FROM sb_mouse_commands WHERE id=?")
      .bind(started.command_id).first();
    if(pending.cancel_requested)break;
    await new Promise(resolve=>setTimeout(resolve,10));
  } while(Date.now()<deadline);
  assert.deepEqual(pending,{state:"outcome_unknown",cancel_requested:1,cancel_receipt:null});
  const release=await post("/v1/device/mouse/cancel-receipt",{...scope,command_id:started.command_id,
    release_evidence:{board_boot_id:boot,all_released:true,source:"verified_local_stop"}},{Authorization:"Bearer "+token});
  assert.equal(release.status,200);
  assert.equal((await stopping).value.structuredContent.board_release_confirmed,true);
  const receipt=(await mcp("get_mouse_result",{command_id:started.command_id})).value.structuredContent;
  assert.equal(receipt.state,"cancelled");
  assert.equal(receipt.cancellation_receipt.cancellation_release.all_released,true);
  assert.equal(await countPress(),initialDrags+4);
  return async function verifyForeground(){
    const foregroundArgs=await reviewPress(await nextImage(),{wait_ms:0});
    const foreground=await post("/v1/device/worker/heartbeat",{...scope,heartbeat_seq:1,capture_state:"active",
      usb_connected:true,board_boot_id:boot,mouse_relay_enabled:true,control_protocol:"share.v1",
      ui_generation:randomUUID(),ui_background:false},{Authorization:"Bearer "+token});
    assert.equal(foreground.status,200);
    const protection=await db.prepare("SELECT ui_blocked,mouse_enabled,input_end FROM sb_sessions WHERE id=?").bind(scope.bridge_session_id).first();
    assert.equal(protection.ui_blocked,1);assert.equal(protection.mouse_enabled,1);assert.equal(protection.input_end,0);
    const protectedHold=await mcp("long_press_at",foregroundArgs,true);
    assert.ok(["DRAG_FRAME_OR_CONTROL_CHANGED","START_MOUSE_SHARING"].includes(protectedHold.value.structuredContent.error));
    assert.equal(await countPress(),initialDrags+4);
  };
}
