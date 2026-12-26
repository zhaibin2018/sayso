import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import test from "node:test";
import { formalReleaseGaps } from "./formal-release.mjs";

const store = "https://apps.apple.com/us/app/sayso/id6838294498";
const email = "support@example.com";
const links = (...targets) => targets.map(url => `<a href="${url}">Open</a>`).join("");
const home = (up, suffix) => `<main>${links(store, ...["start/", "privacy/", "support/"].map(page => up + page + suffix))}</main>`;
const install = (locale, version = "1.2.3") => `<section id="${locale}" data-locale="${locale}"><main>
  ${links(`./sayso-${version}.zip`, ...(locale === "en"
    ? ["../start/en/", "../flash/", "../privacy/en/", "../support/en/"]
    : ["../start/", "../flash/zh.html", "../privacy/", "../support/"]))}</main></section>`;

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "sayso-release-test-"));
  t.after(() => import("node:fs/promises").then(({rm}) => rm(root, {recursive: true})));
  const put = async (file, value) => {
    const target = join(root, file);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, typeof value === "string" ? value : JSON.stringify(value), "utf8");
  };
  const config = {
    releaseReady: true, appStoreUrl: store, appStoreBadge: "badge.svg", appStoreBadgeZh: "badge.svg",
    repositoryUrl: "https://github.com/example/project", supportEmail: email,
    publisherName: "Publisher", privacyApproved: true, quotaVerified: true,
    installerPath: "./flash/", testFlightUrl: null, serviceVersion: "1.2.3",
    compatibility: ["screen", "control"].map(mode => ({
      mode, verified: true, firmware: "1.2.3", accessory: "C124",
      model: "iPhone", ios: "18", appVersion: "1", testedAt: "2026-12-16",
    })),
    videos: Object.fromEntries(["hero", "wallpaper", "message", "reviews"].map(id => [id, { mp4: "a.mp4", poster: "s.png" }])),
  };
  // An in-memory header and invented pin, independent of which image is shipped.
  const image = Buffer.alloc(64);
  image[0] = 0xe9;
  image[12] = 9;
  const fw = {
    channel: "release", releaseReady: true, version: "2.3.4", runtimeVersion: "2.3.4",
    profile: "c124-production", file: "sayso-c124-2.3.4.bin", bytes: image.length,
    sha256: createHash("sha256").update(image).digest("hex"), flashOffset: 0,
    identityIncluded: false, nvsErasedPadding: true, hardwareValidated: true,
    publicationApproved: true,
    features: ["button_pairing", "long_text_renewal", "typed_count", "cancel_current_operation"],
  };
  const policy = readFileSync(new URL("../public/flash/flash-policy.js", import.meta.url), "utf8")
    .replace(/RELEASE_VERSION\s*=\s*"[^"]+"/, 'RELEASE_VERSION = "' + fw.version + '"')
    .replace(/RELEASE_SHA256\s*=\s*"[a-f0-9]{64}"/, 'RELEASE_SHA256 = "' + fw.sha256 + '"');
  await put("flash/flash-policy.js", policy);
  await put("flash/firmware/release.json", fw);
  await put("flash/firmware/manifest.json", {
    version: fw.version, builds: [{ chipFamily: "ESP32-S3", parts: [{ path: fw.file, offset: 0 }] }],
  });
  await writeFile(join(root, "flash/firmware", fw.file), image);
  const flash = `<main><dd id="version">${fw.version}</dd><code id="sha256">${fw.sha256}</code></main>`;
  await put("index.html", home("./", "en/"));
  await put("zh/index.html", home("../", ""));
  await put("install/index.html", install("en") + install("zh"));
  await put("flash/index.html", flash);
  await put("flash/zh.html", flash);
  for (const suffix of ["", "en/"]) {
    await put("start/" + suffix + "index.html", `<main>${links(store)}</main>`);
    await put("support/" + suffix + "index.html", `<main>${links("mailto:" + email)}</main>`);
    await put("privacy/" + suffix + "index.html", `<main>Publisher ${links("mailto:" + email)}</main>`);
  }
  const readme = `[Download](${store})\n[Install](https://zhaibin2018.github.io/sayso/install)`;
  const check = (overrides = {}) => formalReleaseGaps(root, config, {
    source: structuredClone(config), readme,
    visit: async inspect => inspect("home/en", `<html lang="en"><main id="main-content">${links(store)}</main></html>`),
    ...overrides,
  });
  return { config, put, check };
}

test("the complete local site passes", async t => {
  const { check } = await fixture(t);
  assert.deepEqual(await check(), []);
});

test("missing or inconsistent release evidence blocks the gate", async t => {
  const { config, put, check } = await fixture(t);
  config.appStoreUrl = null;
  config.testFlightUrl = "https://testflight.apple.com/join/Fixture";
  await put("install/index.html", install("en"));
  await put("flash/firmware/sayso-c124-2.3.4.bin", "damaged");
  await put("privacy/en/index.html", "<main>Unrelated</main>");
  await put("support/index.html", "<main>Beta sign-up opens soon</main>");
  await put("zh/index.html", "<main></main>");
  const gaps = (await check()).join("\n");
  for (const label of ["appStoreUrl", "TestFlight", "install", "firmware", "privacy/en", "support/", "zh/index.html missing SaySo App Store download link"]) {
    assert.ok(gaps.includes(label), label);
  }
});

test("an unfilled effective date placeholder blocks the gate on any page", async t => {
  const { put, check } = await fixture(t);
  assert.deepEqual(await check(), []);
  await put("privacy/en/index.html", "<main>Publisher <a href=\"mailto:x\">x</a> Effective date: 公开<wbr>当天</main>");
  assert.match((await check()).join("\n"), /privacy\/en\/index\.html still shows the effective date placeholder/);
  const { check: interactive } = await fixture(t);
  const result = (await interactive({
    visit: async inspect => inspect("privacy/zh", "<html lang=\"zh-CN\"><main id=\"main-content\">生效日期：公开当天</main></html>"),
  })).join("\n");
  assert.match(result, /privacy\/zh still shows the effective date placeholder/);
});

test("an install page for another service version blocks the gate", async t => {
  const { put, check } = await fixture(t);
  await put("install/index.html", install("en") + install("zh", "1.2.2"));
  assert.deepEqual(await check(), ["install page zh missing expected link"]);
});

test("interactive download links and copy are checked after static evidence", async t => {
  const { check } = await fixture(t);
  const result = (await check({
    visit: async inspect => inspect("home/en", "<main>Join the beta on TestFlight</main>"),
  })).join("\n");
  assert.match(result, /home\/en.*TestFlight/);
  assert.match(result, /home\/en.*App Store/);
});
