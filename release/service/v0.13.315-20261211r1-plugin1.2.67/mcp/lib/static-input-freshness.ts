import {requirePublishedLookup,waitForPublication,unpublishedReason,publicationWaitAllowed} from "./visual-read-publication.ts";
import {BridgeError,type BridgeEngine,type User} from "./bridge-engine.ts";
import type {VisualReadPointProof} from "./compound-query-view-proof.ts";
import {observeAdmission} from "./read-journal.ts";
import {staticScreenSQL,staticConditions} from "./static-screen-freshness.ts";

export const screenChangedSinceImage = "SCREEN_CHANGED_SINCE_IMAGE";
const clockSQL="CAST(ROUND((julianday('now')-2440587.5)*86400000) AS INTEGER)";
export function staticInputGeometry(proof:VisualReadPointProof,now:number) {
  const [w,h,nw,nh,orientation,epoch]=proof.geometry;
  return {frame_id:proof.frame,image_width:w,image_height:h,capture_width:nw,capture_height:nh,
    orientation,orientation_epoch:epoch,age_ms:now-proof.captureLower};
}

/** Aliases d/s/h are the currently authorized device/session/hardware. A
 * A successor needs continuous accepted pixels and a new quiet heartbeat for the head. */
export function staticInputSQL(clock:string,proof:string,excluding:string[]=[]) {
  const p=(key:string)=>`json_extract(${proof},'$.${key}')`;
  const m=(key:string)=>`json_extract(f.metadata,'$.${key}')`;
  const geometry=["width","height","native_width_px","native_height_px","orientation","orientation_epoch",
    "content_rect.x","content_rect.y","content_rect.width","content_rect.height","transform_version"];
  const exact=staticConditions(`f.frame_id=${p("frame")}`,`f.frame_seq=${p("frameSeq")}`,
    `f.capture_lower=${p("captureLower")}`,`${m("capture_mono_ms")}=${p("captureMono")}`,`${m("source_seq")}=${p("sourceSeq")}`);
  const fact=(key:string)=>`json_extract(a.acceptance_json,'$.${key}')`;
  // The physical tables have (device_id, created_at) indexes. Reading the
  // merged view by range would materialize unrelated devices' replay keys.
  const history=["sb_observations","sb_overflow_frame_proofs"].map(table=>
    `NOT EXISTS(SELECT 1 FROM ${table} history WHERE history.device_id=d.id
      AND history.created_at BETWEEN ${p("captureLower")}-2000 AND f.received_at+2000
      AND json_extract(history.acceptance_json,'$.frame_seq')>${p("frameSeq")}
      AND json_extract(history.acceptance_json,'$.frame_seq')<=f.frame_seq
      AND json_extract(history.acceptance_json,'$.metadata.bridge_session_id')=s.id
      AND json_extract(history.acceptance_json,'$.metadata.content_sha256') IS NOT f.sha256)`);
  const sourceFact=`EXISTS(SELECT 1 FROM sb_frame_proofs a WHERE a.id=d.id||':'||${p("frame")} AND ${staticConditions(
    "a.device_id=d.id",`a.frame_id=${p("frame")}`,`${fact("metadata.frame_id")}=a.frame_id`,`${fact("frame_seq")}=${p("frameSeq")}`,
    `${fact("metadata.content_sha256")}=${p("sha256")}`,`${fact("metadata.capture_mono_ms")}=${p("captureMono")}`,
    `${fact("owner_id")}=d.owner_id`,`${fact("control_epoch")}=s.control_epoch`,`${fact("metadata.bridge_session_id")}=s.id`,
    `${fact("metadata.broadcast_id")}=s.broadcast_id`,`${fact("metadata.worker_id")}=d.worker_id`,`${fact("metadata.lease_epoch")}=d.lease_epoch`,
    `${fact("metadata.capture_visibility_generation")} IS s.capture_generation`,`${fact("metadata.source_seq")}=${p("sourceSeq")}`)})`;
  // The upload transaction carries this lower bound across consecutive equal
  // hashes. A missing/cleared historical acceptance cannot hide A -> B -> A.
  const sameRun=staticConditions(`f.frame_seq>${p("frameSeq")}`,`${m("source_seq")}>${p("sourceSeq")}`,
    `${m("_same_pixels_since_seq")}<=${p("frameSeq")}`,sourceFact,...history);
  return `EXISTS(SELECT 1 FROM sb_frames f WHERE ${staticConditions("f.device_id=d.id","f.owner_id=d.owner_id",
    "f.session_id=s.id","f.lease_epoch=d.lease_epoch",`${p("staticScreen")}=1`,`${p("device")}=d.id`,`${p("session")}=s.id`,
    `${p("worker")}=d.worker_id`,`${p("broadcast")}=s.broadcast_id`,`${p("lease")}=d.lease_epoch`,`${p("control")}=s.control_epoch`,
    `${p("hardware")}=h.hardware_id`,`${p("boot")}=h.board_boot_id`,`${p("issued")}<=${clock}`,
    `f.sha256=${p("sha256")}`,`(${exact} OR ${sameRun})`,`${m("capture_visibility_generation")} IS s.capture_generation`,
    `(${p("captureGeneration")} IS NULL OR ${p("captureGeneration")}=s.capture_generation)`,
    `json_array(${geometry.map(m).join(",")})=${p("geometry")}`,staticScreenSQL(clock,false,excluding,p("captureMono")))})`;

}
export function staticCommandFenceSQL(command:string,clock=clockSQL) {
  const proof=`json_extract(${command}.precondition,'$.static_input')`;
  return `(json_type(${command}.precondition,'$.static_input') IS NULL OR ${staticInputSQL(clock,proof,
    [command+".id",`json_extract(${command}.precondition,'$.point.click_command_id')`])})`;
}
export function staticInputDispatchCTE(caller:string) {
  return `static_input_dispatch AS MATERIALIZED (SELECT c.id FROM sb_mouse_commands c
    JOIN sb_devices d ON d.id=c.device_id AND d.owner_id=c.owner_id
    JOIN sb_sessions s ON s.id=d.current_session AND s.device_id=d.id AND s.owner_id=d.owner_id
    JOIN sb_hardware h ON h.device_id=d.id AND h.owner_id=d.owner_id
    WHERE ${caller} AND c.state='queued' AND json_type(c.precondition,'$.static_input')='object'
    AND ${staticCommandFenceSQL("c")})`;
}

