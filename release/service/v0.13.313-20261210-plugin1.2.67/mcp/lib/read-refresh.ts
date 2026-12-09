import {integer,iso,uid,uuid,type BridgeEngine,type Device,type Refresh} from "./bridge-engine.ts";
import {databaseNowSQL as clock} from "./screen-snapshot-query.ts";

export async function queueReadRefresh(e:BridgeEngine,owner:string,scope:{device:string;session:string;lease:number;generation?:string|null},remaining:number) {
  if(!scope.generation)return;
  const now=e.now(),id=uid();
  const inserted=await e.stmt(`INSERT INTO sb_refreshes(id,owner_id,device_id,session_id,broadcast_id,worker_id,lease_epoch,
    capture_generation,state,created_at,expires_at,min_seq,min_capture_mono)
    SELECT ?,d.owner_id,d.id,s.id,s.broadcast_id,d.worker_id,d.lease_epoch,s.capture_generation,'read_wait',?,?,
      coalesce(f.frame_seq,0),coalesce(json_extract(f.metadata,'$.capture_mono_ms'),0)
    FROM sb_devices d JOIN sb_sessions s ON s.id=d.current_session AND s.device_id=d.id AND s.owner_id=d.owner_id
    LEFT JOIN sb_frames f ON f.device_id=d.id AND f.session_id=s.id AND f.lease_epoch=d.lease_epoch
    WHERE d.id=? AND d.owner_id=? AND d.revoked=0 AND d.lease_epoch=? AND d.worker_expires>${clock}
      AND s.id=? AND s.mode='broadcast' AND s.state='active' AND s.capture_state='active'
      AND s.capture_hidden=0 AND s.capture_generation=?`,
    id,now,now+remaining,scope.device,owner,scope.lease,scope.session,scope.generation).run();
  if(inserted.meta.changes!==1)return;
  // Each reader owns its marker. Concurrent waiters may consume the same new
  // capture; ending one read must never cancel another reader's claim.
  return async()=>{await e.stmt("DELETE FROM sb_refreshes WHERE id=? AND owner_id=? AND session_id=? AND capture_generation=?",
    id,owner,scope.session,scope.generation).run();};
}

// Claim and timestamp issuance in the same heartbeat transaction. A lost
// response can rediscover an outstanding claim without advancing its anchor.
export function readRefreshClaim(b:Record<string,unknown>,device:string,owner:string,nonce:string) {
  if(b.read_refresh_supported!==true||b.capture_state!=="active"||b.capture_visibility!=="waiting")return null;
  return {sql:`UPDATE sb_refreshes SET state='claimed',created_at=CASE WHEN state='read_wait' THEN ${clock} ELSE created_at END
    WHERE id=(SELECT r.id FROM sb_refreshes r JOIN sb_sessions s ON s.id=r.session_id AND s.owner_id=r.owner_id
      JOIN sb_devices d ON d.id=r.device_id AND d.owner_id=r.owner_id AND d.current_session=s.id
      WHERE d.id=? AND d.owner_id=? AND d.revoked=0 AND d.heartbeat_write_token=? AND d.worker_expires>${clock}
      AND s.id=? AND s.broadcast_id=? AND s.mode='broadcast' AND s.state='active' AND s.capture_state='active'
      AND s.capture_hidden=0 AND r.capture_generation=s.capture_generation AND r.capture_generation=?
      AND r.worker_id=d.worker_id AND r.lease_epoch=d.lease_epoch AND r.expires_at>${clock}
      AND r.state IN ('read_wait','claimed') ORDER BY (r.state='claimed') DESC,r.created_at LIMIT 1)
    RETURNING id,capture_generation,expires_at`,
    values:[device,owner,nonce,b.bridge_session_id,b.broadcast_id,b.capture_visibility_generation]};
}
export function refreshDirective(row:unknown,now:number) {
  const r=row as {id:string;capture_generation:string;expires_at:number}|undefined;
  return r && r.expires_at>now ? {read_refresh:{refresh_request_id:r.id,capture_generation:r.capture_generation,
    remaining_ms:Math.min(10000,r.expires_at-now)}} : {};
}
export async function claimLegacyRefresh(e:BridgeEngine,device: Device, body: Record<string, unknown>, waitMS: number) {
    const session = await e.session(device, body), started = performance.now(), deadline = started + Math.min(waitMS, 5000);
    let polls = 0;
    const finish = (value: Record<string, unknown> | null) => {
      console.info(JSON.stringify({ event: "capture_refresh_poll", runtime: "0.7.7", polls, elapsed_ms: performance.now() - started, claimed: value != null }));
      return value;
    };
    do {
      if (polls > 0 && performance.now() >= deadline) return finish(null);
      const won = await e.stmt("UPDATE sb_refreshes SET state='claimed',worker_id=?,lease_epoch=? WHERE id=(SELECT r.id FROM sb_refreshes r JOIN sb_devices d ON d.id=r.device_id JOIN sb_sessions s ON s.id=r.session_id WHERE r.device_id=? AND r.session_id=? AND r.owner_id=? AND r.state='queued' AND r.expires_at>? AND d.current_session=r.session_id AND d.worker_id=? AND d.lease_epoch=? AND d.worker_expires>? AND d.revoked=0 AND s.state='active' AND s.capture_state='active' ORDER BY r.created_at DESC LIMIT 1) AND state='queued' RETURNING *", uuid(body.worker_id), integer(body.lease_epoch, 1), device.id, session.id, device.owner_id, e.now(), body.worker_id, body.lease_epoch, e.now()).first<Refresh>();
      polls++;
      if (won) return finish({ kind: "capture.refresh", refresh_request_id: won.id, bridge_session_id: won.session_id, broadcast_id: won.broadcast_id, issued_at: iso(won.created_at), expires_at: iso(won.expires_at), detail: "standard", max_age_ms: 3000, after_frame_id: null, after_command_id: null });
      const remaining = deadline - performance.now();
      if (remaining <= 0) return finish(null);
      // Keep the first retry quick, then back off empty legacy refresh polls.
      // The immediate read_screen path never waits on this queue.
      await new Promise(resolve=>setTimeout(resolve,Math.min(remaining, 125 * 2 ** Math.min(polls - 1, 2))));
    } while (true);
  }
