import {expireOfflineSharing} from './stale-sharing.ts';
import {placementJSON} from "./d1-placement.ts";
import {migrateReplayKeyPage} from "./replay-key-retention.ts";
import {DataErasure} from './data-erasure.ts';
import {DAY} from './retention-policy.ts';
import {retentionGC} from './retention-gc.ts';
import {retentionInventory} from './maintenance-health.ts';

import {maintenancePages, MAINTENANCE_BACKLOG_LIMIT} from "./maintenance-pages.ts";
export {MAINTENANCE_BACKLOG_LIMIT};
export const MAINTENANCE_INTERVAL_MS=60_000;
export const MAINTENANCE_CATCHUP_INTERVAL_MS=5_000;
const leaseMS=120_000;
const requestNext=new WeakMap<D1Database,number>();
type State={due_at:number;lock_token:string|null;lock_until:number;prefix:string;cursor:string|null;last_success_at:number|null;last_attempt_at:number|null;failures:number;backlog:number;overloaded:number;telemetry_backlog:number;telemetry_overloaded:number};
export async function maintenanceStatus(db:D1Database){
  const state=await db.prepare('SELECT due_at,lock_until,last_success_at,last_attempt_at,failures,backlog,overloaded,telemetry_backlog,telemetry_overloaded FROM sb_maintenance_state WHERE id=1').first();
  const runs=await db.prepare('SELECT source,started_at,finished_at,state,d1_changes,deleted_objects,backlog,backlog_capped,error FROM sb_maintenance_runs ORDER BY started_at DESC,id DESC LIMIT 5').all();
  return {state,runs:runs.results};
}
/** Both owner MCP and authenticated ordinary traffic use this same due-only CAS.
 * Content pages are 100 rows. Telemetry recovery has a separate bounded budget;
 * R2 is one page of 100; one erasure page.
 * A failed/abandoned run cannot update success watermarks or another lease's cursor. */
