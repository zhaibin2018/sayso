import { DataErasure } from "../lib/data-erasure.ts";
import { readFileSync, readdirSync } from "node:fs";
import { maintenancePages } from "../lib/maintenance-pages.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DB, Bucket } from "./fixtures/retention.ts";
import { DAY } from "../lib/retention-policy.ts";
import { maintenanceHealth, retentionInventory } from "../lib/maintenance-health.ts";
import {
  runMaintenance,
  MAINTENANCE_CATCHUP_INTERVAL_MS,
  MAINTENANCE_INTERVAL_MS,
} from "../lib/retention-maintenance.ts";
import { getDebugReport } from "../lib/debug-report.ts";

const fixture = () => {
  const db = new DB(),
    bucket = new Bucket();
  let now = 20 * DAY;
  const put = db.raw.prepare(
    "INSERT INTO sb_metrics(id,owner_id,device_id,kind,bytes,duration_ms,created_at) VALUES(?,'owner','device','upload',1,1,?)",
  );
  let sequence = 0;
  return {
    db,
    bucket,
    now: () => now,
    tick: (ms: number) => (now += ms),
    seed: (n: number, at = now - DAY) => {
      db.raw.exec("BEGIN");
      for (let i = 0; i < n; i++) put.run(String(sequence++), at);
      db.raw.exec("COMMIT");
    },
    run: (source: "owner" | "request" = "owner") =>
      runMaintenance(db as any, bucket as any, source, () => now),
  };
};

test("D215 missing owner and high backlog are explicit health alarms without granting maintenance access", () => {
  assert.equal(maintenanceHealth({ backlog: 6999 }, undefined, 0).owner_configured, false);
  assert.equal(maintenanceHealth({ backlog: 6999 }, "owner", 0).warning, false);
  const high = maintenanceHealth({ backlog: 7000, due_at: 0, failures: 3 }, "owner", 120001);
  assert.equal(high.warning, true);
  assert.equal(high.overdue, true);
  assert.equal(high.failures, 3);
  assert.equal(maintenanceHealth({ overloaded: 1, backlog: 10001 }, "owner", 0).overloaded, true);
});

test("D215 whitelist inventory is read-only, counts the exact TTL boundary and preserves unsettled writes and retired fences", async () => {
  const f = fixture();
  f.seed(3);
  f.seed(2, f.now() - DAY + 1);
  for (const [id, gc] of [
    ["put", 0],
    ["gc", 1],
    ["retired", 2],
  ] as const)
    f.db.raw
      .prepare(
        "INSERT INTO sb_storage_writes(id,owner_id,device_id,session_id,image_key,started_at,is_gc) VALUES(?,'PRIVATE_OWNER','d','s',?,0,?)",
      )
      .run(id, "screens/PRIVATE_OWNER/d/s/" + id, gc);
  const before = f.db.raw.prepare("SELECT total_changes() AS n").get()!.n;
  const counts = await retentionInventory(f.db as any, f.now());
  assert.deepEqual(
    counts.tables.find((r) => r.table === "sb_metrics"),
    { table: "sb_metrics", due: 3, not_due: 2 },
  );
  assert.deepEqual(counts.storage, { unsettled_puts: 1, pending_gc: 1, retired_fences: 1 });
  assert.equal(f.db.raw.prepare("SELECT total_changes() AS n").get()!.n, before);
  assert.doesNotMatch(JSON.stringify(counts), /PRIVATE_OWNER|screens\/|image_key|token/);
});

test("D215 debug report retains its envelope, warns on missing owner, and restricts site-wide counters to the pinned owner", async () => {
  const f = fixture(),
    service = { db: f.db as any, now: f.now };
  f.seed(2);
  f.db.raw.exec("UPDATE sb_maintenance_state SET backlog=7000");
  const missing = await getDebugReport(service, { id: "owner", label: "" }, {}, "fixture.invalid");
  assert.deepEqual(Object.keys(missing), ["report"]);
  assert.match(missing.report, /MAINTENANCE_OWNER_NOT_CONFIGURED/);
  assert.match(missing.report, /MAINTENANCE_BACKLOG_HIGH/);
  assert.doesNotMatch(missing.report, /sb_metrics/);
  const other = await getDebugReport(
    service,
    { id: "other", label: "" },
    {},
    "fixture.invalid",
    "owner",
  );
  assert.doesNotMatch(other.report, /sb_metrics/);
  const own = await getDebugReport(
    service,
    { id: "owner", label: "" },
    {},
    "fixture.invalid",
    "owner",
  );
  assert.match(own.report, /sb_metrics \| 2 \| 0/);
  assert.equal(f.db.raw.prepare("SELECT count(*) n FROM sb_maintenance_runs").get()!.n, 0);
});

