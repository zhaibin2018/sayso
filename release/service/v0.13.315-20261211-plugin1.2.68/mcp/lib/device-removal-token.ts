import { validSigningSecret } from "./signing-configuration.ts";
import { need } from "./bridge-engine.ts";

const lifetime = 15 * 60_000;
async function signingKey(secret?: string) {
  need(validSigningSecret(secret), "REMOVAL_UNAVAILABLE", 503);
  return crypto.subtle.importKey(
    "raw",
    Uint8Array.from(Buffer.from(secret, "hex")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
function message(owner: string, device: string, stamp: string) {
  return new TextEncoder().encode(
    JSON.stringify(["sayso.page.remove-device.v1", owner, device, stamp]),
  );
}
export async function removalPageToken(
  secret: string | undefined,
  owner: string,
  device: string,
  now: number,
) {
  const stamp = now + "." + crypto.randomUUID();
  const signature = await crypto.subtle.sign(
    "HMAC",
    await signingKey(secret),
    message(owner, device, stamp),
  );
  return stamp + "." + Buffer.from(signature).toString("hex");
}
export async function verifyRemovalToken(
  secret: string | undefined,
  owner: string,
  device: string,
  token: string,
  now: number,
) {
  const parts = /^(\d{13})\.([a-f0-9-]{36})\.([a-f0-9]{64})$/.exec(token);
  if (!parts || now < Number(parts[1]) || now - Number(parts[1]) >= lifetime) return false;
  return crypto.subtle.verify(
    "HMAC",
    await signingKey(secret),
    Uint8Array.from(Buffer.from(parts[3], "hex")),
    message(owner, device, parts[1] + "." + parts[2]),
  );
}
