import {integer,iso,uid,uuid,type BridgeEngine,type Device,type Refresh} from "./bridge-engine.ts";
import {databaseNowSQL as clock} from "./screen-snapshot-query.ts";

export async function queueReadRefresh(e:BridgeEngine,owner:string,scope:{device:string;session:string;lease:number;generation?:string|null},remaining:number,startUTC=e.now()) {
  if(!scope.generation)return;
  const now=e.now();
  const [,registered]=await e.batch<{id:string}>([
    e.stmt(`DELETE FROM sb_refreshes WHERE device_id=? AND owner_id=? AND capture_generation=? AND state='read_wait'
      AND (expires_at<=${clock} OR NOT EXISTS (SELECT 1 FROM sb_devices d WHERE d.id=sb_refreshes.device_id
        AND d.current_session=sb_refreshes.session_id AND d.worker_id=sb_refreshes.worker_id AND d.lease_epoch=sb_refreshes.lease_epoch))`,
      scope.device,owner,scope.generation),
    e.stmt(`INSERT INTO sb_refreshes(id,owner_id,device_id,session_id,broadcast_id,worker_id,lease_epoch,
    capture_generation,state,created_at,expires_at,min_seq,min_capture_mono)
    SELECT ?,d.owner_id,d.id,s.id,s.broadcast_id,d.worker_id,d.lease_epoch,s.capture_generation,'read_wait',?,?,
      coalesce(f.frame_seq,0),coalesce(json_extract(f.metadata,'$.capture_mono_ms'),0)
    FROM sb_devices d JOIN sb_sessions s ON s.id=d.current_session AND s.device_id=d.id AND s.owner_id=d.owner_id
    LEFT JOIN sb_frames f ON f.device_id=d.id AND f.session_id=s.id AND f.lease_epoch=d.lease_epoch
    WHERE d.id=? AND d.owner_id=? AND d.revoked=0 AND d.lease_epoch=? AND d.worker_expires>${clock}
      AND s.id=? AND s.mode='broadcast' AND s.state='active' AND s.capture_state='active'
      AND s.capture_hidden=0 AND s.capture_generation=?
    ON CONFLICT(device_id,capture_generation) WHERE state='read_wait' DO UPDATE SET
      reader_count=sb_refreshes.reader_count+1,expires_at=max(sb_refreshes.expires_at,excluded.expires_at)
    RETURNING id`,
      uid(),now,now+remaining,scope.device,owner,scope.lease,scope.session,scope.generation)
  ]);
  const id=registered.results[0]?.id;
  if(!id)return;
  let released=false;
  return {
    id,
    report: {queued_ms:Math.max(0,now-startUTC),claimed_ms:null as number|null,via:null as "heartbeat"|"upload"|null},
    async remove(){
      if(released)return;
      released=true;
      try {
        await e.batch([
          e.stmt("DELETE FROM sb_refreshes WHERE id=? AND reader_count=1",id),
          e.stmt("UPDATE sb_refreshes SET reader_count=reader_count-1 WHERE id=? AND reader_count>1",id)
        ]);
      } catch(error){released=false;throw error;}
    }
  };
}

// Claim telemetry comes from the same snapshot as the candidate. Cleanup is
// per reader; the last reader removes the request, including after claim.
export function readRefreshWaiter(e:BridgeEngine,owner:string,startUTC:number,remainingMS:()=>number) {
  let generation:string|null=null,marker:Awaited<ReturnType<typeof queueReadRefresh>>;
  let error=false;
  const finish=()=>{
    const previous=marker;
    marker=undefined;
    if(previous){
      try{e.scheduleBackground(0,previous.remove);}
      catch{ /* The expiry fence and retention sweep also cover scheduling failure. */ }
    }
    return previous?.report??(error?{error:true}:null);
  };
  const observe=async(reason:unknown,scope:Parameters<typeof queueReadRefresh>[2]|undefined)=>{
    if(!scope?.generation||generation===scope.generation||
       !["NO_FRESH_FRAME","WAITING_FOR_NEW_SCREEN","WAITING_POST_COMMAND_FRAME"].includes(String(reason)))return;
    finish();
    const remaining=Math.min(10000,Math.floor(remainingMS()));
    if(remaining<=0)return;
    generation=scope.generation;
    try{marker=await queueReadRefresh(e,owner,scope,remaining,startUTC);}
    catch{error=true;}
  };
  const sample=(row?:{claimed_at?:number|null;claim_via?:"heartbeat"|"upload"|null})=>{
    if(marker&&row?.claimed_at!=null&&row.claim_via){
      marker.report.claimed_ms=Math.max(0,row.claimed_at-startUTC);
      marker.report.via=row.claim_via;
    }
  };
  return {observe,finish,sample,get id(){return marker?.id;}};
}

