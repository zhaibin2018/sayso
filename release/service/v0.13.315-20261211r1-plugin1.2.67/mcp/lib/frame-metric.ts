import { diagnosticsEnabled } from "./build-profile.ts";
import { workerPlacementObservation } from "./bridge-context.ts";
import type { D1Timing } from "./d1-timing.ts";
export type CaptureRequestTiming = {
  request_started_perf: number;
  request_timing: Record<string, number>;
  request_timing_scope?: string;
};
export function frameHistory(
  meta: Record<string, unknown>,
  lower: number | null,
  received: number,
  visible: number,
  prepared?: CaptureRequestTiming,
) {
  // Acknowledged D1 commit is an upper bound on when inline pixels became
  // readable, not the earlier request receipt and not a model delivery time.
  return {
    bridge_session_id: meta.bridge_session_id,
    broadcast_id: meta.broadcast_id,
    worker_id: meta.worker_id,
    clock_domain_id:
      meta.event_clock !== null && typeof meta.event_clock === "object"
        ? (meta.event_clock as Record<string, unknown>).clock_domain_id
        : null,
    lease_epoch: meta.lease_epoch,
    frame_seq: meta.frame_seq,
    capture_mono_ms: meta.capture_mono_ms,
    content_sha256: meta.content_sha256,
    capture_lower_ms: lower,
    received_at_ms: received,
    database_visible_observed_at_ms: visible,
    database_visible_age_upper_ms: lower == null ? null : Math.max(0, visible - lower),
    ...(prepared
      ? {
          request_timing_scope:
            prepared.request_timing_scope ?? "acceptFrameRequest_entry_to_D1_ack",
          request_timing_clock: "production_io_boundaries",
          request_timing: {
            ...prepared.request_timing,
            commit_observed_at_ms: visible,
            request_to_visible_ms: performance.now() - prepared.request_started_perf,
          },
        }
      : {}),
  };
}

// Only this internally constructed numeric projection can enter production detail_json.
export class UploadMetric {
  readonly json: string;
  constructor(
    path: "signed_permit" | "authenticated_snapshot" | "device_snapshot",
    snapshot: number,
    body: number | undefined,
    commit: number,
    t: D1Timing | undefined,
  ) {
    const sql =
      t?.sql_duration_complete && t.duration_fallback_samples === 0 ? t.sql_duration_ms : null;
    this.json = JSON.stringify({
      admission_path: path,
      snapshot_ms: snapshot,
      body_read_ms: body ?? null,
      commit_ms: commit,
      wall_ms: t?.wall_ms ?? null,
      sql_duration_ms: sql,
      non_sql_ms: t?.wall_ms != null && sql !== null ? Math.max(0, t.wall_ms - sql) : null,
      ingress_colo: workerPlacementObservation()?.ingress_colo ?? null,
      served_by_region: t?.served_by_regions ?? [],
      served_by_colo: t?.served_by_colos ?? [],
    });
  }
}
export function metricBindings(sql: string, values: unknown[]) {
  if (
    !diagnosticsEnabled &&
    sql.startsWith("INSERT INTO sb_metrics") &&
    sql.includes("detail_json")
  ) {
    const detail = values.at(-1);
    values[values.length - 1] = detail instanceof UploadMetric ? detail.json : null;
  }
  return values;
}
