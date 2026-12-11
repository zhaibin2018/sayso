import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DB} from "./fixtures/retention.ts";
import {retentionPolicies,DAY} from "../lib/retention-policy.ts";
import * as constants from "../lib/freshness-contract.ts";
import {staticHeartbeatLimitMS,captureFreshness} from "../lib/static-screen-freshness.ts";
import {visualReadAgeLimitMS,readTotalBudgetMS,readFindBudgetMS,readReleaseFloorMS} from "../lib/read-policy.ts";

test("D325 application thresholds track the shared freshness contract",()=>{
  const contract=JSON.parse(readFileSync("contracts/freshness-contract.v1.json","utf8"));
  assert.deepEqual(contract,{version:1,...constants});
  assert.deepEqual([staticHeartbeatLimitMS,constants.leaseRenewalMaxMS],[5000,6000]);
  assert.deepEqual([readTotalBudgetMS,readFindBudgetMS,readReleaseFloorMS,visualReadAgeLimitMS],
    [contract.readTotalBudgetMS,contract.readFindBudgetMS,contract.readReleaseFloorMS,contract.liveFrameAgeMS]);
  assert.ok(contract.liveFrameAgeMS>contract.uploadFreshnessMS);
  assert.ok(contract.staticChannelLivenessMS>=2*2500);
  const quiet={callback_idle:true,pending_queue_empty:true,last_callback_processed:true,sharing_state:"active",last_callback_source_seq:1};
  for(const delta of [-1,0])assert.equal(!!captureFreshness({...quiet,last_callback_age_ms:contract.staticCallbackIdleMinMS+delta}),delta===0);
});

for(const base of ["empty","0044"])test("0045 frame facts preserve replay markers, clear both stores and retain for 24h from "+base,()=>{
  const db=new DB(base==="0044"?45:Infinity).raw;
  const put=(id:string,device:string,time:number)=>{
    db.prepare("INSERT INTO sb_frame_proofs(id,device_id,frame_id,created_at) VALUES(?,?,?,?)").run(device+":"+id,device,id,time);
    db.prepare("UPDATE sb_frame_proofs SET acceptance_json='{}' WHERE id=?").run(device+":"+id);
  };
  const now=DAY*3;
  for(const device of ["dev","other"]){
    db.prepare("INSERT INTO sb_sessions(id,owner_id,device_id,broadcast_id,request_id,body_hash,state,capture_state,created_at) VALUES(?,'owner',?,'broadcast',?,'test','active','active',?)").run(device,device,device,now);
    for(const overflow of [0,1]){
      db.prepare("UPDATE sb_maintenance_state SET telemetry_overloaded=? WHERE id=1").run(overflow);
      put("live"+overflow,device,now-60000);put("expired"+overflow,device,now-DAY);
    }
  }
  if(base==="0044")db.exec(readFileSync("drizzle/0045_frame_fact_fields.sql","utf8"));
  assert.ok(db.prepare("PRAGMA table_info(sb_refreshes)").all().some(row=>row.name==="claim_via"));
  for(const name of ["sb_observations_device_created","sb_overflow_frame_proofs_device_created"]){
    assert.deepEqual(db.prepare("SELECT name FROM pragma_index_info(?) ORDER BY seqno").all(name).map(row=>row.name),["device_id","created_at"]);
  }
  const rows=(device:string)=>db.prepare("SELECT acceptance_json FROM sb_frame_proofs WHERE device_id=?").all(device);
  assert.equal(rows("dev").filter(x=>x.acceptance_json!==null).length,4);
  for(const rule of retentionPolicies(now).filter(r=>["sb_observations","sb_overflow_frame_proofs"].includes(r.table)))
    db.prepare("DELETE FROM "+rule.table+" WHERE "+rule.where).run(...rule.values);
  assert.equal(rows("dev").length,2);
  db.exec("UPDATE sb_sessions SET capture_generation='gen' WHERE device_id='dev'");
  assert.equal(rows("dev").length,2);
  assert.ok(rows("dev").every(r=>r.acceptance_json===null));
  assert.ok(rows("other").every(r=>r.acceptance_json==="{}"));
  db.exec("UPDATE sb_frame_proofs SET acceptance_json='{}' WHERE device_id='dev'");
  db.exec("UPDATE sb_sessions SET capture_generation='gen' WHERE device_id='dev'");
  assert.ok(rows("dev").every(r=>r.acceptance_json==="{}"));
  db.exec("UPDATE sb_sessions SET capture_hidden=1 WHERE device_id='dev'");
  assert.ok(rows("dev").every(r=>r.acceptance_json===null));
  assert.ok(rows("other").every(r=>r.acceptance_json==="{}"));
  db.close();
});
