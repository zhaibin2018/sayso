import { BridgeError, type BridgeEngine, type User } from "./bridge-engine.ts";
import { DataErasure } from "./data-erasure.ts";

/** Public disconnect starts bounded work; continuation uses separate admin auth. */
export async function requestDeviceErasure(
  service: BridgeEngine,
  user: User,
  device: string,
  requireInactive = false,
) {
  const target = service.stmt(
    "SELECT current_session,revoked FROM sb_devices WHERE owner_id=? AND id=?",
    user.id,
    device,
  );
  type Target = { current_session: string | null; revoked: number };
  let session: string | null | undefined;
  const jobs = new DataErasure(service.db, service.bucket, service.now);
  let id: string = crypto.randomUUID();
  if (requireInactive) {
    const now = service.now();
    // The INSERT and its revocation trigger share a write transaction. A share
    // started after the page was rendered must still win this check.
    const insert = service.stmt(
      `INSERT INTO sb_erasure_jobs(id,scope,owner_id,device_id,state,requested_at,updated_at)
       SELECT ?,'device',d.owner_id,d.id,'requested',?,? FROM sb_devices d
       WHERE d.id=? AND d.owner_id=? AND d.revoked=0 AND NOT EXISTS (
         SELECT 1 FROM sb_sessions s WHERE s.id=d.current_session AND s.device_id=d.id AND s.owner_id=d.owner_id
         AND s.mode='broadcast' AND s.state='active' AND s.capture_state='active' AND d.worker_expires>?)`,
      id,
      now,
      now,
      device,
      user.id,
      now,
    );
    const [before, inserted] = await service.batch<Target>([target, insert]);
    const owned = before.results[0];
    if (!owned || owned.revoked) throw new BridgeError("NOT_FOUND", 404);
    if (!inserted.meta.changes) throw new BridgeError("SHARING_ACTIVE", 409);
    session = owned.current_session;
  } else {
    const existing = await service
      .stmt(
        "SELECT id FROM sb_erasure_jobs WHERE scope='device' AND owner_id=? AND device_id=? ORDER BY requested_at LIMIT 1",
        user.id,
        device,
      )
      .first<{ id: string }>();
    const owned = await target.first<Target>();
    session = owned?.current_session;
    if (!existing && !owned) throw new BridgeError("NOT_FOUND", 404);
    id = existing?.id ?? id;
    await jobs.request({ id, scope: "device", owner: user.id, device });
  }
  const job = await jobs.advance(id);
  return {
    session,
    result: {
      revoked: true,
      device_id: device,
      erasure_job_id: id,
      erasure_state: job.state,
      cloud_image_cleared: job.state === "complete",
      retained_safety_fence: true,
    },
  };
}
