import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { preparationIsSlow } from "../public/flash/flash-progress.js";
import { requirements } from "../src/requirements.js";
import { flashCopy, diagramAlts, installHelp } from "../public/flash/flash-copy.js";
import { installView } from "../public/flash/flash-art.js";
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
const firmwareVersion = "1.1.1";
const appHash = "db8ec3b3b1292d66a98d88fcd37d4bf980ec1bf035c96a2bc93a437307997aa2";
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
  // From 1.2.0 the image has two program slots and a blank slot choice at 0xf000.
  const twoSlots = release.partitions.some((p) => p.label === "otadata");
  const appOffset = twoSlots ? 0x20000 : 0x10000;
  assert.deepEqual(
    release.parts.map((p) => p.offset),
    twoSlots ? [0, 0x8000, 0xf000, appOffset] : [0, 0x8000, appOffset],
  );
  for (const { offset, bytes: length, sha256 } of release.parts) {
    assert.equal(createHash("sha256").update(bytes.subarray(offset, offset + length)).digest("hex"), sha256);
  }
  assert.equal(release.parts.at(-1).sha256, appHash);
  assert.ok(release.appPartitionFreeBytes > 0);
  assert.deepEqual(bytes.subarray(0x9000, appOffset), Buffer.alloc(appOffset - 0x9000, 255));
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
  assert.equal(release.version, firmwareVersion);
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

