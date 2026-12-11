import {requirePublishedLookup} from "./visual-read-publication.ts";
import {BridgeError, type BridgeEngine, type User, need, uuid, text} from "./bridge-engine.ts";
import {DRAG_CAPABILITY, DRAG_DIRECT_CAPABILITY, DRAG_APP_CAPABILITY} from "./absolute-drag.ts";
import {visualReadPointOriginSQL} from "./current-frame-admission.ts";
import {staticInputSQL} from "./static-input-freshness.ts";
import {dragReviewedHeadSQL,dragReviewJoinsSQL,signedPointHeadSQL} from "./source-view-proof.ts";
import {isParkedPressSelector} from "./reviewed-press.ts";
import {InputAdmissionError} from "./input-admission-error.ts";
import {logPairedClickDiagnostic} from "./paired-click-timing.ts";
import type {VisualReadPointProof} from "./compound-query-view-proof.ts";

// TODO(T218): negotiate hid.mouse.gesture.v1 when the App forwards native gestures.
export const dragCapabilities=["hid.mouse.absolute",DRAG_CAPABILITY,DRAG_APP_CAPABILITY,DRAG_DIRECT_CAPABILITY,"sayso.action_geometry.v1"] as const;
export const dragLiveCapabilities=dragCapabilities
  .map(capability=>`json_extract(h.metadata,'$.capabilities."${capability}"')=1`).join(" AND ");

export class LongPressAccessoryDisconnected extends BridgeError {
  constructor() { super("START_MOUSE_SHARING"); }
}

export async function resolveLongPressPointSource(engine:BridgeEngine,user:User,args:Record<string,unknown>,
  sourceFrameID:string,requestID:string,signal?:AbortSignal) {
  try {
    return await resolvePointSource(engine,user,args,sourceFrameID,requestID,signal);
  } catch(error) {
    if(error instanceof BridgeError && error.code==="START_MOUSE_SHARING")throw new LongPressAccessoryDisconnected();
    if (!(error instanceof BridgeError) || error.code!=="VISUAL_READ_POINT_PROOF_INVALID") throw error;
    // Detached hardware can also make a formerly usable point proof unavailable.
    const accessory=await engine.stmt(`SELECT (${dragLiveCapabilities}) AS capable FROM sb_devices d JOIN sb_hardware h
      ON h.device_id=d.id AND h.owner_id=d.owner_id
      WHERE d.id=? AND d.owner_id=? AND d.revoked=0 AND h.usb_connected=1`,uuid(args.device_id),user.id)
      .first<{capable:number|null}>();
    if (!accessory) throw new LongPressAccessoryDisconnected();
    need(accessory.capable===1,"DRAG_NOT_READY");
    throw error;
  }
}

export async function resolvePointSource(engine:BridgeEngine,user:User,args:Record<string,unknown>,
  sourceFrameID:string,requestID:string,signal?:AbortSignal) {
  need(!isParkedPressSelector(sourceFrameID),"CURRENT_ACTION_PROTOCOL_REQUIRED",422);
  const requestVisualProof=args.source_point_proof!==undefined;
  const device=uuid(args.device_id),explicit=requestVisualProof?text(args.source_point_proof,2048):undefined;
  const visualLookup=await engine.resolveVisualReadPointProof(user,device,sourceFrameID,explicit,signal);
  if(visualLookup.reason==="hardware_not_found")throw new BridgeError("START_MOUSE_SHARING");
  const verified=visualLookup.proof;
  requirePublishedLookup(visualLookup.reason);
  if(!requestVisualProof&&!verified) {
    throw new InputAdmissionError("VISUAL_READ_POINT_PROOF_INVALID","admission_before_insert",{
      source_frame_id:sourceFrameID,source_age_ms:visualLookup.sourceAgeMS??null,
      visual_proof_resolved:false,visual_proof_lookup:visualLookup.reason,
      diagnostic_timing:"proof_resolution",conditions:null,
    });
  }
  if(requestVisualProof&&!verified)logPairedClickDiagnostic({event:"reviewed_point_admission_rejected",
    request_id:requestID,source_frame_id:sourceFrameID,source_age_ms:visualLookup.sourceAgeMS??null,explicit_visual_proof:true,
    visual_proof_resolved:false,visual_proof_lookup:visualLookup.reason,reason:"VISUAL_READ_POINT_PROOF_INVALID"});
  need(!requestVisualProof||verified,"VISUAL_READ_POINT_PROOF_INVALID");
  return visualLookup;
}


export function longPressProofGate(proof:VisualReadPointProof|null|undefined,clock:string,intent:string) {
  if (!proof) return {join:"",condition:"",stored:"",values:[]};
  const origin="press_source.proof";
  return {
    join:" CROSS JOIN (SELECT ? AS proof) press_source",
    condition:" AND "+signedPointHeadSQL(clock,intent,origin)+" AND "+visualReadPointOriginSQL(origin,clock),
    stored:proof.staticScreen ? ",'static_input',json(press_source.proof)" : ",'point_query_origin',json(press_source.proof)",
    values:[JSON.stringify(proof)],
  };
}

export function dragDispatchViewFenceSQL(command:string,clock:string) {
  const intent=command+".precondition";
  const proof=`json_extract(${intent},'$.static_input')`;
  const pointOrigin=`json_extract(${intent},'$.point_query_origin')`;
  return `(CASE WHEN json_type(${intent},'$.static_input')='object' THEN ${staticInputSQL(clock,proof,[command+".id"])}
    ELSE EXISTS(SELECT 1 FROM sb_frames f${dragReviewJoinsSQL(intent)} WHERE ${dragReviewedHeadSQL(clock,intent,true)}
      AND ${pointOrigin} IS NOT NULL AND ${visualReadPointOriginSQL(pointOrigin,clock,[command+".id"])} ) END)`;
}
