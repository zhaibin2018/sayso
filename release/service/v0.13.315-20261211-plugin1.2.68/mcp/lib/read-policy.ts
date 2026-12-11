import type {BridgeEngine, ScreenResult} from "./bridge-engine.ts";
import {d1Timing} from "./d1-timing.ts";
import {noteRead,observeReadAttempt} from "./read-journal.ts";
import {liveFrameAgeMS, readFindBudgetMS, readTotalBudgetMS} from "./freshness-contract.ts";
export {readFindBudgetMS, readReleaseFloorMS, readTotalBudgetMS} from "./freshness-contract.ts";
// Missing-source recovery patience is separate from the age of returned pixels.
// Normal fresh reads return immediately;no capture or input is requested.
export const readRecoveryDefaultMS=2400;
export const readRecoveryMaximumMS=15000;

export const liveFrameAgeLimitMS=1000;
export const visualReadAgeLimitMS=liveFrameAgeMS;
export const actionAfterImageAgeLimitMS=2000;
export const clickRelookMaxGapMS=5000;

export type ImageObservationDeadline={remainingMS:()=>number;signal?:AbortSignal;expire:()=>void};

/** Bound read-only image work. The callback must stop starting I/O on abort. */
export async function beforeImageObservationDeadline<T>(
  deadline:ImageObservationDeadline,read:(signal:AbortSignal)=>Promise<T>,
):Promise<T|undefined> {
  const remaining=Math.floor(deadline.remainingMS());
  if(!Number.isFinite(remaining)||remaining<=0||deadline.signal?.aborted)return undefined;
  const scope=new AbortController();
  let cancel:()=>void=()=>{};
  const expired=new Promise<undefined>(resolve=>{
    cancel=()=>{deadline.expire();scope.abort();resolve(undefined);};
  });
  const timer=setTimeout(cancel,remaining);
  deadline.signal?.addEventListener("abort",cancel,{once:true});
  try{
    const result=await Promise.race([read(scope.signal),expired]);
    return scope.signal.aborted?undefined:result;
  }finally{
    clearTimeout(timer);
    deadline.signal?.removeEventListener("abort",cancel);
  }
}

/** The server's authenticated capture lower bound yields an upper age bound. */
export function liveFrameAge(now:number,captureLower:unknown,maximum=liveFrameAgeLimitMS,strictLimit=liveFrameAgeLimitMS) {
  if(typeof captureLower!=="number"||!Number.isFinite(captureLower))return null;
  const age=now-captureLower;
  return age>=0&&age<strictLimit&&age<=maximum?age:null;
}

// The minimum interval is measured between attempt starts. The deadline
// still controls whether the caller may start the next attempt.
export function nextPollDelayMS(intervalMS:number,started:number,now:number,deadline:number) {
  const spacingLeft=Math.max(0,intervalMS-Math.max(0,now-started));
  return Math.ceil(Math.min(spacingLeft,Math.max(0,deadline-now)));
}

/** Internal samples come only from an authorized, live, genuinely captured row. */
export type AdvancingReadFrame = {
  scope:string;frame:string;sequence:number;source:number|null;captureMono:number;captureLower:number;
};
const validFrame=(f:AdvancingReadFrame|undefined):f is AdvancingReadFrame=>!!f&&
  typeof f.scope==="string"&&f.scope.length>0&&typeof f.frame==="string"&&f.frame.length>0&&
  Number.isSafeInteger(f.sequence)&&f.sequence>=0&&(f.source===null||Number.isSafeInteger(f.source)&&f.source>=0)&&
  Number.isFinite(f.captureMono)&&f.captureMono>=0&&Number.isFinite(f.captureLower);

export function advancingReadDelayMS(o:{ordinary:boolean;delay:number;requestStarted:number;attemptStarted:number;now:number;deadline:number;
  previous?:AdvancingReadFrame;current?:AdvancingReadFrame}) {
  const a=o.previous,b=o.current;
  // Keep the established 150 ms minimum start spacing, but do not add idle
  // backoff behind slow serial D1 reads while fresh captures are progressing.
  // The original backoff/deadline keep running; this is not a new timeout.
  if(!o.ordinary||!validFrame(a)||!validFrame(b)||a.scope!==b.scope||a.frame===b.frame||
    b.sequence<=a.sequence||b.captureMono<=a.captureMono||b.captureLower<=a.captureLower||
    !(a.source===null&&b.source===null||a.source!==null&&b.source!==null&&b.source>a.source)||
    ![o.delay,o.requestStarted,o.attemptStarted,o.now,o.deadline].every(Number.isFinite)||o.delay<0||
    o.now<o.requestStarted||o.now<o.attemptStarted||o.now>=o.requestStarted+2000||o.now>=o.deadline)return o.delay;
  const delay=Math.min(o.delay,nextPollDelayMS(150,o.attemptStarted,o.now,o.deadline));
  return o.now+delay<Math.min(o.deadline,o.requestStarted+2000)?delay:o.delay;
}

export function readBudget(start:number, requested:number) {
  return {start,findDeadline:start+Math.min(requested,readFindBudgetMS),hardDeadline:start+readTotalBudgetMS};
}

export function failedReadSnapshot(engine:BridgeEngine,lookupMS:number,edgeMS:number,scope:unknown):ScreenResult {
  noteRead(engine,"snapshot_query_error");
  const trace={miss:"snapshot_query_error",lookups:1,lookup_ms:lookupMS,lookup_max_ms:lookupMS,
    d1_timing:d1Timing("read_snapshot",[],lookupMS),retry_scope:scope,retryable:true,
    frame_id:null,frame_seq:null,source_seq:null,capture_lower_ms:null,clock_probe_id:null,frame_age_ms:null,
    retry_count:0,retry_wait_ms:0,private_pixel_probe_ms:edgeMS,d1_inline_jpeg_chars:0};
  observeReadAttempt(engine,trace,false);
  return {state:"unavailable",reason:"NO_FRESH_FRAME",trace};
}

export function expiredRead(now:number,deadline:number) {
  const result:ScreenResult={state:"unavailable",reason:"NO_FRESH_FRAME",
    trace:{lookups:0,over_deadline_ms:Math.max(0,now-deadline)}};
  return {result,withinDeadline:(_reserve=0)=>false,retry:undefined,reseal:undefined};
}

export function withinReadDeadline(budget:ReturnType<typeof readBudget>,now:number,trace?:Record<string,unknown>,reserve=0) {
  if(trace)trace.over_deadline_ms=Math.max(0,now-budget.hardDeadline);
  return now<budget.hardDeadline && budget.hardDeadline-now>=reserve;
}
