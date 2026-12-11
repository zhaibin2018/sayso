import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {test} from "node:test";
import {visualPointEvidence} from "../lib/bridge-engine.ts";
import {stageReleaseLedger} from "../lib/hot-path-context.ts";
import {MouseControl} from "../lib/mouse-control.ts";
import {environment, PhoneSim} from "./sim/phone-sim.ts";

async function upload(phone:PhoneSim, pixels:string) {
  await phone["callback"](pixels);
  await phone["upload"](phone["source"]!, {type:"upload", t:phone.time});
}

async function confirmedClick(phone:PhoneSim) {
  const {structuredContent:view}=await phone.mcp("read_screen", {wait_for_new_ms:0});
  const frame=view.metadata as Record<string,unknown>;
  const click=await phone.mcp("click_at", {
    source_frame_id:frame.frame_id, source_point_proof:view.source_point_proof,
    x:5, y:12, image_width:frame.width, image_height:frame.height, orientation_epoch:0,
    wait_ms:0, observe_after:false, idempotency_key:randomUUID(),
  });
  const command=click.structuredContent.command_id;
  assert.equal(typeof command,"string");
  const claim=await phone["claim"]();
  assert.equal((claim.paired_click_command as Record<string,unknown>).command_id,command);
  await phone["reportPoint"](claim,null);
  return () => phone.mcp("get_mouse_result", {device_id:undefined, command_id:command, include_after_screen:true});
}

test("action after-image refuses the original click when broadcast identity changes", async t => {
  const lab=await environment();
  t.after(()=>lab.runtime.dispose());
  const phone=await PhoneSim.start(lab,{d1Delay:0});
  await upload(phone,"A");
  const observe=await confirmedClick(phone);
  await phone.runUntil(phone.time+500);
  await upload(phone,"B");
  const before=await observe();
  assert.equal(before.content.filter(block=>block.type==="image").length,1);

  const assertRefused=async () => {
    const reply=await observe();
    const after=reply.structuredContent.after_screen as Record<string,unknown>;
    assert.equal(reply.structuredContent.state,"board_acked");
    assert.equal(after.reason,"AFTER_COMMAND_SCOPE_CHANGED");
    assert.equal(after.state,"unavailable");
    assert.equal(reply.content.filter(block=>block.type==="image").length,0);
    assert.equal(after.source_point_proof,undefined);
  };
  // Isolate the broadcast guard: the new broadcast is current, but D1
  // still holds the old JPEG. Keep the command, lease and control epoch valid.
  const broadcast=randomUUID();
  const read=phone.service.readActionAfterScreen.bind(phone.service);
  const snapshot=t.mock.method(phone.service,"readActionAfterScreen",async (...args:Parameters<typeof read>)=>{
    await lab.raw.prepare("UPDATE sb_sessions SET broadcast_id=? WHERE id=?")
      .bind(broadcast,phone.scope.bridge_session_id).run();
    return read(...args);
  },{times:1});
  await assertRefused();
  assert.equal(snapshot.mock.callCount(),1);
  // Repeat through the device protocol, which replaces the entire session.
  const next=await phone.post("sessions",{mode:"broadcast",broadcast_id:randomUUID(),request_id:randomUUID(),
    control_protocol:"share.v1",control_enabled:false});
  assert.notEqual(next.bridge_session_id,phone.scope.bridge_session_id);
  await assertRefused();
});

test("static action after-image refuses a staged point from a different frame", async t => {
  const lab=await environment();
  t.after(()=>lab.runtime.dispose());
  const phone=await PhoneSim.start(lab,{d1Delay:0});
  await upload(phone,"A");
  await phone.runUntil(phone.time+3000);
  await phone["beat"](true);
  const {result}=await phone.service.readScreenWithReleaseRetry(phone.owner,
    {device_id:phone.device,wait_for_new_ms:0},randomUUID());
  const point=result[visualPointEvidence];
  assert.ok(result.state==="repeated" && result.image && point?.source?.staticScreen);
  const {proof}=await phone.service.issueVisualReadPointProof(phone.owner,point.source,result.image);
  assert.ok(proof);

  await upload(phone,"B");
  const observe=await confirmedClick(phone);
  await phone.runUntil(phone.time+3000);
  await phone["beat"](true);
  const control=await observe();
  const after=control.structuredContent.after_screen as Record<string,unknown>;
  assert.equal(after.warning,"ACTION_NO_SCREEN_CHANGE");
  assert.notEqual((after.metadata as Record<string,unknown>).frame_id,point.source.frame);
  assert.equal(control.content.filter(block=>block.type==="image").length,1);

  // Warning-only observations normally have no point candidate. Supply the
  // earlier signed A candidate at the release boundary of the real B response.
  const original=MouseControl.prototype.getSpotlightObserved;
  t.mock.method(MouseControl.prototype,"getSpotlightObserved",async function(this:MouseControl,...args:Parameters<typeof original>) {
    const value=await original.apply(this,args);
    Object.assign(value.after_screen,{[visualPointEvidence]:point});
    await stageReleaseLedger(()=>phone.service.rememberVisualReadPointProof(phone.owner,proof));
    return value;
  });
  const commandCount=()=>lab.raw.prepare("SELECT COUNT(*) AS n FROM sb_mouse_commands WHERE device_id=?")
    .bind(phone.device).first<number>("n");
  const before=await commandCount();
  const reply=await observe();
  const rejected=reply.structuredContent.after_screen as Record<string,unknown>;
  assert.equal(reply.content.filter(block=>block.type==="image").length,0);
  assert.equal(rejected.release_failure,"authority_changed");
  assert.equal(rejected.state,"unavailable");
  assert.equal(rejected.source_point_proof,undefined);
  assert.equal(await lab.raw.prepare("SELECT COUNT(*) AS n FROM sb_released_system_search_field_proofs WHERE proof=?")
    .bind(proof).first("n"),0);

  const retry=await phone.mcp("click_at",{source_frame_id:point.source.frame,x:5,y:12,image_width:16,image_height:32,
    orientation_epoch:0,wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
  assert.equal(retry.structuredContent.command_id,undefined);
  assert.equal(await commandCount(),before);
});