test("flash fallbacks match the bilingual step copy, actions and folded help", async () => {
  const read = (file) => readFile(new URL(`../public/flash/${file}`, import.meta.url), "utf8");
  const expectedIntro = {
    en: "Three steps to install the accessory software on your M5Stack AtomS3 Lite (C124). It usually takes 1–2 minutes. The older ATOM Lite won’t work.",
    zh: "三步，给 M5Stack AtomS3 Lite（C124）装好配件程序，通常 1–2 分钟。老款 ATOM Lite 不能用。",
  };
  for (const [index, lang] of ["en", "zh"].entries()) {
    const t = flashCopy[lang];
    assert.equal(t.intro, expectedIntro[lang]);
    const html = await read(lang === "en" ? "index.html" : "zh.html");
    assert.match(html, /<script type="module" src="flash\.js"><\/script>/);
    const fields = [...html.matchAll(/<([\w-]+)\b[^>]* data-copy="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)];
    assert.ok(fields.length > 30);
    const text = markup => markup.replace(/<[^>]+>/g, "").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    for (const [, , key, value] of fields) assert.equal(text(value), t[key], key);
    const troubleshooting = html.match(/<details id="trouble-installing"><summary data-copy="help">[\s\S]*?<\/details>/)?.[0];
    assert.ok(troubleshooting, `${lang}: troubleshooting is folded`);
    assert.deepEqual(
      [...troubleshooting.matchAll(/data-copy="([^"]+)"/g)].map(([, key]) => key),
      ["help", "portHelp", "stuck", "helpBody", "pairRecovery", "pairWithoutOriginal", "official"],
    );
    assert.match(troubleshooting, /<p id="pair-recovery" data-copy="pairRecovery">/);
    // The three steps, each with its picture, in the order they are done; then the button, then the iPhone.
    const visibleOrder = ["stepLabel1", "step1", "step1Body", "stepLabel2", "step2", "step2Body", "stepLabel3", "step3", "choose", "locked", "erase", "after", "done", "assistiveNext"];
    assert.deepEqual([...html.matchAll(/data-copy="([^"]+)"/g)].map(([, key]) => key).filter((key) => visibleOrder.includes(key)), visibleOrder);
    const visible = html.replace(/<details\b[\s\S]*?<\/details>/g, "");
    for (const key of visibleOrder)
      assert.ok(visible.includes(`data-copy="${key}"`), `${lang}: ${key} is not folded`);
    assert.ok(t.handoffBody.includes(t.copyLink));
    assert.ok(requirements[lang].accessory[1].includes(lang === "en"
      ? "If your computer only has USB-A ports, use a USB-A to USB-C data cable for setup."
      : "电脑只有 USB-A 口时，用 USB-A 转 USB-C 的数据线。"));
    assert.ok(t.step1Body.includes(lang === "en" ? "A charge-only cable won’t work" : "只能充电的线不行"));
    assert.equal(dialogCopy[lang].confirmBody, t.confirmCaption);
    assert.ok(dialogCopy[lang].confirmBody.startsWith(lang === "en"
      ? "This erases everything on the accessory, including any pairing."
      : "配件里的旧数据和配对都会清空。"));
    assert.ok(dialogCopy[lang].confirmBody.endsWith(lang === "en" ? "Connect it to your iPhone after it finishes." : "装好以后，再接到 iPhone。"));
    assert.equal(dialogCopy[lang].install, dialogCopy[lang].confirm);
    for (const error of ["noPort", "wrongDevice"]) {
      assert.ok(dialogCopy[lang][error].includes(lang === "en"
        ? "choose the item that appeared when you connected the accessory (usually USB JTAG/serial debug unit)"
        : "选刚接入配件后出现的那一项（通常叫 USB JTAG/serial debug unit）"));
    }
    assert.equal(dialogCopy[lang].ok, lang === "en" ? "OK" : "知道了");
    assert.ok(dialogCopy[lang].slow.endsWith(lang === "en"
      ? "Try another data cable or USB port, then repeat step 2."
      : "换一根数据线，或换一个 USB 口，再重做第 2 步。"));
    assert.ok(dialogCopy[lang].connectionFailed.endsWith(installHelp[lang].serialPort));
    for (const text of [t.helpBody, installHelp[lang].serialPort]) assert.match(text, /Arduino IDE/);
    assert.equal(dialogCopy[lang].checkFailed, t.failed);
    const [safetyIntro, buyLabel, safetyRetry] = dialogCopy[lang].safetyFailed;
    assert.match(safetyIntro, /AtomS3 Lite[ (（]+C124/);
    assert.equal(buyLabel, lang === "en" ? "Where to buy" : "去哪里买配件");
    assert.match(safetyRetry, lang === "en" ? /If it is a C124, repeat step 2/ : /如果是 C124，请重做第 2 步/);
    assert.ok(t.pairRecovery.includes(lang === "en" ? "“This accessory is already paired”" : "“这个配件已被配对”"));
    assert.ok(t.pairRecovery.includes(lang === "en" ? "Remove accessory” in SaySo under Settings > SaySo accessory" : "“设置 → SaySo 配件”点“移除配件”"));
    assert.ok(t.done.startsWith(lang === "en" ? "End sharing in SaySo first." : "先在 SaySo 里结束共享。"));
    assert.ok(t.acceptance.includes(lang === "en" ? "Accessory software version" : "配件程序版本"));
    assert.ok(html.includes(`href="../start/${lang === "en" ? "en/" : ""}#assistive-touch" data-copy="assistiveNext"`));
    assert.doesNotMatch(html, /leave unplugged|先别插|connect the accessory yet|电脑或 iPhone|unplugged from both/i);
    assert.doesNotMatch(html, /<main>[\s\S]*<img\b[\s\S]*<\/main>/);
    const scenes = [...html.matchAll(/data-(?:step|film)="([^"]+)"/g)].map(([, name]) => name);
    assert.deepEqual(scenes, ["connect", "hold", "choose", "phone"]);
    for (const name of [...scenes, "replay"]) assert.ok(diagramAlts[name][index], `${lang}: ${name}`);
    const held = lang === "en" ? "at least 2 seconds" : "2 秒以上";
    for (const copy of [t.step2Body, diagramAlts.hold[index]])
      assert.ok(copy.replaceAll("\u00a0", " ").includes(held), copy);
    const content = text(html);
    assert.ok(content.indexOf(t.step1Body) < content.indexOf(t.step2Body) && content.indexOf(t.step2Body) < content.indexOf(t.choose));
    assert.equal(html.split("PCI Serial Port").length, 2);
    assert.doesNotMatch(html, /Accessor(y|ies) diagram, not a photo|Diagram based on|非照片|官方结构绘制/i);
    assert.ok(html.includes(`<dd id="version">${firmwareVersion}</dd>`));
    assert.ok(html.includes(`<code id="sha256">${RELEASE_SHA256}</code>`));
  }
});

test("the installation picture only shows what the installer reported", () => {
  for (const phase of ["confirm", "preparing", "erasing", "restarting", "finished"]) {
    const view = installView({ phase });
    assert.equal(view.label, "", phase);
    assert.equal(view.fill, 0, phase);
    assert.equal(view.done, phase === "finished" ? 1 : 0, phase);
  }
  for (const phase of ["writing", "verifying"]) {
    assert.equal(installView({ phase, percent: 0 }).label, "0%");
    const view = installView({ phase, percent: 43.9 });
    assert.equal(view.label, "43%");
    assert.equal(view.fill, 43.9);
    assert.equal(view.done, 0);
  }
  for (const error of ["connectionFailed", "wrongDevice", "safetyFailed", "checkFailed", "writeFailed", "verifyFailed"]) {
    const view = installView({ phase: "error", error });
    assert.deepEqual([view.scene, view.label, view.fill, view.done], ["install", "", null, 0], error);
    assert.equal(view.gap > 0, error === "writeFailed", error);
  }
  assert.equal(installView({ phase: "error", error: "noPort" }).scene, "choose");
});

test("the website no longer says pairing works while sharing", async () => {
  const website = new URL("../", import.meta.url);
  for (const folder of ["src/", "public/"]) {
    const files = await readdir(new URL(folder, website), { recursive: true });
    for (const file of files.filter((name) => /\.(?:html|js|jsx|mjs|txt|json)$/.test(name))) {
      const source = await readFile(new URL(folder + file.replaceAll("\\", "/"), website), "utf8");
      const content = source.replace(/<[^>]+>/g, "");
      assert.doesNotMatch(content, /共享中也可以|You can do this while sharing is on/, folder + file);
    }
  }
});
