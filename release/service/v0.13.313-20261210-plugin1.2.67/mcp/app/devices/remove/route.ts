import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { engine } from "../../../lib/bridge-runtime";
import { removeDeviceFromPage } from "../../../lib/device-removal-http";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  return removeDeviceFromPage(request, user && { id: user.userId, label: user.displayName }, engine, env.SAYSO_FRAME_PERMIT_HMAC_KEY_HEX);
}
