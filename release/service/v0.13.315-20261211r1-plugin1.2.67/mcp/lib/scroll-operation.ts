import { createHash } from "node:crypto";
import { need, integer, uid, type BridgeEngine } from "./bridge-engine.ts";
import { absoluteMouseRequest } from "./absolute-mouse.ts";
import type { Command } from "./mouse-control.ts";
import { ordinaryMouseCommandLifetimeMS } from "./mouse-admission-policy.ts";
import { databaseNowSQL } from "./screen-snapshot-query.ts";

export const localWheelDispatchSQL = `(c.kind!='pointer.scroll' OR abs(json_extract(c.payload,'$.steps'))<=8
  OR json_type(h.metadata,'$.capabilities."sayso.scroll.local_batch.v1"')='true')`;
export const scrollGroupLifetimeMS = 15_000;
export const scrollGroupTimeout = "SCROLL_GROUP_TIMEOUT";

// Kept out of the phone wire, public receipt and idempotency digest. The original
// image is never retained by the operation. Its digest expires with command details.
const beforeScrollPixels = Symbol("beforeScrollPixels");
export function scrollBaselineSQL(condition: string, clock: string) {
  return `NULLIF(json_patch(COALESCE(${condition},'{}'),json_object('scroll_before_sha256',
    (SELECT f.sha256 FROM sb_frames f WHERE f.device_id=d.id AND f.owner_id=d.owner_id
      AND f.session_id=s.id AND f.lease_epoch=d.lease_epoch AND f.expires_at>${clock}
      AND json_extract(f.metadata,'$.worker_id')=d.worker_id AND f.capture_lower BETWEEN ${clock}-2000 AND ${clock}+100))),'{}')`;
}
export function publicMouseCondition(raw: string | null) {
  const precondition = raw ? JSON.parse(raw) : null;
  if (!precondition?.scroll_before_sha256) return { precondition };
  const {scroll_before_sha256, ...visible} = precondition;
  return {precondition:Object.keys(visible).length ? visible : null, [beforeScrollPixels]:scroll_before_sha256};
}
export function noVisibleScroll(value: Record<PropertyKey,unknown>, images: Record<string,unknown>[]) {
  if (images.length !== 1 || value.kind !== "pointer.scroll" || value.state !== "board_acked") return false;
  const after = value.after_screen as {state?:string,warning?:string}|undefined;
  if (after?.warning === "ACTION_NO_SCREEN_CHANGE") return true;
  const before = value[beforeScrollPixels], jpeg = images[0];
  return after?.state === "available" && typeof before === "string" && jpeg.mimeType === "image/jpeg"
    && typeof jpeg.data === "string" && createHash("sha256").update(jpeg.data,"base64").digest("hex") === before;
}

// Dec 6 Safari screenshots: eight steps moved roughly one third of the viewport.
export const screenHeightsPerStep = 0.04;
const wheelLimit = 8;
const positionKeys = ["x", "y", "image_width", "image_height", "orientation_epoch"];
export const noScrollHint =
  "No visible scroll. The pointer may be outside the scrollable content; scroll again with x/y inside the content area, or try the opposite sign.";

export function scrollPlan(args: Record<string, unknown>) {
  const screens = args.screens;
  need((screens !== undefined) !== (args.steps !== undefined), "INVALID_ARGUMENTS", 422);
  if (screens !== undefined)
    need(
      typeof screens === "number" &&
        Number.isFinite(screens) &&
        Math.abs(screens) >= 0.1 &&
        Math.abs(screens) <= 1,
      "INVALID_ARGUMENTS",
      422,
    );
  const steps =
    screens === undefined
      ? integer(args.steps, -wheelLimit, wheelLimit)
      : Math.sign(screens) * Math.round(Math.abs(screens) / screenHeightsPerStep);
  need(steps !== 0, "EMPTY_SCROLL", 422);
  const positioned = positionKeys.some((key) => Object.hasOwn(args, key));
  if (positioned) absoluteMouseRequest(args);
  return { positioned, chunks: scrollChunks(steps, false), screens: screens ?? null };
}