test("D215 recovery snapshots precede cleanup; due/CAS catchup drains only expired rows and automatically releases the breaker", async (t) => {
  const f = fixture();
  f.seed(11201);
  f.seed(3, f.now());
  await f.run("request");
  let state = f.db.raw.prepare("SELECT * FROM sb_maintenance_state").get()!;
  assert.equal(state.overloaded, 0);
  assert.equal(state.telemetry_overloaded, 1);
  assert.equal(state.due_at, f.now() + MAINTENANCE_CATCHUP_INTERVAL_MS);
  assert.equal((await f.run("request")).attempted, false);
  f.tick(MAINTENANCE_CATCHUP_INTERVAL_MS);
  const logs: string[] = [];
  t.mock.method(console, "info", (value: string) => logs.push(value));
  const both = await Promise.all([f.run("request"), f.run()]);
  assert.equal(both.filter((r) => r.attempted).length, 1);
  const snapshot = JSON.parse(logs[0]);
  assert.equal(snapshot.event, "maintenance_backlog_inventory");
  assert.deepEqual(
    snapshot.tables.find((r: any) => r.table === "sb_metrics"),
    { table: "sb_metrics", due: 11101, not_due: 3 },
  );
  state = f.db.raw.prepare("SELECT * FROM sb_maintenance_state").get()!;
  assert.equal(state.backlog, 0);
  assert.equal(state.telemetry_backlog, 0);
  assert.equal(state.telemetry_overloaded, 0);
  assert.equal(state.failures, 0);
  assert.equal(f.db.raw.prepare("SELECT count(*) n FROM sb_metrics").get()!.n, 3);
  // Once no due rows remain, return to the normal one-minute background cadence.
  state = f.db.raw.prepare("SELECT * FROM sb_maintenance_state").get()!;
  assert.equal(state.due_at, (state.last_attempt_at as number) + MAINTENANCE_INTERVAL_MS);
});

test("D215 sustained expiry above the old 100/minute capacity catches up without raising the backlog cap", async () => {
  const f = fixture();
  f.seed(7200);
  await f.run("request");
  for (let minute = 0; minute < 8; minute++) {
    f.seed(300);
    for (let page = 0; page < 12; page++) {
      f.tick(5000);
      await f.run("request");
    }
    const state = f.db.raw.prepare("SELECT backlog,overloaded FROM sb_maintenance_state").get()!;
    assert.equal(state.overloaded, 0);
    assert.ok(Number(state.backlog) < 7200);
  }
  assert.ok(Number(f.db.raw.prepare("SELECT count(*) n FROM sb_metrics").get()!.n) < 1000);
});

test("0040 upgrades 160000 expired diagnostics with no frames and drains them through the leased runner", async () => {
  const db = new DB(40), bucket = new Bucket();
  let now = Date.now();
  const series = "WITH RECURSIVE ids(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM ids WHERE i<80000)";
  db.raw.exec(series+" INSERT INTO sb_observations(id,device_id,frame_id,created_at) SELECT i,'device',i,0 FROM ids");
  db.raw.exec(series+" INSERT INTO sb_metrics(id,owner_id,device_id,kind,bytes,duration_ms,created_at) SELECT i,'owner','device','upload',1,1,0 FROM ids");
  db.raw.exec("UPDATE sb_maintenance_state SET overloaded=1,backlog=10001");
  db.raw.exec(readFileSync("drizzle/0040_split_maintenance_backlog.sql","utf8"));
  const state = () => db.raw.prepare("SELECT * FROM sb_maintenance_state").get()!;
  const plan=db.raw.prepare("EXPLAIN QUERY PLAN SELECT a.acceptance_json FROM sb_devices d LEFT JOIN sb_frame_proofs a ON a.id=d.id||':'||? WHERE d.id=?").all("frame","device");
  assert.doesNotMatch(plan.map(row=>row.detail).join(" "),/MATERIALIZE|SCAN sb_(observations|overflow_frame_proofs|frame_proof_keys)/i);
  assert.equal(state().overloaded,1);
  assert.equal(state().telemetry_overloaded,1);
  // The upgrade assertions above cover 0040. Run the current maintenance
  // implementation against its own schema after applying subsequent migrations.
  for(const file of readdirSync("drizzle").filter(f=>f.endsWith(".sql") && Number(f.slice(0,4))>40).sort())
    db.raw.exec(readFileSync("drizzle/"+file,"utf8"));
  for (let round=0;round<4;round++) {
    const result=await runMaintenance(db as any,bucket as any,"owner",()=>now);
    assert.ok("state" in result);
    assert.equal(state().overloaded,0);
    assert.equal(state().lock_until,0);
    if(round===0) {
      assert.equal(state().telemetry_overloaded,1);
      for (const table of ["sb_observations","sb_metrics","sb_timing_journal","sb_voice_bench"])
        assert.equal(db.raw.prepare("INSERT INTO "+table+" DEFAULT VALUES").run().changes,0);
      assert.equal(db.raw.prepare("INSERT INTO sb_frames(device_id,owner_id,session_id,frame_id,frame_seq,lease_epoch,image_key,sha256,metadata,received_at,expires_at,storage_ready) VALUES('d','o','s','f',1,1,'key','h','{}',0,1,1)").run().changes,1);
    }
    now=Number(state().due_at);
  }
  assert.equal(state().telemetry_backlog,0);
  assert.equal(state().telemetry_overloaded,0);
  assert.equal(db.raw.prepare("SELECT (SELECT count(*) FROM sb_observations)+(SELECT count(*) FROM sb_metrics) n").get()!.n,0);
});