/** No-source text/wheel tools inherit the last delivered image reference.
 * Ordinary fresh-image protocols keep their existing behavior. */
export async function releasedInputSource(e:BridgeEngine,user:User,device:string,frame?:string,positioning=false):Promise<VisualReadPointProof> {
  if(!e.releasedFieldViewProofAvailable)throw new BridgeError("SIGNING_CONFIGURATION_INVALID");
  const row=await waitForPublication(e,()=>e.stmt(`WITH refs AS MATERIALIZED (
    SELECT delivery_seq AS seq,rowid AS ledger_row,owner_id,device_id,frame_id,proof,source_json,published,expires_at FROM sb_released_system_search_field_proofs
    WHERE owner_id=? AND device_id=? AND command_id='visual_read' ${frame?"AND (frame_id=? OR published=2)":""}),
    newest AS (SELECT * FROM refs ORDER BY seq DESC,ledger_row DESC LIMIT 1),
    delivered AS (SELECT frame_id,proof FROM refs WHERE published=1 AND seq>COALESCE((SELECT max(seq) FROM refs WHERE published=2),-1) ORDER BY seq DESC,ledger_row DESC LIMIT 1)
    SELECT d.frame_id,d.proof,(d.frame_id IS NULL AND EXISTS(SELECT 1 FROM refs WHERE published=2)) AS read_only,
      CASE WHEN n.published=0 AND ${publicationWaitAllowed("n.owner_id","n.device_id")} THEN COALESCE(json_extract(n.source_json,'$.issued'),0) END AS pending
    FROM newest n LEFT JOIN delivered d ON 1`,user.id,device,...(frame?[frame]:[]))
    .first<{frame_id:string|null;proof:string|null;pending:number|null;read_only:number}>());
  if(!row?.proof||!row.frame_id){
    if(positioning||row?.read_only===1||row?.pending!=null)throw new BridgeError(unpublishedReason);
    const caps=await e.stmt(`SELECT json_extract(metadata,'$.capabilities."sayso.action_geometry.v1"') AS ready FROM sb_hardware WHERE owner_id=? AND device_id=?`,user.id,device).first<{ready:number|null}>();
    if(caps&&caps.ready!==1)throw new BridgeError("REVIEWED_POINT_NOT_READY");
    throw new BridgeError(unpublishedReason);
  }
  const resolved=await e.resolveVisualReadPointProof(user,device,row.frame_id,row.proof);
  if(resolved.proof?.staticScreen)observeAdmission(e,"static",{age:e.now()-resolved.proof.captureLower});
  requirePublishedLookup(resolved.reason);
  if(!resolved.proof)throw new BridgeError("VISUAL_READ_POINT_PROOF_INVALID");
  return resolved.proof;
}
export async function releasedStaticInput(e:BridgeEngine,user:User,device:string,frame?:string) {
  const view=await releasedInputSource(e,user,device,frame);
  return view.staticScreen===true?view:null;
}
export function staticInputQuery(user:User,proof:VisualReadPointProof) {
  return {sql:`WITH input AS (SELECT ? AS proof) SELECT 1 AS valid FROM sb_devices d JOIN sb_sessions s ON s.id=d.current_session
    AND s.device_id=d.id AND s.owner_id=d.owner_id JOIN sb_hardware h ON h.device_id=d.id AND h.owner_id=d.owner_id
    WHERE d.id=? AND d.owner_id=? AND d.revoked=0 AND d.worker_expires>${clockSQL}
    AND s.state='active' AND s.mode='broadcast' AND s.capture_state='active'
    AND s.mouse_enabled=1 AND s.input_end>${clockSQL} AND h.usb_connected=1
    AND ${staticInputSQL(clockSQL,"(SELECT proof FROM input)")}`,values:[JSON.stringify(proof),proof.device,user.id]};
}
export async function staticInputCurrent(e:BridgeEngine,user:User,proof:VisualReadPointProof) {
  const q=staticInputQuery(user,proof),row=await e.stmt(q.sql,...q.values).first<{valid:number}>();
  return row?.valid===1;
}

