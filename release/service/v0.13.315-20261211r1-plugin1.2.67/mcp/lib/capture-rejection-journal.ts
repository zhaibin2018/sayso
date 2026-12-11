import type { BridgeEngine } from "./bridge-engine.ts";

const reasons = new Set([
  "STALE_CAPTURE_GENERATION",
  "STALE_FRAME_OR_LEASE",
  "OLD_FRAME",
  "OLD_ORIENTATION",
  "OLD_CAPTURE",
  "CLOCK_UNCERTAIN",
  "NEED_IMAGE",
  "FRAME_ID_REUSED",
  "INVALID_REFRESH",
  "STALE_SESSION",
  "STALE_LEASE",
  "CAPTURE_PAUSED",
]);
type Counts = { device: string; since: number; key:string; total:number; flushed:number; counts: Record<string, number> };
const windows = new Map<string, Counts>();
export function countRejectedFrame(device: string, session: string, reason: string, now: number) {
  if (!reasons.has(reason)) return;
  let w = windows.get(session);
  if (!w || now - w.since >= 60000 || w.device !== device) {
    if (windows.size >= 2000) windows.delete(windows.keys().next().value!);
    w = { device, since: now, key:crypto.randomUUID(),total:0,flushed:0,counts: {} };
    windows.set(session, w);
  }
  w.total++;
  w.counts[reason] = (w.counts[reason] ?? 0) + 1;
}
/** Best effort per isolate. Only an applied heartbeat can insert a snapshot. */
export async function heartbeatWithRejections<T=unknown>(
  e: BridgeEngine,
  session: string,
  nonce: string,
  now: number, statements:D1PreparedStatement[],
) {
  const w = windows.get(session);
  if(w&&now-w.since>=60000)windows.delete(session);
  if(!w||now-w.since>=60000||w.flushed===w.total)return e.batch<T>(statements);
  const total=w.total;
  const data = {
    record_kind: "capture_rejections",
    received_utc_ms: now,
    scope_device_ids: [w.device],
    session_id: session,
    window_ms: now - w.since,total,
    counts: w.counts,
  };
  const row=e.stmt(
    `INSERT INTO sb_timing_journal(record_key,received_utc_ms,data_json)
    SELECT ?,?,? FROM sb_devices d JOIN sb_sessions s ON s.id=d.current_session AND s.device_id=d.id AND s.owner_id=d.owner_id
    WHERE d.id=? AND s.id=? AND d.revoked=0 AND s.state='active' AND d.heartbeat_write_token=?
    AND NOT EXISTS(SELECT 1 FROM sb_erasure_jobs x WHERE x.fenced=1 AND
      (x.scope='site' OR (x.device_id=d.id AND (x.scope='device' OR x.session_id=s.id))))
    ON CONFLICT(record_key) DO UPDATE SET data_json=excluded.data_json
      WHERE json_extract(excluded.data_json,'$.total')>json_extract(sb_timing_journal.data_json,'$.total')`,
    "minimal:rejections:" + w.key,
    now,
    JSON.stringify(data),
    w.device,
    session,
    nonce,
  );
  const result=await e.batch<T>([...statements,row]);
  if(result.at(-1)?.meta.changes===1)w.flushed=Math.max(w.flushed,total);
  return result.slice(0,-1);
}
