import { BridgeError, uuid, type BridgeEngine, type Device } from "./bridge-engine.ts";
/** Owner-scoped lifecycle storage; HTTP routes contain no SQL. */
export class DeviceControlRepository {
  private readonly service: BridgeEngine;
  constructor(service: BridgeEngine) {
    this.service = service;
  }
  async manualRequests(device: Device) {
    const rows = await this.service
      .stmt(
        "SELECT id AS request_id,message,state FROM sb_manual_requests WHERE device_id=? AND owner_id=? AND expires_at>?",
        device.id,
        device.owner_id,
        this.service.now(),
      )
      .all();
    return rows.results;
  }
  async acknowledgeRequest(device: Device, requestID: string, body: Record<string, unknown>) {
    if (!["seen", "ready", "declined"].includes(String(body.state)))
      throw new BridgeError("INVALID_STATE", 422);
    await this.service
      .stmt(
        "UPDATE sb_manual_requests SET state=? WHERE id=? AND device_id=? AND owner_id=?",
        body.state,
        uuid(requestID),
        device.id,
        device.owner_id,
      )
      .run();
    return { accepted: true };
  }
  async captureState(device: Device, body: Record<string, unknown>) {
    if (body.capture_state === "stopped")
      return this.service.stop(
        device,
        uuid(body.bridge_session_id),
        true,
        "server_stop",
        body.broadcast_id == null ? null : uuid(body.broadcast_id),
      );
    const session = await this.service.session(device, body, false);
    if (body.capture_state !== "active" && body.capture_state !== "paused")
      throw new BridgeError("INVALID_CAPTURE_STATE", 422);
    await this.service
      .stmt(
        `UPDATE sb_sessions SET
          state_paused=CASE WHEN control_protocol='share.v1' AND ?='paused' THEN 1 ELSE 0 END,
          pause_after_seq=CASE WHEN control_protocol='share.v1' AND (?='paused' OR state_paused=1)
            THEN (SELECT heartbeat_seq FROM sb_devices WHERE id=sb_sessions.device_id) ELSE pause_after_seq END,
          capture_state=? WHERE id=? AND owner_id=? AND device_id=? AND state='active'`,
        body.capture_state,
        body.capture_state,
        body.capture_state,
        session.id,
        device.owner_id,
        device.id,
      )
      .run();
    return { accepted: true, control_enabled: false };
  }
}
