// Run after npm run build, with Playwright and its Chrome channel available.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve, join } from "node:path";
import { Miniflare } from "miniflare";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const output = process.argv[2];
if (output) mkdirSync(output, { recursive: true });
const root = resolve("dist/server"), client = resolve("dist/client");
const modules = readdirSync(root, { recursive: true }).filter(name => name.endsWith(".js") && name !== "index.js");
let outbound = 0;
const worker = new Miniflare({
  modulesRoot: root,
  modules: ["index.js", ...modules].map(name => ({ type: "ESModule", path: join(root, name), contents: readFileSync(join(root, name), "utf8") })),
  compatibilityDate: "2026-05-15", compatibilityFlags: ["nodejs_compat"],
  bindings: { SAYSO_FRAME_PERMIT_HMAC_KEY_HEX: randomBytes(32).toString("hex") },
  d1Databases: { DB: "fixture" }, r2Buckets: { BUCKET: "fixture" },
  outboundService() { outbound++; return new Response(null, { status: 503 }); },
});
let signedIn = true, posts = 0;
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname.startsWith("/_next/") || url.pathname === "/favicon.svg") {
      const file = resolve(client, "." + url.pathname);
      const type = file.endsWith(".css") ? "text/css" : file.endsWith(".svg") ? "image/svg+xml" : "application/javascript";
      res.writeHead(200, { "content-type": type });
      res.end(readFileSync(file));
      return;
    }
    const headers = new Headers();
    for (const key of ["accept", "accept-language", "origin", "content-type"]) if (req.headers[key]) headers.set(key, req.headers[key]);
    if (signedIn) {
      headers.set("oai-authenticated-user-id", "offline-owner");
      headers.set("oai-authenticated-user-email", "fixture@example.invalid");
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (req.method === "POST") posts++;
    const response = await worker.dispatchFetch(url, {
      method: req.method, headers, redirect: "manual",
      ...(chunks.length && { body: Buffer.concat(chunks) }),
    });
    for (const key of ["content-type", "cache-control", "location"])
      if (response.headers.has(key)) res.setHeader(key, response.headers.get(key));
    res.statusCode = response.status;
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500).end();
  }
});
let browser, origin;
try {
  const db = await worker.getD1Database("DB");
  const sql = readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort()
    .flatMap(name => readFileSync(join("drizzle", name), "utf8").split("--> statement-breakpoint").map(s => s.trim()).filter(Boolean));
  await db.batch(sql.map(query => db.prepare(query)));
  const now = Date.now(), session = randomUUID();
  const ids = Array.from({ length: 4 }, () => randomUUID());
  for (const [i, seen] of [now, now - 300_000, now - 3 * 86400_000, 0].entries()) {
    await db.prepare(`INSERT INTO sb_devices(id,owner_id,name,token_hash,token_expires,created_at,last_seen,current_session,worker_expires)
      VALUES(?,'offline-owner',?,?,?,?,?,?,?)`).bind(ids[i], i === 3 ? "iPhone 11" : "iPhone 16 Pro",
      randomUUID(), now + 3600_000, now - 10 * 86400_000 + i, seen, i === 0 ? session : null, i === 0 ? now + 3600_000 : 0).run();
  }
  await db.prepare(`INSERT INTO sb_sessions(id,owner_id,device_id,broadcast_id,request_id,body_hash,state,capture_state,created_at)
    VALUES(?,'offline-owner',?,?,?,'fixture','active','active',?)`).bind(session, ids[0], randomUUID(), randomUUID(), now).run();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  origin = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({ channel: "chrome" });
  for (const dark of [false, true]) {
    const context = await browser.newContext({ locale: dark ? "zh-CN" : "en-US", colorScheme: dark ? "dark" : "light", viewport: { width: 1000, height: 900 } });
    const page = await context.newPage();
    await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const load = await page.goto(origin);
    assert.equal(load.status(), 200);
    assert.match(load.headers()["cache-control"] || "", /no-store|private/);
    assert.equal(await page.locator("main").getAttribute("lang"), dark ? "zh-Hans" : "en");
    const rows = page.locator(".device-row");
    assert.deepEqual(await rows.locator("strong").allTextContents(), ["iPhone 16 Pro", "iPhone 16 Pro", "iPhone 16 Pro", "iPhone 11"]);
    assert.deepEqual(await rows.locator(":scope > p").allTextContents(), dark
      ? ["正在共享", "上次连接：5 分钟前", "上次连接：3 天前", "还没连接过"]
      : ["Sharing now", "Last connected 5 minutes ago", "Last connected 3 days ago", "Never connected"]);
    assert.equal(await rows.first().locator("details,form").count(), 0);
    const row = rows.nth(1), confirm = row.locator("details");
    const toggle = row.locator("summary");
    await toggle.click();
    assert.equal(await confirm.locator("p").innerText(), dark
      ? "要移除这台 iPhone 吗？移除后它就不能再用这个服务，保存的屏幕画面也会被删除。如果你还在这台手机上用 SaySo，需要重新连接。"
      : "Remove this iPhone? It will no longer be able to use this service, and its saved screen images will be deleted. If you still use SaySo on it, you'll need to connect it again.");
    const visible = await page.locator("main").innerText();
    if (dark) assert.doesNotMatch(visible, /["']/);
    else assert.match(visible, /"Connect ChatGPT"/);
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), dark ? "rgb(10, 10, 10)" : "rgb(255, 255, 255)");
    if (output) await page.screenshot({ path: join(output, "T164_" + (dark ? "DARK" : "LIGHT") + "_20261207.png"), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    for (let attempt = 0; attempt < 2; attempt++) {
      await confirm.getByRole("button", { name: dark ? "取消" : "Cancel" }).click();
      assert.equal(await page.locator("details[open]").count(), 0);
      assert.equal(posts, 0);
      assert.equal(await rows.count(), 4);
      await toggle.click();
    }
    // Confirm the same row in both languages; restore only the disposable fixture between runs.
    await confirm.getByRole("button", { name: dark ? "移除" : "Remove", exact: true }).click();
    await page.waitForURL("**/?removed=1#devices");
    assert.equal(await page.getByRole("status").innerText(), dark ? "已移除。" : "Removed.");
    assert.equal(await rows.count(), 3);
    assert.equal(posts, 1);
    assert.equal((await db.prepare("SELECT revoked FROM sb_devices WHERE id=?").bind(ids[1]).first()).revoked, 1);
    assert.equal(await page.locator('input[name=device]').evaluateAll((inputs, old) => inputs.some(input => input.value === old), ids[1]), false);
    if (!dark) {
      ids[1] = randomUUID();
      await db.prepare("INSERT INTO sb_devices(id,owner_id,name,token_hash,token_expires,created_at,last_seen) VALUES(?,'offline-owner','iPhone 16 Pro',?,?,?,?)")
        .bind(ids[1], randomUUID(), now + 3600_000, now - 10 * 86400_000, now - 300_000).run();
      posts = 0;
    }
    await context.close();
  }
  signedIn = false;
  const page = await browser.newPage();
  await page.goto(origin);
  assert.equal(await page.locator("form, details").count(), 0);
  assert.equal((await worker.dispatchFetch(origin + "/devices/remove")).status, 405);
  assert.equal(outbound, 0);
  console.log("PASS production UI: English/light + Chinese/dark; duplicate names, quote check, mobile width, cancel, confirm, redirect, refresh, signed out and GET denial. Worker outbound=0.");
} finally {
  await browser?.close();
  server.close();
  await worker.dispose();
}
