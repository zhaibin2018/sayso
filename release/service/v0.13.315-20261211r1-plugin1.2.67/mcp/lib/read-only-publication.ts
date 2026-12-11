import type {BridgeEngine,User} from "./bridge-engine.ts";
import {currentFrameReferenceRetentionMS} from "./current-frame-reference.ts";
import {deferBridgeTask} from "./bridge-context.ts";

const table="sb_released_system_search_field_proofs";
const markerScope="owner_id=? AND device_id=? AND command_id='visual_read' AND published=2";
export const newerReadOnlyMarker = `SELECT 1 FROM ${table} WHERE ${markerScope} AND delivery_seq>?`;

export type PublicationScope = {
  device:string;
  deliverySeq?:number;
  provisionalMarker?:string;
};

// The marker contains no signed reference. Persist a refusal in the final
// read transaction so loss or reordering of background tasks cannot grant input.
export function stageReadOnlyMarker(e:BridgeEngine,user:User,scope:PublicationScope,query:string,args:unknown[],viewOnly:boolean){
  const marker="readonly:"+crypto.randomUUID();
  scope.provisionalMarker=marker;
  return e.db.prepare(`INSERT INTO ${table}(owner_id,device_id,command_id,frame_id,proof,expires_at,published)
    SELECT ?,?,'visual_read',?,'',?,2 FROM (${query}) WHERE readable AND generation_ok AND static_ok
    AND (${viewOnly?"1":"epoch_ok AND point_ok AND static_point_ok"})`)
    .bind(user.id,scope.device,marker,e.now()+currentFrameReferenceRetentionMS,...args);
}

export function finishReadOnlyMarker(e:BridgeEngine,user:User,scope:PublicationScope|undefined,delivered:boolean){
  const marker=scope?.provisionalMarker;
  if(!scope||!marker)return;
  delete scope.provisionalMarker;
  // A failed final clock check discards only its own provisional refusal.
  // A delivered refusal supersedes earlier markers in this device scope.
  const condition=delivered?`rowid<(SELECT rowid FROM ${table} WHERE ${markerScope} AND frame_id=?)`:"frame_id=?";
  const args=delivered?[user.id,scope.device,user.id,scope.device,marker]:[user.id,scope.device,marker];
  deferBridgeTask(()=>e.db.prepare(`DELETE FROM ${table} WHERE ${markerScope} AND ${condition}`).bind(...args).run());
}

export async function commitVisualCandidates(e:BridgeEngine,scope:PublicationScope,statements:D1PreparedStatement[]){
  const result=await e.db.batch<{seq:number;frame_id:string}>([
    ...statements,e.db.prepare("UPDATE sb_visual_delivery_clock SET seq=seq+1 WHERE id=1 RETURNING seq"),
  ]);
  const seq=result.at(-1)?.results[0]?.seq;
  if(!Number.isSafeInteger(seq) || !seq)throw new Error("VISUAL_DELIVERY_SEQUENCE_UNAVAILABLE");
  scope.deliverySeq=seq;
}