export function scrollChunks(steps: number, localBatch: boolean) {
  const limit = localBatch ? 40 : wheelLimit;
  const chunks: number[] = [];
  for (let remaining = Math.abs(steps); remaining > 0; remaining -= limit)
    chunks.push(Math.sign(steps) * Math.min(limit, remaining));
  return chunks;
}
export type ScrollPlan = ReturnType<typeof scrollPlan>;
// Negotiate after idempotent readback. Device upgrades never change the digest of an existing intent.
export function admittedScrollPlan(plan: ScrollPlan | undefined, metadata: string) {
  if (!plan || JSON.parse(metadata).capabilities["sayso.scroll.local_batch.v1"] !== true) return plan;
  return {...plan, chunks:scrollChunks(plan.chunks.reduce((sum,n)=>sum+n,0),true)};
}
export type ScrollGroup = { ids: string[]; index: number; screens: number | null };
export function makeScrollGroup(plan: ScrollPlan, first: string): ScrollGroup {
  const rest = plan.positioned ? plan.chunks : plan.chunks.slice(1);
  return { ids: [first, ...rest.map(() => uid())], index: 0, screens: plan.screens };
}

// Join on the newly inserted head ID. A losing admission or replay cannot append children.
export function heldWheels(e: BridgeEngine, group: ScrollGroup, plan: ScrollPlan, gap: number) {
  return group.ids.slice(1).map((id, offset) => {
    const index = offset + 1;
    const payload = JSON.stringify({ steps: plan.chunks[plan.positioned ? offset : index] });
    return e.stmt(
      `INSERT INTO sb_mouse_commands
      (id, owner_id, device_id, session_id, hardware_id, board_boot_id, kind, payload, digest, idempotency_key,
       precondition, state, control_epoch, created_at, expires_at, input_attempted, worker_id, lease_epoch, replay_key_version)
      SELECT ?, owner_id, device_id, session_id, hardware_id, board_boot_id, 'pointer.scroll', ?, digest, ?,
       json_patch(?, json_object('scroll_before_sha256',json_extract(precondition,'$.scroll_before_sha256'),'source_frame_id',json_extract(precondition,'$.source_frame_id'))), 'embedded', control_epoch, created_at, expires_at, 0, worker_id, lease_epoch, 1
      FROM sb_mouse_commands WHERE id=?`,
      id,
      payload,
      "scroll-child:" + id,
      JSON.stringify({ capture_min_gap_ms: gap, scroll_group: { ...group, index } }),
      group.ids[0],
    );
  });
}

// Held rows follow the currently released step's expiry, so a missing receipt
// also retires the tail. Only a winning receipt CAS can release the next row.
export async function saveScrollResult(
  e: BridgeEngine,
  statement: D1PreparedStatement,
  group: ScrollGroup,
  row: Command,
  state: unknown,
  now: number,
) {
  const remaining = group.ids.slice(group.index + 1);
  if (!remaining.length) return statement.first<Command>();
  const groupDeadline = `p.created_at+${scrollGroupLifetimeMS}`;
  const update = e.stmt(
    `WITH clock AS (SELECT max(?,${databaseNowSQL}) AS now),
    release AS MATERIALIZED (
      SELECT min(clock.now+${ordinaryMouseCommandLifetimeMS},${groupDeadline},s.input_end,d.worker_expires) AS deadline,
        CASE
          WHEN clock.now>=${groupDeadline} THEN '${scrollGroupTimeout}'
          WHEN NOT ? OR p.expires_at<=clock.now THEN 'SCROLL_PREDECESSOR_UNCONFIRMED'
          WHEN min(s.input_end,d.worker_expires)<=clock.now THEN 'EXPIRED_OR_CONTROL_CHANGED'
        END AS error
      FROM sb_mouse_commands p
      JOIN sb_devices d ON d.id=p.device_id AND d.owner_id=p.owner_id
      JOIN sb_sessions s ON s.id=p.session_id AND s.id=d.current_session
      CROSS JOIN clock WHERE p.id=?
    )
    UPDATE sb_mouse_commands SET
      state=CASE (SELECT error FROM release)
        WHEN '${scrollGroupTimeout}' THEN 'expired'
        WHEN 'EXPIRED_OR_CONTROL_CHANGED' THEN 'expired'
        WHEN 'SCROLL_PREDECESSOR_UNCONFIRMED' THEN 'cancelled'
        ELSE CASE WHEN id=? THEN 'queued' ELSE 'embedded' END
      END,
      error=(SELECT error FROM release),
      expires_at=CASE WHEN (SELECT error FROM release) IS NULL
        THEN (SELECT deadline FROM release) ELSE expires_at END
    WHERE owner_id=? AND device_id=? AND state='embedded' AND cancel_requested=0 AND changes()=1
      AND EXISTS(SELECT 1 FROM release)
      AND id IN (SELECT value FROM json_each(?))`,
    now,
    state === "board_acked" ? 1 : 0,
    row.id,
    remaining[0],
    row.owner_id,
    row.device_id,
    JSON.stringify(remaining),
  );
  const result = await e.batch<Command>([statement, update]);
  return result[0].results[0] ?? null;
}
type ReceiptRow = Pick<
  Command,
  "id" | "kind" | "state" | "error" | "payload" | "receipt" | "input_attempted"