test("slow diagnostic page finishes with lease headroom and starts no further page after the budget", async () => {
  const f=fixture();
  f.seed(16000);
  const start=f.now();
  f.db.raw.prepare("UPDATE sb_maintenance_state SET lock_token='owned', lock_until=?").run(start+120000);
  const batch=f.db.batch.bind(f.db);
  f.db.batch=async statements=>{const result=await batch(statements);f.tick(21000);return result;};
  const pages=maintenancePages(f.db as any,start,"owned",f.now);
  assert.equal(await pages.cleanDiagnostics(true,start+20000),5000);
  assert.ok(f.now()<start+120000);
  assert.equal(await pages.cleanDiagnostics(true,start+20000),0);
});

test("overload receipts keep cross-mode replay protection, expire at 24h and obey device erasure",async()=>{
  const f=fixture(),raw=f.db.raw,device=crypto.randomUUID();
  const put=raw.prepare("INSERT INTO sb_frame_proofs(id,device_id,frame_id,created_at) VALUES(?,?,?,?)");
  raw.prepare("INSERT INTO sb_devices(id,owner_id,name,token_hash,token_expires,created_at) VALUES(?,'owner','test','hash',?,?)").run(device,f.now()+DAY,f.now());
  put.run("normal",device,"f1",f.now());
  raw.exec("UPDATE sb_maintenance_state SET telemetry_overloaded=1");
  assert.throws(()=>put.run("normal",device,"f1",f.now()),/FRAME_ID_REUSED/);
  put.run("private",device,"f2",f.now());
  put.run("expired",device,"f3",f.now()-DAY);
  put.run("other","other-device","f4",f.now());
  await f.run();
  assert.equal(raw.prepare("SELECT id FROM sb_frame_proofs WHERE id='expired'").get(),undefined);
  assert.throws(()=>put.run("private",device,"f2",f.now()),/FRAME_ID_REUSED/);
  const erase=new DataErasure(f.db as any,f.bucket as any,f.now);
  let job=await erase.request({id:crypto.randomUUID(),scope:"device",owner:"owner",device});
  for(let page=0;page<80&&job.state!=="complete";page++)job=await erase.advance(job.id);
  assert.equal(job.state,"complete");
  assert.deepEqual(raw.prepare("SELECT id FROM sb_frame_proof_keys").all().map(r=>r.id),["other"]);
  raw.exec("UPDATE sb_maintenance_state SET telemetry_overloaded=1");
  assert.throws(()=>put.run("late",device,"f5",f.now()),/ERASURE_SCOPE_CLOSED/);
});

test("an incomplete content inventory cannot reopen a previously closed fence",async()=>{
  const f=fixture();
  f.db.raw.exec("UPDATE sb_maintenance_state SET overloaded=1,backlog=10001,telemetry_overloaded=1,telemetry_backlog=10001");
  f.bucket.list=async()=>{throw Error("fixture list unavailable");};
  await f.run();
  const state=f.db.raw.prepare("SELECT * FROM sb_maintenance_state").get()!;
  assert.equal(state.overloaded,1);
  assert.equal(state.telemetry_overloaded,1);
  assert.equal(state.failures,1);
});

test("a rolled-back 0032 lease completion restores the combined diagnostic fence",()=>{
  const f=fixture();
  for(const [time,overloaded] of [[100,1],[200,0]]){
    f.db.raw.prepare("UPDATE sb_maintenance_state SET lock_token='legacy',last_attempt_at=?").run(time);
    f.db.raw.prepare("UPDATE sb_maintenance_state SET backlog=?,overloaded=?,lock_token=NULL WHERE id=1").run(overloaded*10001,overloaded);
    assert.equal(f.db.raw.prepare("SELECT telemetry_overloaded FROM sb_maintenance_state").get()!.telemetry_overloaded,overloaded);
  }
});
