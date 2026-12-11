import {visualPointEvidence,type BridgeEngine,type ScreenResult,type User} from "./bridge-engine.ts";
import {commitVisualCandidates,stageReadOnlyMarker,type PublicationScope} from "./read-only-publication.ts";
import {sqlAssertion,takeReleaseLedger} from "./hot-path-context.ts";
import {staticReleaseQuery} from "./static-screen-freshness.ts";
import {staticInputQuery} from "./static-input-freshness.ts";
import {databaseNowSQL as clock} from "./screen-snapshot-query.ts";
import {visualReadPointCapability,type VisualReadPointProof} from "./compound-query-view-proof.ts";

export const screenReleaseScope=Symbol("screen_release_authority");
export type ScreenReleaseScope=PublicationScope & {device:string;session:string;broadcast:string;worker:string;lease:number;control:number;clock:string|null;orientation:number;viewOnly?:boolean;captureGeneration?:string|null};

/** The JPEG and signatures have already been serialized. Validate the private
 * snapshot scope against CURRENT authority, then persist a static input ledger
 * in that same transaction. No public compact metadata can grant authority. */
export type ReleaseDecision=boolean|"view_only"|"static_head_changed"|"query_error";
export async function releaseScreen(e:BridgeEngine,user:User,value:ScreenResult,metadata:Record<string,unknown>,command:string|null,withinDeadline=()=>true,ordinary=true,viewOnly=false,trackReadOnly=false):Promise<ReleaseDecision>{
  const ledger=takeReleaseLedger(),scope=value[screenReleaseScope];
  if(!scope)return false;
  if(command===null&&ordinary){
    const source=value[visualPointEvidence]?.source;
    const staticGate=metadata.static_screen?staticReleaseQuery(user.id,metadata,null):undefined;
    const issued=e.now();
    const staticPoint=staticGate&&source&&ledger.length?staticInputQuery(user,
      {...source,origin:"visual_read",command:"visual_read",issued,expires:issued+1} as VisualReadPointProof):undefined;
    // Return the independently observed read/point predicates in the same snapshot.
    // A failed point assertion rolls the whole staged ledger back; the fallback
    // can only return pixels after a new read-only authorization snapshot.
    const query=`SELECT s.capture_generation IS ? AS generation_ok,s.control_epoch=? AS epoch_ok,
      (d.revoked=0 AND d.token_expires>${clock} AND d.worker_expires>${clock} AND d.worker_id=?
       AND d.lease_epoch=? AND s.broadcast_id=? AND s.event_clock IS ? AND s.state='active'
       AND s.mode='broadcast' AND s.capture_state='active' AND (s.capture_hidden=0 OR (s.capture_hidden IS NULL AND s.capture_generation IS NULL)) AND f.lease_epoch=d.lease_epoch
       AND json_extract(f.metadata,'$.orientation_epoch')=?) AS readable,
      ${staticGate?`EXISTS(${staticGate.sql})`:"1"} AS static_ok,
      f.frame_id IS NOT ? AS head_changed,
      ${source?`EXISTS(SELECT 1 FROM sb_hardware h WHERE h.device_id=d.id AND h.owner_id=d.owner_id AND h.usb_connected=1
        AND h.hardware_id=? AND h.board_boot_id=? AND s.mouse_enabled=1 AND s.input_end>${clock}
        AND json_type(h.metadata,'$.capabilities."${visualReadPointCapability}"')='true')`:"1"} AS point_ok,
      ${staticPoint?`EXISTS(${staticPoint.sql})`:"1"} AS static_point_ok
      FROM sb_devices d JOIN sb_sessions s ON s.id=d.current_session AND s.owner_id=d.owner_id AND s.device_id=d.id
      LEFT JOIN sb_frames f ON f.device_id=d.id AND f.owner_id=d.owner_id AND f.session_id=s.id
      WHERE d.id=? AND d.owner_id=? AND s.id=?`;
    const args=[scope.captureGeneration??null,scope.control,scope.worker,scope.lease,scope.broadcast,scope.clock,
      scope.orientation,...staticGate?.values??[],metadata.frame_id,...(source?[source.hardware,source.boot]:[]),
      ...staticPoint?.values??[],scope.device,user.id,scope.session];
    const check=e.db.prepare(query).bind(...args);
    let row:Record<string,unknown>|undefined|null;
    if(ledger.length&&!scope.viewOnly){
      const valid=`EXISTS(SELECT 1 FROM (${query}) WHERE readable AND generation_ok AND epoch_ok AND static_ok AND point_ok AND static_point_ok)`;
      try{
        await commitVisualCandidates(e,scope,[sqlAssertion(e.db,valid,args,"STATIC_RELEASE_CHANGED"),...ledger]);
        return true;
      }catch(error){
        if(!String(error).includes("SAYSO_STATIC_RELEASE_CHANGED"))return "query_error";
        if(!withinDeadline())return false;
      }
    }
    try{
      const statements=[check];
      if(trackReadOnly && metadata.usable_for_input===false && value.image)
        statements.push(stageReadOnlyMarker(e,user,scope,query,args,viewOnly));
      row=(await e.db.batch<Record<string,unknown>>(statements))[0]?.results[0];
    }catch{return "query_error";}
    if(value.trace&&row){
      value.trace.epoch_changed=scope.viewOnly===true||row.epoch_ok!==1;
      value.trace.generation_changed=row.generation_ok!==1;
    }
    if(!row||row.readable!==1||row.generation_ok!==1)return false;
    if(row.static_ok!==1)return row.head_changed===1?"static_head_changed":false;
    if(ledger.length&&row.epoch_ok===1&&row.point_ok===1&&row.static_point_ok===1&&!scope.viewOnly)return false;
    return !scope.viewOnly&&row.epoch_ok===1&&row.point_ok===1&&row.static_point_ok===1?true:"view_only";
  }
  const authority=`EXISTS(SELECT 1 FROM sb_devices d JOIN sb_sessions s ON s.id=d.current_session AND s.device_id=d.id AND s.owner_id=d.owner_id
    JOIN sb_frames f ON f.device_id=d.id AND f.owner_id=d.owner_id AND f.session_id=s.id AND f.lease_epoch=d.lease_epoch
    WHERE d.id=? AND d.owner_id=? AND d.revoked=0 AND d.token_expires>${clock} AND d.worker_expires>${clock}
      AND s.id=? AND s.broadcast_id=? AND d.worker_id=? AND d.lease_epoch=? AND s.control_epoch=? AND s.event_clock IS ?
      AND s.state='active' AND s.mode='broadcast' AND s.capture_state='active' AND s.capture_generation IS ?
      AND json_extract(f.metadata,'$.orientation_epoch')=?)`;
  const statements=[sqlAssertion(e.db,authority,[scope.device,user.id,scope.session,scope.broadcast,scope.worker,scope.lease,scope.control,scope.clock,scope.captureGeneration??null,scope.orientation],"STATIC_RELEASE_CHANGED")];
  if(command!==null){
    const action=`EXISTS(SELECT 1 FROM sb_mouse_commands a JOIN sb_devices d ON d.id=a.device_id AND d.owner_id=a.owner_id
      JOIN sb_sessions s ON s.id=d.current_session AND s.device_id=d.id AND s.owner_id=d.owner_id
      JOIN sb_hardware h ON h.device_id=d.id AND h.owner_id=d.owner_id
      WHERE a.id=? AND a.owner_id=? AND a.device_id=? AND a.session_id=s.id AND a.worker_id=d.worker_id
        AND a.lease_epoch=d.lease_epoch AND a.control_epoch=s.control_epoch AND a.state='board_acked'
        AND a.result_digest IS NOT NULL AND a.phone_ack_mono_ms IS ? AND a.phone_ack_mono_ms>=0 AND a.input_attempted IS NOT 0
        AND s.mouse_enabled=1 AND s.input_end>${clock} AND h.usb_connected=1
        AND a.hardware_id=h.hardware_id AND a.board_boot_id=h.board_boot_id)`;
    statements.push(sqlAssertion(e.db,action,[command,user.id,scope.device,(value.after_command as Record<string,unknown>|undefined)?.phone_ack_mono_ms??null],"STATIC_RELEASE_CHANGED"));
  }
  if(metadata.static_screen){
    const q=staticReleaseQuery(user.id,metadata,command);
    statements.push(sqlAssertion(e.db,`EXISTS(${q.sql})`,q.values,"STATIC_RELEASE_CHANGED"));
    const source=value[visualPointEvidence]?.source;
    if(source&&ledger.length){
      const issued=e.now(),q=staticInputQuery(user,{...source,origin:"visual_read",command:"visual_read",issued,expires:issued+1} as VisualReadPointProof);
      statements.push(sqlAssertion(e.db,`EXISTS(${q.sql})`,q.values,"STATIC_RELEASE_CHANGED"));
    }
  }
  try{if(ledger.length)await commitVisualCandidates(e,scope,[...statements,...ledger]);else await e.db.batch(statements);return true;}catch(error){return String(error).includes("SAYSO_STATIC_RELEASE_CHANGED")?false:"query_error";}
}

export function releaseActionScreen(e:BridgeEngine,user:User,after:Record<string,unknown>,metadata:Record<string,unknown>,command:string|null){
  const privateAfter=after as Record<PropertyKey,unknown>;
  return releaseScreen(e,user,{state:String(after.state),after_command:after.after_command,
    [screenReleaseScope]:privateAfter[screenReleaseScope] as ScreenReleaseScope|undefined,
    [visualPointEvidence]:privateAfter[visualPointEvidence] as import("./bridge-engine.ts").VisualPointSourceEvidence|undefined},metadata,command,undefined,false);
}
