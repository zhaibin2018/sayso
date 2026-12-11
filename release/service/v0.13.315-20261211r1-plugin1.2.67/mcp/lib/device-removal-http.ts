import { BridgeError, need, uuid, type BridgeEngine, type User } from "./bridge-engine.ts";
import { boundedBody } from "./bounded-body.ts";
import { verifyRemovalToken } from "./device-removal-token.ts";

export async function removeDeviceFromPage(
  request: Request,
  user: User | null,
  getService: () => BridgeEngine,
  secret?: string,
) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  try {
    if (request.method !== "POST")
      return new Response(null, { status: 405, headers: { ...headers, Allow: "POST" } });
    need(user && user.id.trim() && user.id.length <= 256, "UNAUTHENTICATED", 401);
    const url = new URL(request.url);
    need(request.headers.get("Origin") === url.origin, "INVALID_ORIGIN", 403);
    need(!url.search, "INVALID_INPUT", 400);
    need(
      request.headers.get("Content-Type")?.split(";")[0].trim() ===
        "application/x-www-form-urlencoded",
      "INVALID_CONTENT",
      415,
    );
    const form = new URLSearchParams(
      new TextDecoder().decode(await boundedBody(request, 2048, 10_000)),
    );
    need(
      form.getAll("device").length === 1 &&
        form.getAll("token").length <= 1 &&
        Array.from(form.keys()).every((key) => key === "device" || key === "token"),
      "INVALID_INPUT",
      400,
    );
    const device = uuid(form.get("device"));
    need(
      await verifyRemovalToken(secret, user.id, device, form.get("token") ?? "", Date.now()),
      "INVALID_PAGE_TOKEN",
      403,
    );
    await getService().revoke(user, device, true);
    return new Response(null, {
      status: 303,
      headers: { ...headers, Location: "/?removed=1#devices" },
    });
  } catch (error) {
    const status = error instanceof BridgeError ? error.status : 500;
    const zh = /^zh(?:[-;,\s]|$)/i.test(request.headers.get("Accept-Language") ?? "");
    const message =
      status === 409
        ? zh
          ? "这台 iPhone 正在共享。请先在 SaySo 里结束共享。"
          : "This iPhone is sharing now. End sharing in SaySo first."
        : zh
          ? "无法移除这台 iPhone。请返回服务页，刷新后重试。"
          : "Couldn’t remove this iPhone. Return to the service page, refresh, and try again.";
    return new Response(
      `<!doctype html><html lang="${zh ? "zh-Hans" : "en"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main><p>${message}</p><a href="/#devices">${zh ? "返回服务页" : "Return to the service page"}</a></main></html>`,
      { status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
    );
  }
}