export async function runMaintenance(db:D1Database,bucket:R2Bucket,source:'owner'|'request'|'legacy',clock=Date.now){
  const now=clock(),token=crypto.randomUUID();
  // A local optimization avoids D1 on every frame. Durable CAS remains authority
  // across isolates and for every owner reminder; this is never a timer.
  if(source==='request'){
    if((requestNext.get(db)??0)>now)return {attempted:false};
    requestNext.set(db,now+MAINTENANCE_INTERVAL_MS);
  }
  const stmt=(sql:string,...args:unknown[])=>db.prepare(sql).bind(...args);
  const location=placementJSON(db);
  const state=await stmt(`UPDATE sb_maintenance_state SET lock_token=?,lock_until=?,last_attempt_at=?,
    d1_placement_json=CASE WHEN ? IS NOT NULL AND COALESCE(json_extract(d1_placement_json,'$.recorded_at_ms'),-1)<=json_extract(?,'$.recorded_at_ms')
      THEN ? ELSE d1_placement_json END
    WHERE id=1 AND due_at<=? AND (lock_token IS NULL OR lock_until<=?) RETURNING *`,token,now+leaseMS,now,location,location,location,now,now).first<State>();
  if(!state)return {attempted:false};
  const pages=maintenancePages(db,now,token,clock);
  const guard="EXISTS(SELECT 1 FROM sb_maintenance_state WHERE id=1 AND lock_token=? AND lock_until>?)";
  let changes=0,deleted=0,backlog=state.backlog,telemetryBacklog=state.telemetry_backlog,prefix=state.prefix,cursor=state.cursor;
  const owns=async()=>!!await stmt('SELECT 1 FROM sb_maintenance_state WHERE id=1 AND lock_token=? AND lock_until>?',token,clock()).first();
  try{
    // Capture content-free evidence before the first recovery deletion. The
    // overload fence, retention predicates, lease and R2 protections stay intact.
    if(state.overloaded||state.telemetry_overloaded)console.info(JSON.stringify({event:'maintenance_backlog_inventory',...await retentionInventory(db,now)}));
    await db.batch([
      stmt("UPDATE sb_maintenance_runs SET state='failed',finished_at=?,error='LEASE_EXPIRED' WHERE state='running'",now),
      stmt("INSERT INTO sb_maintenance_runs(id,source,started_at,state) VALUES(?,?,?,'running')",token,source,now),
      stmt('DELETE FROM sb_maintenance_runs WHERE started_at<? OR id IN (SELECT id FROM sb_maintenance_runs ORDER BY started_at DESC,id DESC LIMIT -1 OFFSET 200)',now-7*DAY),
    ]);
    await expireOfflineSharing(db,now);
    changes+=(await pages.cleanContent()).reduce((a,b)=>a+b,0);
    changes+=await pages.cleanDiagnostics(state.telemetry_backlog>0,
      Math.min(clock()+20_000,state.lock_until-30_000));
    changes+=await migrateReplayKeyPage(db,{token,now:clock()});
    if(!await owns())throw Error('LEASE_EXPIRED');
    const gc=await retentionGC(db,bucket,prefix,cursor,now);deleted=gc.deleted;
    cursor=gc.cursor;
    if(!gc.truncated){prefix=prefix==='screens/'?'browse/':'screens/';cursor=null;}
    await stmt(`UPDATE sb_maintenance_state SET prefix=?,cursor=? WHERE id=1 AND lock_token=? AND lock_until>?`,prefix,cursor,token,clock()).run();
    // Only continue already-authorized jobs. A reminder never creates a scope.
    const job=await stmt("SELECT id FROM sb_erasure_jobs WHERE state<>'complete' AND (lock_token IS NULL OR lock_until<=?) ORDER BY updated_at,id LIMIT 1",clock()).first<{id:string}>();
    if(!await owns())throw Error('LEASE_EXPIRED');
    if(job){const next=await new DataErasure(db,bucket,clock).advance(job.id);if(next.state==='failed')throw Error('ERASURE_PAGE_FAILED');}
    const measured=await pages.measure(gc.remaining);
    ({backlog,telemetryBacklog}=measured);
    const capped=backlog>MAINTENANCE_BACKLOG_LIMIT;
    const outcome=capped?'failed':backlog||telemetryBacklog||state.prefix!=='browse/'||gc.truncated?'partial':'success';
    const nextDue=clock()+(measured.dueRowsRemain?MAINTENANCE_CATCHUP_INTERVAL_MS:MAINTENANCE_INTERVAL_MS);
    if(!await owns())throw Error('LEASE_EXPIRED');
    await db.batch([
      stmt(`UPDATE sb_maintenance_runs SET state=?,finished_at=?,d1_changes=?,deleted_objects=?,backlog=?,backlog_capped=?,error=? WHERE id=? AND ${guard}`,outcome,clock(),changes,deleted,backlog,capped?1:0,capped?'BACKLOG_LIMIT':null,token,token,clock()),
      stmt(`UPDATE sb_maintenance_state SET due_at=?,last_success_at=CASE WHEN ?='success' THEN ? ELSE last_success_at END,failures=CASE WHEN ?='failed' THEN failures+1 ELSE 0 END,backlog=?,overloaded=?,telemetry_backlog=?,telemetry_overloaded=?,split_measured_at=last_attempt_at,lock_token=NULL,lock_until=0 WHERE id=1 AND lock_token=? AND lock_until>?`,nextDue,outcome,clock(),outcome,backlog,capped?1:0,telemetryBacklog,Number(telemetryBacklog>MAINTENANCE_BACKLOG_LIMIT),token,clock()),
    ]);
    requestNext.set(db,nextDue);
  }catch{
    // A partial scan can trip a fence but cannot clear a previously closed one.
    try {
      const measured=await pages.measure(0);
      backlog=Math.max(state.overloaded?state.backlog:0,measured.backlog);
      telemetryBacklog=Math.max(state.telemetry_overloaded?state.telemetry_backlog:0,measured.telemetryBacklog);
    } catch { /* Preserve both prior measurements if D1 is unavailable. */ }
    const capped=!!state.overloaded||backlog>MAINTENANCE_BACKLOG_LIMIT;
    await db.batch([
      stmt(`UPDATE sb_maintenance_runs SET state='failed',finished_at=?,d1_changes=?,deleted_objects=?,backlog=?,backlog_capped=?,error='MAINTENANCE_PAGE_FAILED' WHERE id=? AND ${guard}`,clock(),changes,deleted,backlog,capped?1:0,token,token,clock()),
      stmt('UPDATE sb_maintenance_state SET failures=failures+1,due_at=?,backlog=?,overloaded=?,telemetry_backlog=?,telemetry_overloaded=?,split_measured_at=last_attempt_at,lock_token=NULL,lock_until=0 WHERE id=1 AND lock_token=? AND lock_until>?',clock()+MAINTENANCE_INTERVAL_MS,backlog,capped?1:0,telemetryBacklog,Number(!!state.telemetry_overloaded||telemetryBacklog>MAINTENANCE_BACKLOG_LIMIT),token,clock()),
    ]);
  }
  return {attempted:true,...await maintenanceStatus(db)};
}
