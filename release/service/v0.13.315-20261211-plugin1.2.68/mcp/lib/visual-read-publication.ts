import {BridgeError,type BridgeEngine,type User} from "./bridge-engine.ts";
import {newerReadOnlyMarker} from "./read-only-publication.ts";
import {visualReadPointCapability} from "./compound-query-view-proof.ts";

// Check the phone grant in the source lookup itself. A disabled phone has
// nothing to gain from waiting for an outstanding publication.
export function publicationWaitAllowed(owner:string,device:string) {
  return `EXISTS(SELECT 1 FROM sb_devices d JOIN sb_sessions s ON s.id=d.current_session AND s.owner_id=d.owner_id
    JOIN sb_hardware h ON h.device_id=d.id AND h.owner_id=d.owner_id WHERE d.owner_id=${owner} AND d.id=${device}
    AND s.mouse_enabled=1 AND s.input_end>CAST(ROUND((julianday('now')-2440587.5)*86400000) AS INTEGER) AND h.usb_connected=1)`;
}

export const unpublishedReason = "source_frame_not_published";

export function requirePublishedLookup(reason:string) {
  if(reason==="released_frame_not_found"||reason==="source_frame_not_published")throw new BridgeError("source_frame_not_published");
  if(reason==="capability_missing")throw new BridgeError("REVIEWED_POINT_NOT_READY");
  if(reason==="signer_unavailable")throw new BridgeError("SIGNING_CONFIGURATION_INVALID");
}

// Pending candidates and delivered references have independent retention budgets.
export function pruneVisualReferences(e:BridgeEngine,user:User,device:string,currentFrame:string) {
  return e.stmt(`WITH ranked AS (
    SELECT rowid AS id,published,row_number() OVER (
      PARTITION BY published ORDER BY (frame_id=?) DESC,CASE WHEN published=0 THEN expires_at END DESC,delivery_seq DESC,rowid DESC) AS position
    FROM sb_released_system_search_field_proofs WHERE owner_id=? AND device_id=? AND command_id='visual_read' AND published IN (0,1))
    DELETE FROM sb_released_system_search_field_proofs WHERE rowid IN
      (SELECT id FROM ranked WHERE position>CASE published WHEN 1 THEN 8 ELSE 4 END)`,currentFrame,user.id,device);
}

export async function publishVisualReference(e:BridgeEngine,user:User,device:string,frame:string,proof:string,deliverySeq?:number) {
  if(!Number.isSafeInteger(deliverySeq) || !deliverySeq || deliverySeq<1)return;
  const {proof:view}=await e.resolveVisualReadPointProof(user,device,frame,proof);
  if(!view)return;
  const source=JSON.stringify({...view,context_signer:await e.visualInputSigner()});
  // The ticket orders actual deliveries. D340 separately retains the newest
  // signed context for a published frame, even when an older read finishes last.
  const replaceContext="published=0 OR expires_at<=?";
  const publish=()=>e.db.prepare(`UPDATE sb_released_system_search_field_proofs SET published=1,
    proof=CASE WHEN ${replaceContext} THEN ? ELSE proof END,
    source_json=CASE WHEN ${replaceContext} THEN ? ELSE source_json END,
    expires_at=CASE WHEN published=0 THEN ? ELSE max(expires_at,?) END,
    delivery_seq=?,rowid=(SELECT max(rowid)+1 FROM sb_released_system_search_field_proofs)
    WHERE owner_id=? AND device_id=? AND command_id='visual_read' AND frame_id=? AND ?>?
      AND NOT EXISTS(${newerReadOnlyMarker}) AND (published=0 OR (published=1 AND delivery_seq<?))`)
    .bind(view.expires,proof,view.expires,source,view.expires,view.expires,deliverySeq,
      user.id,device,frame,view.expires,e.now(),user.id,device,deliverySeq,deliverySeq).run();
  try { await publish(); }
  catch { await publish().catch(()=>undefined); }
}

export async function waitForPublication<T extends {pending:number|null}>(e:BridgeEngine,lookup:()=>Promise<T|null>,signal?:AbortSignal) {
  let row=await lookup();
  for(let i=0;i<4&&row?.pending!=null&&e.now()-row.pending<2000&&!signal?.aborted;i++){
    await e.waitForTiming(200);
    const next=await lookup();
    if(!next)return row;
    row=next;
  }
  return row;
}

export function implicitVisualReference(e:BridgeEngine,user:User,device:string,frame:string,signal?:AbortSignal) {
  return waitForPublication(e,()=>e.stmt(`SELECT p.proof,p.expires_at,
    (p.proof IS NULL AND EXISTS(SELECT 1 FROM sb_released_system_search_field_proofs m WHERE m.owner_id=h.owner_id
      AND m.device_id=h.device_id AND m.command_id='visual_read' AND m.published=2)) AS read_only,
    CASE WHEN p.proof IS NULL AND candidate.published=0 AND ${publicationWaitAllowed("h.owner_id","h.device_id")} THEN COALESCE(json_extract(candidate.source_json,'$.issued'),0) END AS pending,
    json_type(h.metadata,'$.capabilities."${visualReadPointCapability}"')='true' AS supported
    FROM sb_hardware h LEFT JOIN sb_released_system_search_field_proofs candidate
      ON candidate.owner_id=h.owner_id AND candidate.device_id=h.device_id AND candidate.command_id='visual_read' AND candidate.frame_id=?
    LEFT JOIN sb_released_system_search_field_proofs p ON p.rowid=candidate.rowid AND p.published=1
      AND NOT EXISTS(SELECT 1 FROM sb_released_system_search_field_proofs m WHERE m.owner_id=h.owner_id AND m.device_id=h.device_id
        AND m.command_id='visual_read' AND m.published=2 AND m.delivery_seq>p.delivery_seq)
    WHERE h.owner_id=? AND h.device_id=?`,frame,user.id,device)
    .first<{proof:string|null;expires_at:number|null;pending:number|null;supported:number|null;read_only:number}>(),signal);
}
