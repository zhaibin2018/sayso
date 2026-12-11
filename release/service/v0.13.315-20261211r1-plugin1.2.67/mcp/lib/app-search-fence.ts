import { allOf, confirmedSystemSearchReceiptSQL, noLaterSearchInputSQL } from "./source-view-proof.ts";
import {staticChannelLivenessMS} from "./freshness-contract.ts";
export type AppSearchFence = {
  operation: string;
  shortcut?: string;
  frame?: string;
  frameSeq?: number;
  captureMono?: number;
  sha256?: string;
  orientation?: number;
};
export function compositeSearchAvailability(source: AppSearchFence | undefined) {
  if (!source) return "";
  if (!/^[0-9a-f-]{36}$/.test(source.operation) || source.shortcut)
    throw Error("Invalid internal search fence");
  return (
    " AND " +
    appSearchFence(source, "action_clock.now").sql.replace(
      "q.id=?",
      "q.id='" + source.operation + "'",
    )
  );
}
/** d/s/h are the admission transaction's live authority, not a prior status read. */
export function appSearchFence(source: AppSearchFence | undefined, clock: string) {
  if (!source) return { sql: "1", values: [] as unknown[] };
  const fields = {
    session: "s.id",
    broadcast: "s.broadcast_id",
    worker: "d.worker_id",
    lease: "d.lease_epoch",
    control: "s.control_epoch",
    hardware: "h.hardware_id",
    boot: "h.board_boot_id",
  };
  const fact=(key:string)=>`json_extract(a.acceptance_json,'$.${key}')`;
  const original = source.shortcut ? `EXISTS(SELECT 1 FROM sb_mouse_commands original
      JOIN sb_frame_proofs a ON a.id=d.id||':'||? AND a.device_id=d.id
      JOIN sb_frames f ON f.device_id=d.id AND f.owner_id=d.owner_id AND f.session_id=s.id AND f.lease_epoch=d.lease_epoch
      WHERE ${allOf("original.id=?","original.owner_id=q.owner_id","original.device_id=q.device_id",
        "original.session_id=s.id","original.worker_id=d.worker_id","original.lease_epoch=d.lease_epoch","original.control_epoch=s.control_epoch",
        "original.hardware_id=h.hardware_id","original.board_boot_id=h.board_boot_id","original.cancel_requested=0",
        confirmedSystemSearchReceiptSQL("original"),noLaterSearchInputSQL("original"),
        `a.frame_id=${fact("metadata.frame_id")}`,"a.id=d.id||':'||a.frame_id",
        `${fact("metadata.content_sha256")}=?`,`${fact("frame_seq")}=?`,
        `${fact("owner_id")}=d.owner_id`,`${fact("control_epoch")}=s.control_epoch`,
        `${fact("metadata.bridge_session_id")}=s.id`,`${fact("metadata.broadcast_id")}=s.broadcast_id`,
        `${fact("metadata.worker_id")}=d.worker_id`,`${fact("metadata.lease_epoch")}=d.lease_epoch`,
        `${fact("metadata.provenance")}='device_capture'`,`${fact("metadata.capture_clock_verified")}=1`,
        `${fact("metadata.capture_mono_ms")}=?`,`${fact("metadata.capture_mono_ms")}>original.phone_ack_mono_ms+300`,
        "json_type(a.acceptance_json,'$.metadata.capture_visibility_generation') IS NOT NULL",
        `${fact("metadata.capture_visibility_generation")} IS s.capture_generation`,`${fact("metadata.orientation_epoch")}=?`,
        `${clock}-${fact("commit_server_ms")} BETWEEN 0 AND ${staticChannelLivenessMS}`,
        `f.expires_at>${clock}`,"COALESCE(s.capture_hidden,0)=0","json_extract(f.metadata,'$.capture_visibility_generation') IS s.capture_generation",
        `json_extract(f.metadata,'$.orientation_epoch')=${fact("metadata.orientation_epoch")}` )})` : "1";
  return {
    sql: `EXISTS(SELECT 1 FROM sb_app_search_queries q WHERE ${allOf("q.id=?","q.owner_id=d.owner_id","q.device_id=d.id",
      "q.reason='OPEN_APP_SEARCH_ACTIVE'","q.finished_at IS NULL",`q.created_at+30000>${clock}`,
      ...Object.entries(fields).map(([key,sql])=>`json_extract(q.native_review_state,'$.${key}')=${sql}`),original)})`,
    values: [
      source.operation,
      ...(source.shortcut ? [source.frame ?? null, source.shortcut, source.sha256 ?? null, source.frameSeq ?? null, source.captureMono ?? null, source.orientation ?? null] : []),
    ],
  };
}
