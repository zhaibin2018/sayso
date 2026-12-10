import test,{type TestContext} from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {Miniflare} from "miniflare";
import {BridgeEngine,hash,record} from "../lib/bridge-engine.ts";
import {handleDeviceRequest} from "../lib/device-api.ts";

const leaseMigration="0042_heartbeat_lease_expiry.sql";

async function applyMigration(db:D1Database,file:string){
  const statements=readFileSync("drizzle/"+file,"utf8").split("--> statement-breakpoint").map(s=>s.trim()).filter(Boolean);
  await db.batch(statements.map(sql=>db.prepare(sql)));
}

async function leaseDatabase(t:TestContext,before0042=false){
  const runtime=new Miniflare({modules:true,script:"export default {fetch(){return new Response()}}",
    compatibilityDate:"2026-05-22",d1Databases:["DB"],r2Buckets:["BUCKET"]});
  t.after(()=>runtime.dispose());
  const db=await runtime.getD1Database("DB") as unknown as D1Database;
  const bucket=await runtime.getR2Bucket("BUCKET") as unknown as R2Bucket;
  for(const file of readdirSync("drizzle").filter(name=>name.endsWith(".sql")).sort()){
    if(before0042 && file>=leaseMigration)break;
    await applyMigration(db,file);
  }
  let now=Date.now();
  const service=new BridgeEngine({db,bucket,now:()=>now,schedule:()=>{}});
  return {db,service,tick:(ms:number)=>{now+=ms;}};
}

async function ok(response:Response){
  const body=record(await response.json());
  assert.equal(response.status,200,JSON.stringify(body));
  return body;
}

async function manualSession(db:D1Database,service:BridgeEngine){
  let seq=0;
  const [device,broadcast,worker,hardware,boot,generation]=Array.from({length:6},()=>crypto.randomUUID());
  const owner=crypto.randomUUID();
  const token="fixture-"+crypto.randomUUID()+crypto.randomUUID();
  await db.batch([
    db.prepare("INSERT INTO sb_devices(id,owner_id,name,token_hash,token_expires,confirmed_at,created_at) VALUES(?,?,'test',?,?,?,?)")
      .bind(device,owner,await hash(token),service.now()+3600000,service.now(),service.now()),
    db.prepare("INSERT INTO sb_hardware(device_id,owner_id,hardware_id,board_boot_id,metadata,usb_connected) VALUES(?,?,?,?,?,1)")
      .bind(device,owner,hardware,boot,JSON.stringify({capabilities:{"hid.mouse.click":true}})),
  ]);
  const post=(path:string,body:Record<string,unknown>)=>handleDeviceRequest(new Request("https://offline.invalid/v1/device/"+path,{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body)
  }),{engine:()=>service});
  const session=await ok(await post("sessions",{mode:"broadcast",control_enabled:false,broadcast_id:broadcast,
    request_id:crypto.randomUUID(),control_protocol:"share.v1",automatic_control:false}));
  const identity={bridge_session_id:session.bridge_session_id,broadcast_id:broadcast,worker_id:worker};
  const claim=await ok(await post("worker/claim",{...identity,worker_kind:"broadcast"}));
  const scope={...identity,lease_epoch:claim.lease_epoch,control_protocol:"share.v1"};
  const beat=(sequence=++seq)=>post("worker/heartbeat",{...scope,heartbeat_seq:sequence,capture_state:"active",ui_background:true,
    ui_generation:generation,input_interrupted:false,usb_connected:true,board_boot_id:boot,mouse_relay_enabled:true});
  const state=()=>db.prepare("SELECT s.state,s.stop_reason,s.mouse_enabled,s.input_end,s.grant_source,g.intent_seq,g.automatic FROM sb_sessions s JOIN sb_share_control g USING(owner_id,device_id,broadcast_id) WHERE s.id=?")
    .bind(identity.bridge_session_id).first();
  const initial=await ok(await beat());
  const grant=async()=>ok(await post("mouse/grant",{...scope,intent_seq:1,expected_control_epoch:initial.control_epoch,
    control_enabled:true,request_id:crypto.randomUUID(),hardware_id:hardware,board_boot_id:boot}));
  return {device,identity,beat,state,grant,replay:()=>beat(seq)};
}

