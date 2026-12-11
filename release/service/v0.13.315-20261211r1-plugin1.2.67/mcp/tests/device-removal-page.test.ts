import assert from "node:assert/strict";
import test from "node:test";
import { randomBytes, randomUUID } from "node:crypto";
import { BridgeEngine, hash } from "../lib/bridge-engine.ts";
import { handleDeviceRequest } from "../lib/device-api.ts";
import { deviceConnectionLabel } from "../lib/device-connection-label.ts";
import { removeDeviceFromPage } from "../lib/device-removal-http.ts";
import { removalPageToken } from "../lib/device-removal-token.ts";
import { DB, Bucket } from "./fixtures/retention.ts";

const origin = "https://service.invalid";
const owner = { id: "owner", label: "Owner" };
const foreign = { id: "other", label: "Other" };
const secret = randomBytes(32).toString("hex");

test("device status in both languages, including exact elapsed-time boundaries", () => {
  const now = Date.UTC(2026, 11, 7);
  for (const [elapsed, en, zh] of [
    [0, "just now", "刚刚"], [59_999, "just now", "刚刚"], [60_000, "1 minute ago", "1 分钟前"],
    [59 * 60_000, "59 minutes ago", "59 分钟前"], [3600_000, "1 hour ago", "1 小时前"],
    [23 * 3600_000, "23 hours ago", "23 小时前"], [86400_000, "1 day ago", "1 天前"],
    [30 * 86400_000, "30 days ago", "30 天前"], [30 * 86400_000 + 1, "on November 6, 2026", "2026年11月6日"],
  ] as const) {
    const last = new Date(now - elapsed).toISOString();
    assert.equal(deviceConnectionLabel("not_started", last, now, false), "Last connected " + en);
    assert.equal(deviceConnectionLabel("paused", last, now, true), "上次连接：" + zh);
  }
  for (const zh of [false, true]) {
    assert.equal(deviceConnectionLabel("interrupted", null, now, zh), zh ? "还没连接过" : "Never connected");
    assert.equal(deviceConnectionLabel("active", null, now, zh), zh ? "正在共享" : "Sharing now");
  }
});

function fixture() {
  const db = new DB(), now = Date.now();
  const engine = new BridgeEngine({ db: db as unknown as D1Database, bucket: new Bucket() as unknown as R2Bucket });
  async function phone(user = owner, created = now, seen = 0) {
    const id = randomUUID(), bearer = randomBytes(32).toString("base64url");
    db.raw.prepare("INSERT INTO sb_devices(id,owner_id,name,created_at,last_seen,token_hash,token_expires) VALUES(?,?,?,?,?,?,?)")
      .run(id, user.id, "iPhone 16 Pro", created, seen, await hash(bearer), now + 86400_000);
    return { id, bearer };
  }
  return { db, now, engine, phone };
}

test("device list orders by last connection with creation fallback before limiting to 20", async () => {
  const f = fixture();
  const recent = await f.phone(owner, f.now - 5000, f.now);
  for (let i = 0; i < 20; i++) await f.phone(owner, f.now - 3000 + i, f.now - 2000 + i);
  const never = await f.phone(owner, f.now - 1);
  await f.phone(foreign);
  const list = await f.engine.listDevices(owner);
  assert.equal(list.length, 20);
  assert.deepEqual(list.slice(0, 2).map(d => d.device_id), [recent.id, never.id]);
  assert.equal(list[1].last_heartbeat_at, null);
  assert.ok(list.every(d => d.name === "iPhone 16 Pro"));
});

function post(device: string, token: string, reqOrigin: string | null = origin) {
  const headers = new Headers();
  if (reqOrigin !== null) headers.set("Origin", reqOrigin);
  return new Request(origin + "/devices/remove", { method: "POST", headers, body: new URLSearchParams({ device, token }) });
}

