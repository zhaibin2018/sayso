import type {VisualReadPointProof} from "./compound-query-view-proof.ts";
import {staticChannelLivenessMS} from "./freshness-contract.ts";

/** Only the claim response receives this allowlist. Scope and the input proof
 * have already been checked by the claim transaction. */
export function staticSourceBinding(id:string,precondition:string|null,protocol:unknown) {
  if(protocol!=="v1"||!precondition)return {};
  const condition=JSON.parse(precondition) as {static_input?:VisualReadPointProof;point?:{click_command_id:string}};
  const proof=condition.static_input;
  if(!proof)return {};
  return {source_binding:{v:1,mode:"static",command_ids:condition.point?[id,condition.point.click_command_id]:[id],
    frame_id:proof.frame,frame_seq:proof.frameSeq,source_seq:proof.sourceSeq,content_sha256:proof.sha256,
    capture_mono_ms:proof.captureMono,capture_generation:proof.captureGeneration??null,geometry:proof.geometry.slice(0,6),
    liveness_max_ms:staticChannelLivenessMS}};
}