test("T205 local D1: one manual grant survives 15s and 30s gaps, then 70s offline ends sharing",async t=>{
  const {db,service,tick}=await leaseDatabase(t);
  const {device,beat,state,grant,replay}=await manualSession(db,service);
  let epoch=Number((await grant()).control_epoch);
  for(const gap of [15000,30000]){
    tick(gap);
    const late=await ok(await beat());
    assert.equal(late.directive,"all_release");
    assert.equal(late.share_allowed,true);
    assert.equal(late.control_epoch,epoch+1);
    assert.equal(late.execution_remaining_ms,0);
    assert.deepEqual(await state(),{state:"active",stop_reason:null,mouse_enabled:1,input_end:0,grant_source:"manual",intent_seq:1,automatic:0});
    assert.equal((await ok(await replay())).stale_heartbeat,true);
    assert.equal((await state())?.input_end,0);
    tick(1000);
    const resumed=await ok(await beat());
    assert.equal(resumed.directive,"continue");
    assert.equal(resumed.share_allowed,true);
    assert.equal(resumed.control_epoch,Number(late.control_epoch)+1);
    assert.equal((await state())?.input_end,service.now()+10000);
    epoch=Number(resumed.control_epoch);
  }
  tick(70000);
  assert.equal((await beat()).status,409);
  assert.deepEqual(await state(),{state:"stopped",stop_reason:"offline_timeout",mouse_enabled:0,input_end:0,grant_source:"manual",intent_seq:1,automatic:0});
  assert.equal((await beat()).status,409);
  assert.equal((await db.prepare("SELECT current_session FROM sb_devices WHERE id=?").bind(device).first())?.current_session,null);
});

test("T205 local D1: 0042 preserves active grants and applies the lease table to existing sessions",async t=>{
  const {db,service,tick}=await leaseDatabase(t,true);
  const granted=await manualSession(db,service), ungranted=await manualSession(db,service);
  const epoch=Number((await granted.grant()).control_epoch);
  const snapshot=()=>db.prepare(`SELECT s.id,s.state,s.mouse_enabled,s.control_epoch,s.input_end,s.grant_source,
    g.intent_seq,g.automatic FROM sb_sessions s JOIN sb_share_control g USING(owner_id,device_id,broadcast_id)
    WHERE s.control_protocol='share.v1' ORDER BY s.id`).all();
  const before=(await snapshot()).results;
  const allowed=before.find(row=>row.id===granted.identity.bridge_session_id)!;
  const denied=before.find(row=>row.id===ungranted.identity.bridge_session_id)!;
  assert.deepEqual([allowed.state,allowed.mouse_enabled,allowed.control_epoch,allowed.input_end,allowed.grant_source],
    ["active",1,epoch,service.now()+10000,"manual"]);
  assert.deepEqual([denied.state,denied.mouse_enabled,denied.input_end],["active",0,0]);
  await applyMigration(db,leaseMigration);
  assert.deepEqual((await snapshot()).results,before);
  for(const [gap,allow,increment] of [[1000,true,0],[15000,false,1],[1000,true,2]] as const){
    tick(gap);
    const active=await ok(await granted.beat());
    assert.deepEqual([active.directive,active.share_allowed,active.control_epoch],[allow?"continue":"all_release",true,epoch+increment]);
    assert.deepEqual(await granted.state(),{state:"active",stop_reason:null,mouse_enabled:1,
      input_end:allow?service.now()+10000:0,grant_source:"manual",intent_seq:1,automatic:0});
    const idle=await ok(await ungranted.beat());
    assert.deepEqual([idle.directive,idle.share_allowed,idle.control_epoch],["all_release",false,denied.control_epoch]);
    assert.equal((await ungranted.state())?.input_end,0);
  }
});
