import type { BridgeEngine } from "./bridge-engine.ts";
import { databaseNowSQL } from "./screen-snapshot-query.ts";
import { scrollGroupLifetimeMS, scrollGroupTimeout } from "./scroll-operation.ts";

export type ScopeFence = { sql: string; values: unknown[] };
export type ExpirationScope =
  | { device: string; owner?: string }
  | { command: string; owner: string }
  | { claimFence: ScopeFence };

export function expireMouseCommands(e: BridgeEngine, predicate: ScopeFence) {
  return e.stmt(`UPDATE sb_mouse_commands
    SET state=CASE WHEN state='executing' THEN 'outcome_unknown' ELSE 'expired' END,
      error=CASE WHEN state='embedded' AND json_type(precondition,'$.scroll_group')='object'
        AND created_at+${scrollGroupLifetimeMS}<=max(?,${databaseNowSQL}) THEN '${scrollGroupTimeout}'
        ELSE 'EXPIRED_OR_CONTROL_CHANGED' END WHERE `+predicate.sql,e.now(),...predicate.values);
}

export function expirationPredicate(
  scope: ExpirationScope,
  now: number,
  fence?: ScopeFence,
): ScopeFence {
  const ownerGate = "device" in scope && scope.owner !== undefined;
  const selector =
    ("claimFence" in scope
      ? scope.claimFence.sql
      : "device" in scope
        ? "device_id=?"
        : "device_id=(SELECT c.device_id FROM sb_mouse_commands c JOIN sb_devices d ON d.id=c.device_id WHERE c.id=? AND c.owner_id=? AND d.owner_id=c.owner_id AND d.revoked=0)") +
    (ownerGate
      ? " AND owner_id=? AND EXISTS(SELECT 1 FROM sb_devices d WHERE d.id=sb_mouse_commands.device_id AND d.owner_id=sb_mouse_commands.owner_id AND d.revoked=0)"
      : "") +
    (fence ? " AND " + fence.sql : "");
  const values =
    "claimFence" in scope
      ? scope.claimFence.values
      : "device" in scope
        ? [scope.device, ...(ownerGate ? [scope.owner] : [])]
        : [scope.command, scope.owner];
  return {
    sql:
      selector +
      " AND state IN ('queued','claimed','executing','embedded') AND (expires_at<=? OR NOT EXISTS(SELECT 1 FROM sb_devices d JOIN sb_sessions s ON s.id=d.current_session JOIN sb_hardware h ON h.device_id=d.id WHERE d.id=sb_mouse_commands.device_id AND d.revoked=0 AND d.worker_expires>? AND s.id=sb_mouse_commands.session_id AND s.state='active' AND s.mode='broadcast' AND s.capture_state='active' AND s.mouse_enabled=1 AND s.input_end>? AND s.control_epoch=sb_mouse_commands.control_epoch AND (json_type(sb_mouse_commands.precondition,'$.scroll_group') IS NULL OR (d.worker_id=sb_mouse_commands.worker_id AND d.lease_epoch=sb_mouse_commands.lease_epoch)) AND h.usb_connected=1 AND h.hardware_id=sb_mouse_commands.hardware_id AND h.board_boot_id=sb_mouse_commands.board_boot_id))",
    values: [...values, ...(fence?.values ?? []), now, now, now],
  };
}