test("page removal rejects invalid authority, target, method, origin and page token before mutation", async () => {
  const f = fixture(), a = await f.phone(), b = await f.phone(foreign), other = await f.phone();
  const token = await removalPageToken(secret, owner.id, a.id, f.now);
  const missing = new Request(origin + "/devices/remove", { method: "POST", headers: { Origin: origin }, body: new URLSearchParams({ device: a.id }) });
  const inQuery = post(a.id, token);
  const cases = [
    [post(a.id, token), null, 401], [post(a.id, token), foreign, 403],
    [post(b.id, await removalPageToken(secret, owner.id, b.id, f.now)), owner, 404],
    [post(other.id, token), owner, 403], [post(a.id, token, null), owner, 403],
    [post(a.id, token, "https://other.invalid"), owner, 403],
    [new Request(origin + "/devices/remove?device=" + a.id, inQuery), owner, 400],
    [new Request(origin + "/devices/remove"), owner, 405],
    [missing, owner, 403], [post(a.id, "wrong"), owner, 403],
    [post(a.id, await removalPageToken(randomBytes(32).toString("hex"), owner.id, a.id, f.now)), owner, 403],
    [post(a.id, await removalPageToken(secret, owner.id, a.id, f.now - 900_000)), owner, 403],
  ] as const;
  for (const [request, user, expected] of cases) {
    assert.equal((await removeDeviceFromPage(request, user, () => f.engine, secret)).status, expected);
  }
  assert.equal(f.db.raw.prepare("SELECT count(*) AS n FROM sb_erasure_jobs").get()?.n, 0);
  assert.equal(f.db.raw.prepare("SELECT sum(revoked) AS n FROM sb_devices").get()?.n, 0);
});

test("a valid page token cannot remove a device that started sharing after rendering", async () => {
  const f = fixture(), device = await f.phone(), token = await removalPageToken(secret, owner.id, device.id, f.now);
  const session = randomUUID();
  f.db.raw.prepare("INSERT INTO sb_sessions(id,owner_id,device_id,broadcast_id,request_id,body_hash,state,capture_state,created_at) VALUES(?,?,?,?,?,?,'active','active',?)")
    .run(session, owner.id, device.id, randomUUID(), randomUUID(), "fixture", f.now);
  f.db.raw.prepare("UPDATE sb_devices SET current_session=?,worker_expires=? WHERE id=?").run(session, f.now + 60_000, device.id);
  assert.equal((await removeDeviceFromPage(post(device.id, token), owner, () => f.engine, secret)).status, 409);
  assert.equal(f.db.raw.prepare("SELECT count(*) AS n FROM sb_erasure_jobs").get()?.n, 0);
  assert.equal((await f.engine.listDevices(owner))[0].home_status.screen_sharing, "active");
});

test("concurrent confirmations revoke only the intended device, start one job and fence its bearer", async () => {
  const f = fixture(), device = await f.phone(), other = await f.phone();
  const token = await removalPageToken(secret, owner.id, device.id, f.now);
  const call = () => removeDeviceFromPage(post(device.id, token), owner, () => f.engine, secret);
  const status = () => handleDeviceRequest(new Request(origin + "/v1/device/status", {
    headers: { Authorization: "Bearer " + device.bearer },
  }), { engine: () => f.engine });
  assert.equal((await status()).status, 200);
  const responses = await Promise.all([call(), call()]);
  assert.deepEqual(responses.map(r => r.status).sort(), [303, 404]);
  assert.equal(responses.find(r => r.status === 303)?.headers.get("Location"), "/?removed=1#devices");
  assert.deepEqual((await f.engine.listDevices(owner)).map(d => d.device_id), [other.id]);
  const jobs = f.db.raw.prepare("SELECT owner_id,device_id,scope,fenced,state FROM sb_erasure_jobs").all();
  assert.deepEqual(jobs.map(j => ({...j})), [{ owner_id: owner.id, device_id: device.id, scope: "device", fenced: 1, state: "partial" }]);
  assert.equal((await status()).status, 401);
  const heartbeat = new Request(origin + "/v1/device/worker/heartbeat", {
    method: "POST", headers: { Authorization: "Bearer " + device.bearer },
    body: JSON.stringify({ bridge_session_id: randomUUID(), broadcast_id: randomUUID(), worker_id: randomUUID(),
      lease_epoch: 1, capture_state: "active", usb_connected: false }),
  });
  assert.equal((await handleDeviceRequest(heartbeat, { engine: () => f.engine })).status, 401);
});
