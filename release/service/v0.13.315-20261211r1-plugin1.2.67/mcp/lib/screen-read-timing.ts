import {mergeD1Timing,type D1Timing} from "./d1-timing.ts";
import type {PairedClickTiming} from "./paired-click-timing.ts";

export type ClickAfterImagePhase="paired_snapshot"|"post_ack"|"timeout_successor"|"cache_fallback"|"release_successor";
export type ClickAfterImageAttempt={
  phase:ClickAfterImagePhase;worker_dispatch_utc_ms:number;worker_return_utc_ms:number|null;d1_read_at_utc_ms:number|null;
  frame_id:string|null;frame_seq:number|null;capture_lower_server_utc_ms:number|null;inline_jpeg_chars:number;miss:string|null;
};
/** Per click. Retain the initial attempt and seven most recent attempts. */
export class ClickAfterImageTiming {
  private sampled=0;
  private readonly attempts:ClickAfterImageAttempt[]=[];
  private database?:D1Timing;
  receiptTiming?:PairedClickTiming["receipt"];
  begin(phase:ClickAfterImagePhase,workerDispatch:number) {
    const attempt:ClickAfterImageAttempt={phase,worker_dispatch_utc_ms:workerDispatch,worker_return_utc_ms:null,d1_read_at_utc_ms:null,
      frame_id:null,frame_seq:null,capture_lower_server_utc_ms:null,inline_jpeg_chars:0,miss:null};
    this.sampled++;
    if(this.attempts.length===8)this.attempts.splice(1,1);
    this.attempts.push(attempt);
    return attempt;
  }
  recordDatabase(timing:D1Timing) {
    this.database=this.database?mergeD1Timing(this.database,timing):timing;
  }
  databaseTiming() { return this.database; }
  snapshot(includeFrames:boolean) {
    if(!this.sampled)return undefined;
    return {sampled:this.sampled,dropped:this.sampled-this.attempts.length,frames_redacted:!includeFrames,
      attempts:this.attempts.map(attempt=>includeFrames?{...attempt}:
        {...attempt,frame_id:null,frame_seq:null,capture_lower_server_utc_ms:null,inline_jpeg_chars:0})};
  }
}
type OrdinaryReadPhase="initial"|"retry"|"cache_fallback"|"release_successor";
type OrdinaryReadAttempt={
  attempt:number;phase:OrdinaryReadPhase;worker_dispatch_utc_ms:number;d1_read_at_utc_ms:number|null;worker_return_utc_ms:number|null;
  frame_id:string|null;frame_seq:number|null;capture_lower_server_utc_ms:number|null;reason:string|null;
};
const ordinaryReadAttemptColumns=["attempt","phase","worker_dispatch_utc_ms","d1_read_at_utc_ms","worker_return_utc_ms",
  "frame_id","frame_seq","capture_lower_server_utc_ms","age_upper_at_d1_ms","age_upper_at_worker_return_ms","reason"] as const;
/** Server-only, request-local observations. None participate in a read decision. */
export class OrdinaryReadTiming {
  private sampled=0;
  private readonly attempts:OrdinaryReadAttempt[]=[];
  private authority?:string;
  private frameScope?:string;
  private redacted=false;
  begin(phase:OrdinaryReadPhase,dispatch:number) {
    const attempt:OrdinaryReadAttempt={attempt:++this.sampled,phase,worker_dispatch_utc_ms:dispatch,
      d1_read_at_utc_ms:null,worker_return_utc_ms:null,frame_id:null,frame_seq:null,capture_lower_server_utc_ms:null,reason:null};
    // Keep the first query plus the most recent 47, including late recovery.
    if(this.attempts.length===48)this.attempts.splice(1,1);
    this.attempts.push(attempt);
    return attempt;
  }
  observeAuthority(authority:string) {
    if(this.authority!==undefined&&this.authority!==authority)this.redact();
    this.authority=authority;
  }
  observeFrameScope(scope:string) {
    if(this.frameScope!==undefined&&this.frameScope!==scope)this.redact();
    this.frameScope=scope;
  }
  redact() { this.redacted=true; }
  snapshot() {
    const framesRedacted=this.redacted||this.authority===undefined;
    return {schema:"ordinary_read_attempts.v1",sampled:this.sampled,dropped:this.sampled-this.attempts.length,
      frames_redacted:framesRedacted,columns:ordinaryReadAttemptColumns,
      attempts:this.attempts.map(attempt=>{
        const lower=framesRedacted?null:attempt.capture_lower_server_utc_ms;
        const age=(at:number|null)=>at!==null&&lower!==null&&at>=lower?at-lower:null;
        return [attempt.attempt,attempt.phase,attempt.worker_dispatch_utc_ms,attempt.d1_read_at_utc_ms,attempt.worker_return_utc_ms,
          framesRedacted?null:attempt.frame_id,framesRedacted?null:attempt.frame_seq,lower,age(attempt.d1_read_at_utc_ms),
          age(attempt.worker_return_utc_ms),attempt.reason];
      })};
  }
}
export type OrdinaryReadTimingContext={log:OrdinaryReadTiming;phase:OrdinaryReadPhase};
