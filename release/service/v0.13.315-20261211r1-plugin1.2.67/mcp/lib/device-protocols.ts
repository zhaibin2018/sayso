import protocols from "../contracts/device-protocols.v1.json" with { type: "json" };

export function queriedDeviceProtocols(body: Record<string, unknown>) {
  return body.device_protocols_query === true ? { device_protocols: protocols } : {};
}
