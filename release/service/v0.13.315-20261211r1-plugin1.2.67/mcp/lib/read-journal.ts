import type { BridgeEngine } from "./bridge-engine.ts";
import type { AppSearchFence } from "./app-search-fence.ts";
import { debugObject as object } from "./debug-scope.ts";
import { debugCode } from "./debug-reasons.ts";

type Entry = {
  scope?: { device: string; session: string };
  trace?: Record<string, unknown>;
  captureScope?: { lease: number; generation: string | null };
  scopeClosed?: boolean;
  frames?: Set<string>;
  firstFrameAge?: number;
  lastFrameAge?: number;
  lastMiss?: string;
  refresh?: unknown;
  static?: boolean;
  age?: number | null;
  notes?: Set<ReadNote>;
  drops: string[];
  path?: "live" | "static" | "app_search";
  sourceAge?: number;
  sameFrame?: boolean;
  sameSha?: boolean;
  attempts: string[];
  admitted?: boolean;
};
type ReadNote = "status_release_floor" | "candidate_expired_before_review" | "no_point_proof" | "snapshot_query_error" | "release_query_error";
export function noteRead(call:object,reason:ReadNote) {
  const entry=entries.get(call);
  if(entry)(entry.notes??=new Set()).add(reason);
}
const entries = new WeakMap<object, Entry>();
export function beginReadJournal(call: object, engine: object) {
  const entry = entries.get(call) ?? { drops: [], attempts: [] };
  entries.set(call, entry);
  entries.set(engine, entry);
}
function clearFrameSamples(e: Entry) {
  (e.frames ??= new Set()).clear();
  e.firstFrameAge = e.lastFrameAge = undefined;
  e.refresh = undefined;
}
export function observeReadScope(engine: object, device: string, session: string, lease?: number, generation?: string | null) {
  const e = entries.get(engine);
  if (!e) return;
  if (e.scope && (e.scope.device !== device || e.scope.session !== session) ||
      e.captureScope && lease !== undefined && e.captureScope.lease !== lease) {
    e.scopeClosed = true;
    clearFrameSamples(e);
    return;
  }
  e.scope ??= {device, session};
  if (lease !== undefined) {
    if (e.captureScope && e.captureScope.generation !== (generation ?? null)) clearFrameSamples(e);
    e.captureScope = {lease, generation: generation ?? null};
  }
}
export const journalReadScope = (call: object) => entries.get(call)?.scope;
// One read may serialize several candidates. Track only authorized frame identities
// in memory. Only the cardinality and ages leave this request.
export function observeReadAttempt(engine: object, trace: Record<string,unknown>, terminalScope: boolean) {
  const e = entries.get(engine);
  if (!e) return;
  if (typeof trace.miss === "string") e.lastMiss = trace.miss;
  if (terminalScope || e.scopeClosed) {
    clearFrameSamples(e);
    return;
  }
  e.frames ??= new Set();
  if (typeof trace.frame_id !== "string") return;
  e.frames.add(trace.frame_id);
  const age = finite(trace.frame_age_ms);
  if (age !== null) {
    e.firstFrameAge ??= age;
    e.lastFrameAge = age;
  }
}
export function observeRead(engine: object, trace: Record<string, unknown>) {
  const e = entries.get(engine);
  if (e) {
    e.trace = trace;
    if (!e.scopeClosed && trace.refresh != null) e.refresh = trace.refresh;
  }
}
export function observeRelease(
  call: object,
  metadata: Record<string, unknown>,
  count: number,
  age: number | null,
) {
  const e = entries.get(call);
  if (e) {
    e.static = count === 1 && metadata.is_repeated === true;
    e.age = age;
  }
}
export function releaseDrop(
  call: object,
  reason: "authority" | "deadline" | "expired" | "static_head_changed" | "clock",
) {
  const e = entries.get(call);
  if (e && e.drops.length < 4) e.drops.push(reason);
  if (e && reason === "authority") clearFrameSamples(e);
}
export function observeAdmission(
  engine: object,
  path: "live" | "static" | "app_search",
  facts: { age?: number; frame?: boolean; sha?: boolean; reject?: string; admitted?: boolean } = {},
) {
  const e = entries.get(engine);
  if (!e) return;
  if (e.path !== "app_search") e.path = path;
  if (facts.age !== undefined) e.sourceAge = facts.age;
  if (facts.frame !== undefined) e.sameFrame = facts.frame;
  if (facts.sha !== undefined) e.sameSha = facts.sha;
  if (facts.admitted !== undefined) e.admitted = facts.admitted;
  if (facts.reject && e.attempts.length < 12)
    e.attempts.push(debugCode(facts.reject) ?? "UNKNOWN_ERROR");
}
const finite = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null);
const misses = new Set(
  "snapshot_query_error no_frame frame_too_old sayso_hidden scope_changed after_command_scope_changed command_not_found worker_expired command_not_confirmed command_clock_unavailable after_command_ack_changed capture_clock_unavailable unknown_clock frame_expired future_capture no_newer_capture before_command_receipt ready_cue_not_seen cache_missing frame_expired_at_release protected_screen_hidden".split(
    " ",
  ),
);
const inputTools = new Set([
  "click_at",
  "move_mouse_to",
  "move_mouse",
  "click_mouse",
  "drag_at",
  "long_press_at",
  "scroll_mouse",
  "type_text_in_field",
  "open_system_search",
  "open_app_search",
]);
export function observeCommandAdmission(
  engine: object,
  row: { precondition: string | null; source_observation_json?: string | null },
) {
  const e = entries.get(engine);
  if (!e || e.path === "app_search") return;
  const pre = object(JSON.parse(row.precondition ?? "{}")),
    fact = object(JSON.parse(row.source_observation_json ?? "{}"));
  const age = finite(fact.source_age_ms);
  observeAdmission(engine, pre.static_input ? "static" : "live", {
    age: age ?? undefined,
    frame: fact.head_same_frame == null ? undefined : fact.head_same_frame === 1,
    sha:
      fact.screen_changed_since_source == null ? undefined : fact.screen_changed_since_source === 0,
    admitted: true,
  });
}
export function freshnessJournal(
  call: object | undefined,
  tool: unknown,
  summary: Record<string, unknown>,
  images: number,
  elapsed: number,
) {
  const e = call ? entries.get(call) : undefined,
    t = e?.trace ?? {},
    after = object(summary.after_screen);
  const refreshState = e?.frames ? e.refresh : t.refresh;
  const refresh = object(refreshState),
    recovery = object(summary.recovery);
  const reason = debugCode(
    after.reason ??
      summary.reason ??
      summary.error ??
      (summary.state === "choose_device" ? "CHOOSE_DEVICE" : null),
  );
  const miss = e?.lastMiss ?? t.last_miss ?? t.miss;
  const read =
    tool === "read_screen" || summary.after_screen !== undefined || e?.trace !== undefined;
  const admission = inputTools.has(String(tool));
  const reject = debugCode(
    summary.step_error ??
      summary.error ??
      summary.reason ??
      (tool === "open_app_search" ? summary.code : null),
  );
  const admitted =
    e?.admitted ?? (typeof (tool === "open_app_search" ? summary.type_command_id : summary.command_id) === "string" &&
      summary.input_not_submitted !== true);
  return {
    ...(read
      ? {
          read: {
            result: images
              ? e?.static || summary.state === "repeated" || after.state === "repeated"
                ? "static_image"
                : "image"
              : "no_image",
            reason,
            miss: misses.has(String(miss)) ? miss : null,
            attempts: finite(t.lookups ?? recovery.lookups) ?? 0,
            wait_ms: finite(t.retry_wait_ms) ?? 0,
            elapsed_ms: elapsed,
            first_age_ms: finite(e?.frames ? e.firstFrameAge : t.first_age_ms),
            last_age_ms: finite(e?.frames ? e.lastFrameAge : t.last_age_ms ?? t.frame_age_ms),
            release_age_ms: finite(e?.age),
            frames_seen: e?.frames?.size ?? finite(t.frames_seen) ?? 0,
            refresh:
              refreshState == null
                ? null
                : refresh.error === true
                  ? { error: true }
                  : {
                      queued_ms: finite(refresh.queued_ms),
                      claimed_ms: finite(refresh.claimed_ms),
                      via: ["upload", "heartbeat"].includes(String(refresh.via))
                        ? refresh.via
                        : null,
                    },
            ...(e?.notes?.size ? {notes:[...e.notes]} : {}),
            release_drop: e?.drops.slice() ?? [],
            epoch_changed: t.epoch_changed === true,
            generation_changed: t.generation_changed === true,
            hidden_wait_ms: finite(t.hidden_wait_ms) ?? 0,
            over_deadline_ms: tool === "read_screen" ? Math.max(0, elapsed - 3000) : 0,
          },
        }
      : {}),
    ...(admission
      ? {
          admit: {
            path: e?.path ?? (tool === "open_app_search" ? "app_search" : "live"),
            verdict: admitted ? "allowed" : "rejected",
            reject: admitted ? null : reject,
            source_age_ms: finite(e?.sourceAge ?? summary.source_age_ms),
            head_same_frame: e?.sameFrame ?? null,
            head_same_sha: e?.sameSha ?? null,
            attempts: e?.attempts.slice() ?? [],
          },
        }
      : {}),
  };
}

/** This indexed SELECT observes the transaction that actually attempted typing. */
export function searchAdmissionObservation(
  e: BridgeEngine,
  device: string,
  owner: string,
  source?: AppSearchFence,
) {
  if (!source?.frame || !source.sha256 || !entries.has(e)) return [];
  return [
    e.stmt(
      "SELECT f.frame_id=? AS same_frame,f.sha256=? AS same_sha FROM sb_frames f JOIN sb_devices d ON d.id=f.device_id AND d.owner_id=f.owner_id AND d.current_session=f.session_id WHERE d.id=? AND d.owner_id=? AND d.revoked=0",
      source.frame,
      source.sha256,
      device,
      owner,
    ),
  ];
}
export function observeSearchHead(e: BridgeEngine, row: unknown) {
  if (!row) return;
  const r = object(row);
  observeAdmission(e, "app_search", { frame: r.same_frame === 1, sha: r.same_sha === 1 });
}
