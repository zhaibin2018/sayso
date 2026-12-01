import {DataErasure, validateErasureRequest} from './data-erasure.ts';
import {BridgeError, type BridgeEngine, type Device} from './bridge-engine.ts';
export const erasureJobUUID = "lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))";

/** The insert trigger fences input, capture and subsequent writes in this transaction. */
export async function requestSharingErasure(service: BridgeEngine, device: Device, session: string,
  reason: string, suppliedBroadcast?: string | null) {
  const broadcast = suppliedBroadcast ?? null;
  const candidate = crypto.randomUUID();
  validateErasureRequest({id:candidate, scope:'sharing', owner:device.owner_id, device:device.id, session});
  const now = service.now(), scope = [device.owner_id, device.id, session];
  const root = `SELECT s.broadcast_id FROM sb_sessions s JOIN sb_devices d ON d.id=s.device_id
    AND d.owner_id=s.owner_id WHERE s.owner_id=? AND s.device_id=? AND s.id=?
    AND (? IS NULL OR s.broadcast_id=?)`;
  const targets = `owner_id=? AND device_id=? AND EXISTS (${root}) AND
    (id=? OR (state='active' AND mode='broadcast' AND broadcast_id=(${root})))`;
  const binding = [...scope, broadcast, broadcast];
  const targetScope = [device.owner_id, device.id, ...binding, session, ...binding];
  const writes = await service.db.batch<{id:string|null; broadcast_id:string|null; state:string|null; blocked:number; job:string|null; fenced:number; job_state:string; live:number}>([
    service.stmt(`UPDATE sb_hardware SET usb_connected=0 WHERE device_id=? AND EXISTS
      (SELECT 1 FROM sb_devices WHERE id=? AND current_session IN (SELECT id FROM sb_sessions WHERE ${targets}))`,
      device.id,device.id,...targetScope),
    service.stmt(`UPDATE sb_sessions SET stop_reason=? WHERE ${targets} AND blocked=0
      AND (state='active' OR stop_reason='offline_timeout')`,reason,...targetScope),
    service.stmt(`INSERT INTO sb_erasure_jobs(id,scope,owner_id,device_id,session_id,state,requested_at,updated_at)
      SELECT CASE WHEN id=? THEN ? ELSE ${erasureJobUUID} END,'sharing',owner_id,device_id,id,'requested',?,?
      FROM sb_sessions WHERE ${targets} AND NOT EXISTS(SELECT 1 FROM sb_erasure_jobs j WHERE j.scope='sharing'
        AND j.owner_id=sb_sessions.owner_id AND j.device_id=sb_sessions.device_id AND j.session_id=sb_sessions.id)`,
      session,candidate,now,now,...targetScope),
    service.stmt(`SELECT s.id,s.broadcast_id,s.state,s.blocked,j.id AS job,j.fenced,j.state AS job_state,
      EXISTS(SELECT 1 FROM sb_sessions a WHERE a.owner_id=d.owner_id AND a.device_id=d.id AND
        a.broadcast_id=s.broadcast_id AND a.state='active') AS live
      FROM sb_devices d LEFT JOIN sb_sessions s ON s.owner_id=d.owner_id AND s.device_id=d.id AND s.id=?
      LEFT JOIN sb_erasure_jobs j ON j.owner_id=d.owner_id AND j.device_id=d.id AND j.session_id=? AND j.scope='sharing'
      WHERE d.owner_id=? AND d.id=?`, session, session, device.owner_id, device.id),
  ]);
  const row = writes[3].results[0];
  if (!row) {
    if (suppliedBroadcast !== undefined) throw new BridgeError("UNAUTHENTICATED",401);
    return {cloud_image_cleared:false};
  }
  if (row.id && broadcast !== null && row.broadcast_id !== broadcast) throw new BridgeError("STALE_SESSION",409);
  if ((row.id && (!row.job || row.state !== "stopped" || row.blocked !== 1 || row.live)) ||
      (row.job && row.fenced !== 1)) throw new BridgeError("STOP_FENCE_UNCONFIRMED",503);
  if (suppliedBroadcast === undefined && row.job) return advanceExistingStop(service, device, session, row.job);
  return { ...(row.job ? {erasure_job_id:row.job, erasure_state:row.job_state} : {}),
    cloud_image_cleared:row.job_state==='complete' };
}

// Maintenance, takeover and owner-initiated cleanup explicitly advance their existing work.
async function advanceExistingStop(service: BridgeEngine, device: Device, session: string, id: string) {
  const jobs=new DataErasure(service.db,service.bucket,service.now);
  // Single latest-frame/OCR rows can be removed immediately. The persistent job
  // covers all remaining pages and any failure, without making stop depend on R2.
  const keys=await service.stmt("SELECT image_key FROM sb_frames WHERE owner_id=? AND device_id=? AND session_id=? LIMIT 1",device.owner_id,device.id,session).all<{image_key:string}>();
  await service.db.batch(['sb_frames','sb_screen_texts','sb_refreshes'].map(t=>service.stmt(`DELETE FROM ${t} WHERE owner_id=? AND device_id=? AND session_id=?`,device.owner_id,device.id,session)));
  try{
    if(keys.results.length)await service.bucket.delete(keys.results.map(r=>r.image_key));
    const prefix=`screens/${device.owner_id}/${device.id}/${session}/`,page=await service.bucket.list({prefix,limit:100});
    if(page.objects.some(o=>!o.key.startsWith(prefix)))throw Error('ERASURE_PREFIX_MISMATCH');
    if(page.objects.length)await service.bucket.delete(page.objects.map(o=>o.key));
  }catch{/* Durable scope job retries; no content/error detail is recorded here. */}
  const job=await jobs.advance(id);
  return {erasure_job_id:id,erasure_state:job.state,cloud_image_cleared:job.state==='complete'};
}