>;
export function scrollReceipt(rows: ReceiptRow[], requested: number | null) {
  let confirmed = 0;
  let exact = true;
  const results = rows.map((row) => {
    const wheel = row.kind === "pointer.scroll";
    const receipt = row.receipt ? JSON.parse(row.receipt) : null;
    const effect = receipt?.effect;
    const segments = receipt?.local_batch?.segments as {
      state: string; steps: number; receipt?: {effect?: {wheel_units_sent?: number}}
    }[] | undefined;
    if (segments?.some(part => part.state === "outcome_unknown" &&
        part.receipt?.effect?.wheel_units_sent !== part.steps)) exact = false;
    const steps = wheel ? JSON.parse(row.payload).steps : undefined;
    const units = effect?.wheel_units_sent;
    if (wheel) {
      if (Number.isInteger(units)) confirmed += units;
      else if (row.state === "board_acked" && typeof steps === "number") confirmed += steps;
      else if (
        ["board_acked", "executing", "outcome_unknown"].includes(row.state) ||
        (row.state === "failed" && row.input_attempted !== 0)
      )
        exact = false;
    }
    return {
      command_id: row.id,
      kind: row.kind,
      state: row.state,
      error: row.error,
      ...(wheel ? { steps } : {}),
      ...(segments ? { segments } : {}),
    };
  });
  return {
    requested_screens: requested,
    sent_steps: exact ? confirmed : null,
    confirmed_steps: confirmed,
    step_results: results,
  };
}

type ObservedCommand = {
  command_id: string;
  device_id: string;
  kind: string;
  state: string;
  error: string | null;
  payload: unknown;
  board_receipt: unknown;
  input_attempted?: boolean;
};
export async function observedScrollReceipt(
  e: BridgeEngine,
  owner: string,
  result: ObservedCommand,
  group: ScrollGroup | undefined,
  requested: number | null,
) {
  const rows = group
    ? (
        await e
          .stmt(
            `SELECT c.id,c.kind,c.state,c.error,c.payload,c.receipt,c.input_attempted
    FROM json_each(?) j JOIN sb_mouse_commands c ON c.id=j.value
    WHERE c.owner_id=? AND c.device_id=? ORDER BY j.key`,
            JSON.stringify(group.ids),
            owner,
            result.device_id,
          )
          .all<ReceiptRow>()
      ).results
    : [
        {
          id: result.command_id,
          kind: result.kind,
          state: result.state,
          error: result.error,
          payload: JSON.stringify(result.payload),
          receipt: JSON.stringify(result.board_receipt),
          input_attempted: result.input_attempted === false ? 0 : null,
        },
      ];
  return { ...scrollReceipt(rows, requested), ...(group ? { operation_id: group.ids[0] } : {}) };
}
