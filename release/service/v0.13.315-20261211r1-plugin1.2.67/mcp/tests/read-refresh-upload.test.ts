import legacyResponses from "./fixtures/heartbeat-a0db7da.json" with { type: "json" };
import protocols from "../contracts/device-protocols.v1.json" with { type: "json" };
import freshness from "../contracts/freshness-contract.v1.json" with { type: "json" };
import test from "node:test";
import assert from "node:assert/strict";
import jpeg from "jpeg-js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { BridgeEngine, hash } from "../lib/bridge-engine.ts";
import { queueReadRefresh } from "../lib/read-refresh.ts";
import { handleDeviceRequest } from "../lib/device-api.ts";
import { FrameUploadPermits, framePermitHeader } from "../lib/frame-upload-permit.ts";
import { DB, Bucket } from "./fixtures/retention.ts";

test("CC01 migration coalesces existing pending rows and preserves outstanding claims",()=>{
  const db=new DB(46).raw;
  try{
    const put=db.prepare(`INSERT INTO sb_refreshes(id,owner_id,device_id,session_id,broadcast_id,
      capture_generation,state,created_at,expires_at,min_seq,min_capture_mono)
      VALUES(?,'o','d','s','b',?,?,0,?,0,0)`);
    put.run("first","g","read_wait",100);
    put.run("second","g","read_wait",200);
    put.run("claimed","g","claimed",50);
    put.run("other","g2","read_wait",100);
    db.exec(readFileSync("drizzle/0046_shared_read_refresh.sql","utf8"));
    assert.deepEqual(db.prepare("SELECT id FROM sb_refreshes ORDER BY id").all().map(row=>row.id),
      ["claimed","other","second"]);
    assert.throws(()=>put.run("extra","g","read_wait",300),/UNIQUE/);
  }finally{db.close();}
});

