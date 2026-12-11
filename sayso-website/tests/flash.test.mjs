import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { preparationIsSlow } from "../public/flash/flash-progress.js";
import { flashCopy, diagramAlts, installHelp } from "../public/flash/flash-copy.js";
import { dialogCopy } from "../public/flash/flash-dialog.js";
import {
  verifyBundle,
  canInstall,
  PREVIEW_ONLY,
  INSTALLER_URL,
  INSTALLER_INTEGRITY,
  RELEASE_SHA256,
} from "../public/flash/flash-policy.js";

const folder = new URL("../public/flash/firmware/", import.meta.url);
test("preparation warning waits one minute and clears during writing or completion", () => {
  assert.equal(preparationIsSlow("preparing", 1000, 60999), false);
  assert.equal(preparationIsSlow("preparing", 1000, 61000), true);
  assert.equal(preparationIsSlow("preparing", null, 61000), false);
  for (const state of ["writing", "erasing", "finished", "error"])
    assert.equal(preparationIsSlow(state, 1000, 99999), false);
});
async function bundle() {
  const release = JSON.parse(
    await readFile(new URL("release.json", folder), "utf8"),
  );
  const manifest = JSON.parse(
    await readFile(new URL("manifest.json", folder), "utf8"),
  );
  const bytes = await readFile(new URL(release.file, folder));
  return { release, manifest, bytes };
}
test("actual production firmware hash, manifest, partition limits and erased NVS agree", async () => {
  const { release, manifest, bytes } = await bundle();
  assert.equal(await verifyBundle(manifest, release, bytes), release.sha256);
  assert.equal(release.usb.pid, "0x4004");
  assert.deepEqual(
    release.parts.map((p) => p.offset),
    [0, 0x8000, 0x10000],
  );
  for (const { offset, bytes: length, sha256 } of release.parts) {
    assert.equal(createHash("sha256").update(bytes.subarray(offset, offset + length)).digest("hex"), sha256);
  }
  assert.equal(release.parts[2].sha256, "db8ec3b3b1292d66a98d88fcd37d4bf980ec1bf035c96a2bc93a437307997aa2");
  assert.ok(release.appPartitionFreeBytes > 0);
  assert.deepEqual(bytes.subarray(0x9000, 0x10000), Buffer.alloc(0x7000, 255));
  assert.deepEqual(
    (await readdir(folder)).sort(),
    [release.file, "manifest.json", "release.json"].sort(),
  );
});
test("a changed firmware byte is rejected", async () => {
  const { release, manifest, bytes } = await bundle();
  bytes[bytes.length - 1] ^= 1;
  await assert.rejects(
    verifyBundle(manifest, release, bytes),
    /SHA256_MISMATCH/,
  );
});
test("wrong chip, offset, filename, size or identity payload fails closed", async () => {
  const { release, manifest, bytes } = await bundle();
  for (const mutate of [
    (m) => (m.builds[0].chipFamily = "ESP32"),
    (m) => (m.builds[0].parts[0].offset = 4096),
    (m) => (m.builds[0].parts[0].path = "https://other.example/firmware.bin"),
    (m) => (m.version = "other"),
  ]) {
    const changed = structuredClone(manifest);
    mutate(changed);
    await assert.rejects(
      verifyBundle(changed, release, bytes),
      /MANIFEST_MISMATCH/,
    );
  }
  for (const changes of [
    { file: "../private.bin" },
    { bytes: bytes.length + 1 },
    { identityIncluded: true },
    { nvsErasedPadding: false },
  ])
    await assert.rejects(
      verifyBundle(manifest, { ...release, ...changes }, bytes),
      /MANIFEST_MISMATCH/,
    );
});
test("D144 only the production release and complete feature set can install", async () => {
  const { release } = await bundle();
  const ready = {
    secure: true,
    serial: true,
    verified: true,
    installerLoaded: true,
  };
  assert.equal(PREVIEW_ONLY, false);
  assert.equal(release.version, "1.1.1");
  assert.equal(release.channel, "release");
  assert.deepEqual(release.missingFeatures, []);
  assert.equal(canInstall(release, ready), true);
  for (const field of Object.keys(ready))
    assert.equal(canInstall(release, { ...ready, [field]: false }), false);
  for (const change of [
    { channel: "internal" },
    { releaseReady: false },
    {
      features: release.features.filter(
        (f) => f !== "cancel_current_operation",
      ),
    },
  ])
    assert.equal(canInstall({ ...release, ...change }, ready), false);
});
test("installer pins the local tool bundle and only requests a port from a click handler", async () => {
  assert.equal(
    INSTALLER_URL,
    "./vendor/esptool-js-0.7.1.bundle.js",
  );
  const url = new URL(INSTALLER_URL, new URL("../public/flash/", import.meta.url));
  const toolBytes = await readFile(url);
  assert.equal(`sha256-${createHash("sha256").update(toolBytes).digest("base64")}`, INSTALLER_INTEGRITY);
  const tool = await import(url.href);
  assert.equal(typeof tool.ESPLoader, "function");
  assert.equal(typeof tool.Transport, "function");
  assert.equal(tool.md5.ArrayBuffer.hash(new ArrayBuffer(0)), "d41d8cd98f00b204e9800998ecf8427e");
  const stub = await tool.getStubJsonByChipName("ESP32-S3");
  assert.ok(stub.decodedText.length && stub.decodedData.length);
  const script = await readFile(
    new URL("../public/flash/flash.js", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(script, /getPorts\s*\(/);
  assert.equal((script.match(/requestPort\s*\(/g) || []).length, 1);
  assert.doesNotMatch(script, /esp-web-install-button|ewt-install-dialog/);
  const html = await readFile(
    new URL("../public/flash/index.html", import.meta.url),
    "utf8",
  );
  assert.match(html, /id="locked-install"[^>]*disabled/);
  assert.match(
    html,
    /https:\/\/docs.m5stack.com\/(?:en|zh_CN)\/core\/AtomS3-Lite/,
  );
  assert.doesNotMatch(html, /docs\.espressif\.com/);
});

test("flash fallbacks match the bilingual step copy, actions and diagram labels", async () => {
  const read = (file) => readFile(new URL(`../public/flash/${file}`, import.meta.url), "utf8");
  const expectedIntro = {
    en: "SaySo uses an M5Stack AtomS3 Lite accessory (model C124, not the older ATOM Lite) that you buy separately. Follow the three steps below to install the SaySo accessory software on it. Installation usually takes 1–2 minutes.",
    zh: "SaySo 用的配件是另外购买的 M5Stack AtomS3 Lite（型号 C124，不是老款 ATOM Lite）。按下面三步给配件装上 SaySo 配件软件，通常需要 1–2 分钟。",
  };
  for (const [index, lang] of ["en", "zh"].entries()) {
    const t = flashCopy[lang];
    assert.equal(t.intro, expectedIntro[lang]);
    const html = await read(lang === "en" ? "index.html" : "zh.html");
    assert.match(html, /<script type="module" src="flash\.js"><\/script>/);
    const fields = [...html.matchAll(/<([\w-]+)\b[^>]* data-copy="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)];
    assert.ok(fields.length > 30);
    const text = markup => markup.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&");
    for (const [, , key, value] of fields) assert.equal(text(value), t[key], key);
    const troubleshooting = html.match(/<details open id="trouble-installing"><summary data-copy="help">[\s\S]*?<\/details>/)?.[0];
    assert.ok(troubleshooting, `${lang}: troubleshooting is open by default`);
    assert.deepEqual(
      [...troubleshooting.matchAll(/data-copy="([^"]+)"/g)].map(([, key]) => key),
      ["help", "slow", "stuck", "helpBody", "failedInstall", "official"],
    );
    assert.ok(t.handoffBody.includes(t.copyLink));
    assert.ok(t.cable.includes(lang === "en"
      ? "One end must be USB-C for the accessory; the other end must fit your computer."
      : "配件一端是 USB-C，另一端要能插进你的电脑。"));
    assert.ok(t.cable.endsWith(installHelp[lang].waitForInstallation));
    assert.equal(dialogCopy[lang].confirmBody, t.confirmCaption);
    assert.ok(dialogCopy[lang].confirmBody.startsWith(lang === "en"
      ? "Installing the accessory software erases all data on this accessory."
      : "安装配件软件会清空此配件的所有数据。"));
    assert.ok(dialogCopy[lang].confirmBody.endsWith(lang === "en" ? "Connect the accessory to your iPhone after it finishes." : "安装完成后，再把配件接到 iPhone。"));
    assert.equal(dialogCopy[lang].install, dialogCopy[lang].confirm);
    for (const error of ["noPort", "wrongDevice"]) {
      assert.ok(dialogCopy[lang][error].includes(lang === "en"
        ? "choose the item that appeared when you connected the accessory (usually USB JTAG/serial debug unit)"
        : "选刚接入配件后出现的那一项（通常叫 USB JTAG/serial debug unit）"));
    }
    assert.equal(dialogCopy[lang].ok, lang === "en" ? "OK" : "知道了");
    assert.ok(dialogCopy[lang].slow.endsWith(t.slow));
    assert.ok(dialogCopy[lang].connectionFailed.endsWith(t.helpBody));
    assert.equal(dialogCopy[lang].checkFailed, t.failed);
    const [safetyIntro, buyLabel, safetyRetry] = dialogCopy[lang].safetyFailed;
    assert.match(safetyIntro, /AtomS3 Lite[ (（]+C124/);
    assert.equal(buyLabel, lang === "en" ? "Where to buy" : "去哪里买配件");
    assert.match(safetyRetry, lang === "en" ? /If it is a C124, repeat step 2/ : /如果是 C124，请重做第 2 步/);
    assert.ok(t.pairRecovery.includes(lang === "en" ? "Paired with another iPhone" : "配件已和另一台 iPhone 配对"));
    assert.equal(t.pairAfterReset, lang === "en"
      ? "If SaySo asks “Accessory was reset. Pair again?”, tap “Pair again”."
      : "如果 SaySo 提示“配件已经重置，要重新配对吗？”，请点“重新配对”。");
    assert.ok(t.acceptance.includes(lang === "en" ? "Accessory software version" : "配件程序版本"));
    assert.match(html, /href="\.\.\/#\/start\?section=assistive-touch" data-copy="assistiveNext"/);
    assert.doesNotMatch(html + await read(`images/prepare-${lang}.svg`), /leave unplugged|先别插线|电脑或 iPhone|unplugged from both/i);
    assert.ok(html.includes(`alt="${diagramAlts.prepare[index]}"`));
    assert.ok(html.includes(`src="images/pair-iphone-${lang}.svg" width="720" height="320" loading="lazy" alt="${diagramAlts["pair-iphone"][index]}"`));
    const content = text(html);
    assert.ok(content.indexOf(t.modeConnect) < content.indexOf(t.modeHold) && content.indexOf(t.modeHold) < content.indexOf(t.modeReady));
    assert.equal(html.split("PCI Serial Port").length, 2);
    assert.doesNotMatch(html, /Accessor(y|ies) diagram, not a photo|Diagram based on|非照片|官方结构绘制/i);
    assert.ok(html.includes('<dd id="version">1.1.1</dd>'));
    assert.ok(html.includes(`<code id="sha256">${RELEASE_SHA256}</code>`));
  }
});

test("prepare illustrations match the approved T181 source files", async () => {
  // Keep standalone website checkouts testable when the main design worktree is absent.
  const designHashes = {
    en: "9e0eb0ab06c95fb3da3caec04557256f110e410061c8fb2b1345494e402b48b4",
    zh: "b4c216103b57662fe38c79863a269c966a45c6124e8052b5224a94d12b004e05",
  };
  for (const [lang, expectedHash] of Object.entries(designHashes)) {
    const filename = `prepare-${lang}.svg`;
    const asset = await readFile(new URL(`../public/flash/images/${filename}`, import.meta.url));
    const design = await readFile(new URL(`../../../../docs/design/prepare-20261208/${filename}`, import.meta.url))
      .catch(error => {
        if (error.code !== "ENOENT") throw error;
        return null;
      });
    if (design) assert.deepEqual(asset, design, filename);
    const canonical = asset.toString("utf8").replaceAll("\r\n", "\n");
    assert.equal(createHash("sha256").update(canonical).digest("hex"), expectedHash, filename);
  }
});

test("pairing illustrations match the approved design byte for byte", async () => {
  // Check the exact source hashes when the website is checked out on its own.
  const designHashes = {
    en: "902ff287c8dde91c076fc74bf8644d93b90d8ccfdf5c851b703eb9d7b1182c6e",
    zh: "a7fd3f803b57ddeeccfeead81028cc2074b1be44c633ca392e392adde29ee2d7",
  };
  for (const [lang, expectedHash] of Object.entries(designHashes)) {
    const filename = `pair-iphone-${lang}.svg`;
    const asset = await readFile(new URL(`../public/flash/images/${filename}`, import.meta.url));
    const design = await readFile(new URL(`../../../../docs/design/pair-iphone-20261208/${filename}`, import.meta.url))
      .catch(error => {
        if (error.code !== "ENOENT") throw error;
        return null;
      });
    if (design) assert.deepEqual(asset, design, filename);
    assert.equal(createHash("sha256").update(asset).digest("hex"), expectedHash, filename);
  }
});