/** Run in the same transaction as claim/start. Failed static commands never
 * receive an execution grant; also retire the paired embedded click. */
export function rejectChangedStaticInputs(e:BridgeEngine,caller:{sql:string;values:unknown[]}) {
  return [e.stmt(`UPDATE sb_mouse_commands SET state='failed',error='${screenChangedSinceImage}',input_attempted=0
    WHERE id IN (SELECT c.id FROM sb_mouse_commands c JOIN sb_devices d ON d.id=c.device_id AND d.owner_id=c.owner_id
      LEFT JOIN sb_sessions s ON s.id=d.current_session AND s.device_id=d.id AND s.owner_id=d.owner_id
      LEFT JOIN sb_hardware h ON h.device_id=d.id AND h.owner_id=d.owner_id
      WHERE ${caller.sql} AND c.state IN ('queued','claimed') AND json_type(c.precondition,'$.static_input')='object'
      AND NOT COALESCE((d.revoked=0 AND s.state='active' AND s.capture_state='active'
        AND d.worker_expires>${clockSQL} AND s.mouse_enabled=1 AND s.input_end>${clockSQL} AND h.usb_connected=1
        AND ${staticCommandFenceSQL("c")}),0))`,...caller.values),
    e.stmt(`UPDATE sb_mouse_commands SET state='failed',error='${screenChangedSinceImage}',input_attempted=0
      WHERE state='embedded' AND EXISTS(SELECT 1 FROM sb_mouse_commands p JOIN sb_devices d
        ON d.id=p.device_id AND d.owner_id=p.owner_id WHERE ${caller.sql.replaceAll("c.id","p.id")} AND p.id=COALESCE(sb_mouse_commands.predecessor_id,json_extract(sb_mouse_commands.precondition,'$.scroll_group.ids[0]'))
        AND p.owner_id=sb_mouse_commands.owner_id AND p.device_id=sb_mouse_commands.device_id
        AND p.state='failed' AND p.error='${screenChangedSinceImage}')`,...caller.values)];
}