test("refresh delivery shares authenticated frame writes and both committed heartbeat paths", async () => {
  const db = new DB(),
    service = new BridgeEngine({
      db: db as unknown as D1Database,
      bucket: new Bucket() as unknown as R2Bucket,
      framePermits: new FrameUploadPermits("34".repeat(32)),
      schedule: () => {},
    });
  const device = randomUUID(),
    owner = randomUUID(),
    token = randomUUID().repeat(2),
    now = Date.now();
  db.raw
    .prepare(
      "INSERT INTO sb_devices(id,owner_id,name,token_hash,token_expires,confirmed_at,created_at) VALUES(?,?,'test',?,?,?,?)",
    )
    .run(device, owner, await hash(token), now + 60000, now, now);
  const headers = { Authorization: "Bearer " + token };
  const actor = await service.authenticate(new Request("https://offline.invalid", { headers }));
  const broadcast = randomUUID(),
    worker = randomUUID(),
    generation = randomUUID();
  const session = await service.createSession(actor, {
    mode: "broadcast",
    broadcast_id: broadcast,
    request_id: randomUUID(),
    control_protocol: "share.v1",
    control_enabled: false,
  });
  const route = {
    bridge_session_id: session.bridge_session_id,
    broadcast_id: broadcast,
    worker_id: worker,
  };
  const claimed = await service.claimWorker(actor, { ...route, worker_kind: "broadcast" });
  const scope = { ...route, lease_epoch: claimed.lease_epoch };
  const heartbeat = (seq: number, gen = generation) => ({
    ...scope,
    capture_state: "active",
    heartbeat_seq: seq,
    usb_connected: false,
    capture_visibility: "waiting",
    capture_visibility_generation: gen,
    read_refresh_supported: true,
  });
  const { countRejectedFrame } = await import("../lib/capture-rejection-journal.ts");
  countRejectedFrame(
    device,
    String(session.bridge_session_id),
    "STALE_CAPTURE_GENERATION",
    Date.now(),
  );
  countRejectedFrame(device, String(session.bridge_session_id), "OLD_FRAME", Date.now());
  countRejectedFrame(device, String(session.bridge_session_id), "PRIVATE_PAYLOAD", Date.now());
  const cold = await service.heartbeat(actor, heartbeat(1));
  assert.deepEqual(Reflect.get(cold, "capture_visibility_ack"), {
    generation,
    visibility: "waiting",
    heartbeat_seq: 1,
  });
  const persisted = db.raw
    .prepare(
      "SELECT data_json FROM sb_timing_journal WHERE json_extract(data_json,'$.record_kind')='capture_rejections'",
    )
    .all();
  assert.equal(persisted.length, 1);
  assert.deepEqual(JSON.parse(String(persisted[0].data_json)).counts, {
    STALE_CAPTURE_GENERATION: 1,
    OLD_FRAME: 1,
  });
  let hotWire="";
  const hot = async (seq: number, gen = generation, query = false) => {
    const r = await handleDeviceRequest(
      new Request("https://offline.invalid/v1/device/worker/heartbeat", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({...heartbeat(seq, gen),...(query ? {device_protocols_query:true} : {})}),
      }),
      { engine: () => service },
    );
    assert.equal(r.status, 200);
    hotWire=await r.text();
    return JSON.parse(hotWire) as Record<string, any>;
  };
  const hotLegacy = await hot(2);
  assert.equal(Object.hasOwn(hotLegacy,"device_protocols"),false);
  assert.equal(Object.hasOwn(cold,"device_protocols"),false);
  // Real pre-change bytes; substitute only this session's UUID and times.
  const expectedWire=(legacy:typeof legacyResponses.cold,body:Record<string,unknown>)=>
    JSON.stringify(legacy).replace("GENERATION",generation)
      .replace('"LAST_TOOL_AT"',String(body.last_tool_at)).replace("SERVER_TIME",String(body.server_time));
  assert.equal(JSON.stringify(cold),expectedWire(legacyResponses.cold,cold));
  assert.equal(hotWire,expectedWire(legacyResponses.hot,hotLegacy));
  assert.deepEqual(hotLegacy.capture_visibility_ack, {
    generation,
    visibility: "waiting",
    heartbeat_seq: 2,
  });
  countRejectedFrame(device,String(session.bridge_session_id),"CLOCK_UNCERTAIN",Date.now());
  const stale = await hot(1, randomUUID(), true);
  assert.equal(stale.device_protocols,undefined);
  assert.equal(stale.stale_heartbeat, true);
  assert.equal(stale.capture_visibility_ack, undefined);
  const pixels = jpeg.encode(
    { width: 16, height: 32, data: Buffer.alloc(16 * 32 * 4, 150) },
    70,
  ).data;
  let sequence = 0;
  const sha = await hash(pixels);
  const probe = await service.clockProbe(actor);
  const send = async (
    observation: boolean,
    capable: boolean,
    extra: Record<string, unknown> = {},
    permit?: string,
  ) => {
    const n = ++sequence,
      meta = {
        ...scope,
        frame_id: randomUUID(),
        frame_seq: n,
        capture_visibility_generation: generation,
        captured_at: probe.server_time,
        capture_age_ms: 0,
        capture_mono_ms: 10000 + n,
        width: 16,
        height: 32,
        native_width_px: 16,
        native_height_px: 32,
        orientation: "portrait",
        orientation_epoch: 0,
        content_rect: { x: 0, y: 0, width: 16, height: 32 },
        transform_version: "1",
        provenance: "device_capture",
        sampling_reason: "initial",
        content_sha256: sha,
        capture_clock_verified: true,
        clock_probe_id: probe.clock_probe_id,
        capture_offset_ms: n,
        clock_rtt_ms: 10,
        source_seq: n,
        ...extra,
      };
    const request = new Request("https://offline.invalid", {
      headers: {
        ...headers,
        ...(capable ? { "X-SaySo-Read-Refresh": "upload.v1" } : {}),
        ...(permit ? { [framePermitHeader]: permit } : {}),
        "Content-Length": String(pixels.length),
      },
    });
    return observation
      ? service.acceptObservationRequest(request, meta)
      : service.acceptFrameRequest(request, meta, async () => pixels);
  };
  const queue = (remaining=5000) =>
    queueReadRefresh(
      service,
      owner,
      {
        device,
        session: String(route.bridge_session_id),
        lease: Number(scope.lease_epoch),
        generation,
      },
      remaining,
    );
  const claimVia = (id:string) => db.raw.prepare("SELECT claim_via FROM sb_refreshes WHERE id=?").get(id)?.claim_via;
  const [short,first,peer] = await Promise.all([queue(800),queue(),queue(1000)]);
  assert.ok(short && first && peer);
  assert.equal(short.id,first.id);
  assert.equal(peer.id,first.id);
  const pending=db.raw.prepare("SELECT reader_count,expires_at FROM sb_refreshes WHERE id=?");
  assert.equal(pending.get(first.id)?.reader_count,3);
  assert.ok(Number(pending.get(first.id)?.expires_at)>=now+5000);
  await Promise.all([short.remove(),short.remove()]);
  assert.equal(pending.get(first.id)?.reader_count,2);
  assert.equal(Reflect.get(await send(false, false), "read_refresh"), undefined);
  assert.equal(Reflect.get(await send(true, false), "read_refresh"), undefined);
  assert.equal(db.raw.prepare("SELECT state FROM sb_refreshes").get()!.state, "read_wait");
  const image = await send(false, true),
    demand = Reflect.get(image, "read_refresh");
  assert.equal(demand.capture_generation, generation);
  const anchor = db.raw.prepare("SELECT created_at FROM sb_refreshes").get()!.created_at;
  assert.equal((await hot(3)).read_refresh.refresh_request_id, demand.refresh_request_id);
  assert.equal(db.raw.prepare("SELECT created_at FROM sb_refreshes").get()!.created_at, anchor);
  assert.equal(claimVia(first.id),"upload");
  await peer.remove();
  assert.equal(pending.get(first.id)?.reader_count,1);
  await first.remove();
  assert.equal(pending.get(first.id),undefined);
  const bootstrap = await send(false, true, {}, "request-v1"),
    permit = Reflect.get(bootstrap, "frame_upload_permit");
  assert.equal(typeof permit, "string");
  const viaPermit = await queue();
  assert.ok(viaPermit);
  const fast = await send(false, true, {}, permit);
  assert.equal(Reflect.get(fast, "read_refresh").capture_generation, generation);
  assert.equal(
    Reflect.get(fast, "request_timing_scope"),
    "acceptFrameRequest_permit_entry_to_D1_ack",
  );
  assert.equal(claimVia(viaPermit.id),"upload");
  await viaPermit.remove();
  const second = await queue();
  assert.ok(second);
  const observation = await send(true, true);
  assert.equal(Reflect.get(observation, "read_refresh").capture_generation, generation);
  assert.equal(claimVia(second.id),"upload");
  await second.remove();
  assert.equal(JSON.parse(String(db.raw.prepare("SELECT data_json FROM sb_timing_journal WHERE json_extract(data_json,'$.record_kind')='capture_rejections'").get()!.data_json)).counts.CLOCK_UNCERTAIN,1);
  const third = await queue();
  assert.ok(third);
  await assert.rejects(
    send(true, true, { frame_id: Reflect.get(observation, "accepted_frame_id") }),
    /FRAME_ID_REUSED/,
  );
  assert.equal(db.raw.prepare("SELECT state FROM sb_refreshes").get()!.state, "read_wait");
  await assert.rejects(send(false, true, { capture_visibility_generation: randomUUID() }));
  assert.equal(db.raw.prepare("SELECT state FROM sb_refreshes").get()!.state, "read_wait");
  const beat = await hot(4);
  const same = await send(true, true);
  assert.equal(
    Reflect.get(same, "read_refresh").refresh_request_id,
    beat.read_refresh.refresh_request_id,
  );
  await assert.rejects(send(false,true,{capture_age_ms:1550}),/OLD_CAPTURE/);
  const {diagnosticsEnabled}=await import("../lib/build-profile.ts");
  if(!diagnosticsEnabled)assert.equal(db.raw.prepare("SELECT count(*) AS n FROM sb_metrics WHERE kind='upload_rejected'").get()!.n,0);
  const coldQuery = await service.heartbeat(actor,{...heartbeat(5),device_protocols_query:true});
  assert.deepEqual(protocols,{v:1,source_binding:"v1",read_refresh_upload:"upload.v1",capture_visibility_ack:"v1",freshness_contract:freshness.version});
  assert.deepEqual(Reflect.get(coldQuery,"device_protocols"),protocols);
  const coldStale = await service.heartbeat(actor,{...heartbeat(4),device_protocols_query:true});
  assert.equal(Reflect.get(coldStale,"stale_heartbeat"),true);
  assert.equal(Object.hasOwn(coldStale,"device_protocols"),false);
  assert.deepEqual((await hot(6,generation,true)).device_protocols,protocols);
  assert.equal(claimVia(third.id),"heartbeat");
  // A failed DELETE leaves this exact claim, its issue time and expiry intact.
  db.raw.exec("CREATE TRIGGER refuse_cleanup BEFORE DELETE ON sb_refreshes BEGIN SELECT RAISE(ABORT,'cleanup unavailable'); END");
  await assert.rejects(third.remove,/cleanup unavailable/);
  const id=third.id;
  const anchorBefore=db.raw.prepare("SELECT created_at,expires_at,min_seq,min_capture_mono FROM sb_refreshes WHERE id=?").get(id)!;
  assert.equal((await hot(7)).read_refresh.refresh_request_id,id);
  assert.deepEqual(db.raw.prepare("SELECT created_at,expires_at,min_seq,min_capture_mono FROM sb_refreshes WHERE id=?").get(id),anchorBefore);
  const received=10000+sequence;
  const tag={refresh_request_id:id,refresh_received_mono_ms:received};
  await assert.rejects(send(false,true,{...tag,capture_mono_ms:received}),/OLD_CAPTURE/);
  await send(false,true,tag);
  assert.equal(db.raw.prepare("SELECT state FROM sb_refreshes WHERE id=?").get(id)?.state,"completed");
  assert.equal((await hot(8)).read_refresh,undefined);
  await assert.rejects(send(false,true,tag),/INVALID_REFRESH/);
  db.raw.exec("DROP TRIGGER refuse_cleanup");
  await third.remove();
});