// Claim and timestamp issuance in the same heartbeat transaction. A lost
// response can rediscover an outstanding claim without advancing its anchor.
export function readRefreshClaim(b:Record<string,unknown>,device:string,owner:string,nonce:string) {
  if(b.read_refresh_supported!==true||b.capture_state!=="active"||b.capture_visibility!=="waiting")return null;
  return refreshClaim("heartbeat","d.id=? AND d.owner_id=? AND d.heartbeat_write_token=?",
    [device,owner,nonce],b.bridge_session_id,b.broadcast_id,b.capture_visibility_generation);
}
export function supportsUploadRefresh(request:Request){
  return request.headers.get("X-SaySo-Read-Refresh")==="upload.v1";
}
/** Immediately follows the successful frame write (or observation marker). */
export function uploadRefreshClaim(meta:Record<string,unknown>,tokenHash:string,observationNonce?:string){
  // The observation replay marker is an INSTEAD OF view. SQLite reports zero
  // changes for it; bind the observation write itself using a private nonce.
  const wrote=observationNonce?"1":"changes()=1";
  const match=observationNonce?" AND json_extract(f.metadata,'$._refresh_write')=?":"";
  return refreshClaim("upload",`${wrote} AND d.token_hash=? AND d.token_expires>${clock}
    AND d.worker_id=? AND d.lease_epoch=? AND EXISTS(SELECT 1 FROM sb_frames f WHERE
    f.device_id=d.id AND f.owner_id=d.owner_id AND f.session_id=s.id AND f.frame_id=?${match})`,
    [tokenHash,meta.worker_id,meta.lease_epoch,meta.frame_id,...(observationNonce?[observationNonce]:[])],meta.bridge_session_id,meta.broadcast_id,meta.capture_visibility_generation??null);
}
function refreshClaim(via:"upload"|"heartbeat",gate:string,authority:unknown[],session:unknown,broadcast:unknown,generation:unknown){
  return {sql:`UPDATE sb_refreshes SET state='claimed',claim_via=CASE WHEN state='read_wait' THEN ? ELSE claim_via END,
    created_at=CASE WHEN state='read_wait' THEN ${clock} ELSE created_at END
    WHERE id=(SELECT r.id FROM sb_refreshes r JOIN sb_sessions s ON s.id=r.session_id AND s.owner_id=r.owner_id
      JOIN sb_devices d ON d.id=r.device_id AND d.owner_id=r.owner_id AND d.current_session=s.id
      WHERE ${gate} AND d.revoked=0 AND d.worker_expires>${clock}
      AND s.id=? AND s.device_id=d.id AND s.broadcast_id=? AND s.mode='broadcast' AND s.state='active' AND s.capture_state='active'
      AND s.capture_hidden=0 AND r.capture_generation=s.capture_generation AND r.capture_generation=?
      AND r.worker_id=d.worker_id AND r.lease_epoch=d.lease_epoch AND r.expires_at>${clock}
      AND r.state IN ('read_wait','claimed') ORDER BY (r.state='claimed') DESC,r.created_at,r.id LIMIT 1)
    RETURNING id,capture_generation,expires_at`,
    values:[via,...authority,session,broadcast,generation]};
}
export function visibilityAck(body:Record<string,unknown>,row:{capture_generation?:unknown;capture_hidden?:unknown;heartbeat_seq?:unknown}|null|undefined){
  if(!row||row.heartbeat_seq!==body.heartbeat_seq||!Number.isSafeInteger(row.heartbeat_seq)||
    typeof row.capture_generation!=="string"||row.capture_generation!==body.capture_visibility_generation)return {};
  const visibility=row.capture_hidden===0?"waiting":row.capture_hidden===1?"hidden":row.capture_hidden===2?"protected":null;
  return visibility&&visibility===body.capture_visibility?{capture_visibility_ack:{generation:row.capture_generation,visibility,heartbeat_seq:row.heartbeat_seq}}:{};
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
