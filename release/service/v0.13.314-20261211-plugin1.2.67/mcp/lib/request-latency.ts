import { AsyncLocalStorage } from "node:async_hooks";
import { deferBridgeDiagnostic, observeWorkerPlacement } from "./bridge-context.ts";
import { d1Timing } from "./d1-timing.ts";

const routes = new Map([
  ["/mcp", "mcp"],
  ["/v1/device/frame", "upload"],
  ["/v1/device/frame-observation", "observation"],
  ["/v1/device/worker/heartbeat", "heartbeat"],
]);
const elapsed = (start: number) => Math.max(0, Math.round((performance.now() - start) * 100) / 100);
type Row = Record<string, string | number | boolean | null>;
type RequestSample = {
  active: boolean;
  route: string;
  start: number;
  phase: string;
  phaseStart: number;
  timeline?: { phase: string; at_ms: number }[];
  stages: Record<string, number>;
  fields: Row;
  d1: (ReturnType<typeof databaseSample> & { phase: string; at_ms: number })[];
  abort: Row | null;
  staticMiss: string | null;
};
const current = new AsyncLocalStorage<RequestSample>();
function active() {
  const sample = current.getStore();
  return sample?.active ? sample : undefined;
}
// Called with the catalogue-checked labels and fixed timers from McpPerformance.
export function mcpBreakdown(rpc: string, tool: string, encode: number, summary: number) {
  const s = active();
  if (s)
    Object.assign(s.fields, { rpc, tool, serialize_ms: encode, summary_serialize_ms: summary });
}
export function clientFamily(info: unknown) {
  const s = active();
  if (!s || !info || typeof info !== "object" || !("name" in info)) return;
  s.fields.client_family =
    info.name === "ChatGPT" ? "chatgpt" : info.name === "Codex" ? "codex" : "other";
}
function closePhase(s: RequestSample) {
  s.stages[s.phase] = (s.stages[s.phase] ?? 0) + elapsed(s.phaseStart);
}
export function latencyStage(stage: string) {
  const s = active();
  if (s && s.phase !== stage) {
    closePhase(s);
    s.phase = stage;
    s.phaseStart = performance.now();
    s.timeline?.push({ phase: stage, at_ms: elapsed(s.start) });
  }
}
export function uploadAdmission(path: "signed_permit" | "authenticated_snapshot") {
  const s = active();
  if (s) s.fields.admission_path = path;
}
export function frameWriteAck(changed: boolean) {
  const s = active();
  if (s) s.fields.commit_state = changed ? "confirmed" : "unchanged";
}
export function frameWriteStarted() {
  const s = active();
  if (s) s.fields.commit_state = "awaiting_ack";
}
export function heartbeatProof(supplied: boolean, freshness: boolean, matched: boolean, miss?: unknown) {
  const s = active();
  if (!s) return;
  s.fields.repeat_supplied = supplied;
  s.fields.renewal_matched = matched;
  if (supplied && !matched) s.fields.renewal_miss = typeof miss === "string" ? miss : "scope_or_visibility";
  if (!supplied) s.fields.heartbeat_proof = "absent";
  else if (!matched) s.fields.heartbeat_proof = "update_not_matched";
  else s.fields.heartbeat_proof = freshness ? "renewed" : "matched_without_static_proof";
}
export function readStaticEvidence(
  enabled: boolean,
  received: number | null | undefined,
  presented: number | null | undefined,
  now: number,
  limit: number,
  eligible: boolean,
  hasProof: boolean,
  subreason?: "action_barrier" | "callback_sequence_mismatch",
) {
  const s = active();
  if (!s) return;
  s.staticMiss = null;
  if (!enabled) return;
  if (received == null) s.staticMiss = "no_repeat";
  else if (now - received >= limit || presented == null || now - presented >= limit)
    s.staticMiss = "static_proof_expired";
  else if (!hasProof) s.staticMiss = "static_proof_missing";
  else if (!eligible) s.staticMiss = subreason ?? "static_predicate_failed";
}
const readMisses = new Set([
  "no_frame",
  "frame_too_old",
  "frame_expired",
  "before_command_receipt",
  "after_command_scope_changed",
  "unknown_clock",
  "future_capture",
  "worker_expired",
  "capture_clock_unavailable",
  "no_newer_capture",
  "scope_changed",
  "cache_missing",
  "command_clock_unavailable",
  "after_command_ack_changed",
  "command_not_confirmed",
  "command_not_found",
  "ready_cue_not_seen",
]);
export function readOutcome(
  state: unknown,
  reason: unknown,
  miss: unknown,
  lookups: unknown,
  wait: unknown,
) {
  const s = active();
  if (!s) return;
  const code = typeof miss === "string" && readMisses.has(miss) ? miss : null;
  let outcome = code ?? "other";
  if (reason === "START_SAYSO_BROADCAST" || reason === "CAPTURE_PAUSED")
    outcome = "sharing_stopped";
  else if (reason === "MAINTENANCE_BACKLOG") outcome = "backlog";
  else if (reason === "LIVE_FRAME_FRESHNESS_UNPROVEN_AT_RELEASE") outcome = "release_rejected";
  else if (reason === "PROTECTED_SCREEN_HIDDEN" || reason === "SAYSO_SCREEN_HIDDEN")
    outcome = "hidden";
  else if (state === "available" || state === "repeated") outcome = "available";
  else if (state === "unchanged") outcome = "unchanged";
  else if (code === "frame_too_old" && s.staticMiss && s.staticMiss !== "no_repeat")
    outcome = s.staticMiss;
  s.fields.read_reason = outcome;
  s.fields.static_evidence = code === "frame_too_old" ? s.staticMiss : null;
  s.fields.lookups = typeof lookups === "number" ? lookups : null;
  s.fields.retry_wait_ms = typeof wait === "number" ? wait : null;
}
export function databaseSample(
  op: string,
  result: unknown,
  wall: number,
  count: number,
  failed: boolean,
) {
  // first/raw return application rows. Never inspect those as provider metadata.
  const metadata = op === "batch" || op === "all" || op === "run" ? result : null;
  const t = d1Timing("read_snapshot", metadata, wall, count, true);
  const sql =
    t.sql_duration_complete && t.duration_fallback_samples === 0 ? t.sql_duration_ms : null;
  return {
    op,
    statement_count: count,
    failed,
    wall_ms: wall,
    sql_duration_ms: sql,
    provider_duration_ms: t.sql_duration_ms,
    sql_samples: t.sql_duration_samples,
    non_sql_ms: sql === null ? null : Math.max(0, wall - sql),
    served_by_colo: t.served_by_colos ?? [],
    served_by_region: t.served_by_regions,
  };
}
export async function measureDatabase<T>(op: string, count: number, call: () => Promise<T>) {
  const s = active();
  if (!s) return call();
  const start = performance.now(),
    phase = s.phase;
  let result: T | undefined,
    failed = true;
  try {
    result = await call();
    failed = false;
    return result;
  } finally {
    try {
      if (s.active)
        s.d1.push({
          ...databaseSample(op, result, elapsed(start), count, failed),
          phase,
          at_ms: start - s.start,
        });
    } catch {
      /* observation only */
    }
  }
}
export async function withRequestLatency(request: Request, run: () => Promise<Response>) {
  const route = routes.get(new URL(request.url).pathname.replace(/\/$/, ""));
  if (!route) return run();
  const start = performance.now(),
    s: RequestSample = {
      active: true,
      route,
      start,
      phase: "entry",
      phaseStart: start,
      stages: {},
      fields: {},
      d1: [],
      abort: null,
      staticMiss: null,
    };
  if (route === "upload") {
    s.fields.commit_state = "not_dispatched";
    s.timeline = [{ phase: "entry", at_ms: 0 }];
  }
  const emit = (row: object) => {
    try {
      deferBridgeDiagnostic(() => console.info(JSON.stringify(row)));
    } catch {
      /* observation only */
    }
  };
  const abort = () => {
    s.abort = {
      stage: s.phase,
      at_ms: elapsed(start),
      commit_state: s.fields.commit_state ?? null,
    };
    if (route === "upload")
      emit({
        event: "upload_aborted",
        ...s.abort,
        timeline: s.timeline?.slice(),
        admission_path: s.fields.admission_path ?? null,
      });
  };
  if (request.signal.aborted) abort();
  else request.signal.addEventListener("abort", abort, { once: true });
  let status = 500;
  try {
    const response = await current.run(s, run);
    status = response.status;
    return response;
  } finally {
    request.signal.removeEventListener("abort", abort);
    closePhase(s);
    s.active = false;
    emit({
      event: "request_latency",
      route,
      status,
      ingress_colo: observeWorkerPlacement(request)?.ingress_colo ?? null,
      wall_ms: elapsed(start),
      client_aborted: !!s.abort,
      abort: s.abort,
      last_stage: s.phase,
      ...(s.timeline && (s.abort || status >= 400 || elapsed(start) > 1000)
        ? { timeline: s.timeline }
        : {}),
      stages_ms: s.stages,
      ...s.fields,
      d1: s.d1,
    });
  }
}
