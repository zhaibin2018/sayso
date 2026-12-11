import {freshHeadViewSQL,viewGeometrySQL} from "./source-view-proof.ts";
import {visualReadPointOriginFences} from "./current-frame-admission.ts";

export const geometryRows = (owner:string,device:string,session:string,lease:string,clock=["?","?","?"]) =>
  "SELECT metadata,capture_lower FROM sb_frames WHERE owner_id="+owner+" AND device_id="+device+" AND session_id="+session+" AND lease_epoch="+lease+" AND expires_at>"+clock[0]+" AND capture_lower BETWEEN "+clock[1]+" AND "+clock[2]+" ORDER BY capture_lower DESC LIMIT 2";
export const latestGeometry = (rows:string) => "SELECT metadata FROM ("+rows+") ORDER BY CAST(json_extract(metadata,'$.orientation_epoch') AS INTEGER) DESC,capture_lower DESC LIMIT 1";

export function geometrySnapshot(now:number,rows: { metadata: string; capture_lower: number }[]) {
  const candidates = rows.map(row => ({ meta: JSON.parse(row.metadata), age: Math.max(0,now-row.capture_lower) })).filter(row => row.age <= 2000);
  if (!candidates.length) return null;
  const epoch = Math.max(...candidates.map(row => Number(row.meta.orientation_epoch)));
  const current = candidates.find(row => row.meta.orientation_epoch === epoch)!;
  const m = current.meta;
  return { frame_id:m.frame_id,image_width:m.width,image_height:m.height,capture_width:m.native_width_px,capture_height:m.native_height_px,orientation_epoch:m.orientation_epoch,orientation:m.orientation,age_ms:current.age };
}

// Keep the delivered reference and the current upload in separate roles. The
// current head supplies fresh geometry even when its pixels differ from A.
export function freshPositionGate(clock:string) {
  const proof="position.proof";
  const scope=visualReadPointOriginFences(proof,clock);
  return ` AND EXISTS(SELECT 1 FROM (SELECT ? AS proof) position JOIN sb_frames f ON f.device_id=d.id
    WHERE ${scope.original_scope} AND ${scope.visual_capability} AND ${scope.original_issued}
    AND ${freshHeadViewSQL(clock,2000)} AND f.frame_seq>=json_extract(position.proof,'$.frameSeq')
    AND json_extract(f.metadata,'$.capture_visibility_generation') IS s.capture_generation
    AND (json_extract(position.proof,'$.captureGeneration') IS NULL OR json_extract(position.proof,'$.captureGeneration')=s.capture_generation)
    AND ${viewGeometrySQL("f.metadata")}=json_extract(position.proof,'$.geometry'))`;
}
