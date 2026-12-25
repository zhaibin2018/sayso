import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { flashDevice } from "../public/flash/flash-device.js";
import { languageFrom } from "../public/language.js";
import { assertSecurity as assertInstallerSecurity } from "../sayso-install/src/lib/policy.js";
import { preferredLanguage } from "../sayso-install/src/site-links.js";
import { dialogCopy } from "../public/flash/flash-dialog.js";
const root = new URL("../public/flash/firmware/", import.meta.url);
const md5 = (bytes) => createHash("md5").update(bytes).digest();
async function bundle() {
  const release = JSON.parse(await readFile(new URL("release.json", root)));
  const manifest = JSON.parse(await readFile(new URL("manifest.json", root)));
  const bytes = new Uint8Array(await readFile(new URL(release.file, root)))
    .buffer;
  return { release, manifest, bytes };
}
function fake(bundle, options = {}) {
  const calls = [],
    safe = {
      chipId: 9,
      flags: 0,
      flashCryptCnt: 0,
      keyPurposes: [0, 0, 0, 0, 0, 0],
    };
  let reads = 0;
  let securityReads = 0;
  let spiAttached = false;
  let flash;
  const tool = {
    Transport: class {
      constructor() {
        calls.push("transport");
      }
      async disconnect() {
        calls.push("disconnect");
        if (options.disconnectedOnReset) throw Error("already disconnected");
      }
    },
    ESPLoader: class {
      chip = {
        CHIP_NAME: options.chip || "ESP32-S3",
        postConnect: async () => calls.push("postConnect"),
        readMac: async () => {
          calls.push("readMac");
          return options.changed && reads++ ? "other" : "identity";
        },
      };
      async detectChip(mode, attempts) {
        assert.equal(mode, "no_reset");
        assert.equal(attempts, 2);
        calls.push("detectChip");
      }
      async getSecurityInfo(useCache) {
        assert.equal(useCache, false);
        calls.push("getSecurityInfo");
        if (securityReads++ === 1 && options.recheckSecurity)
          return options.recheckSecurity;
        return options.security || safe;
      }
      async flashSpiAttach(pins) {
        assert.equal(pins, 0);
        calls.push("flashSpiAttach");
        await Promise.resolve();
        spiAttached = !options.attachIneffective;
      }
      async readFlashId() {
        const id = spiAttached ? 0x174020 : 0xffffff;
        calls.push(["readFlashId", id]);
        return id;
      }
      async detectFlashSize() {
        calls.push("detectFlashSize");
        if ((await this.readFlashId()) !== 0x174020) return undefined;
        return options.size || "8MB";
      }
      async runStub() {
        calls.push("stub");
      }
      async eraseFlash() {
        calls.push("erase");
      }
      async writeFlash(config) {
        calls.push("write");
        assert.equal(config.fileArray[0].address, 0);
        assert.deepEqual(
          config.fileArray[0].data,
          new Uint8Array(bundle.bytes),
        );
        assert.equal(config.eraseAll, false);
        assert.equal(config.flashSize, "keep");
        assert.equal(config.flashMode, "keep");
        assert.equal(config.flashFreq, "keep");
        if (options.writeError) throw Error("write");
        flash = new Uint8Array(config.fileArray[0].data);
        if (options.badWrite) flash[0] ^= 1;
        config.reportProgress(0, 46, 100);
      }
      async flashMd5sum(address, size) {
        calls.push("check");
        assert.equal(address, 0);
        return md5(flash.subarray(0, size)).toString("hex");
      }
      async after() {
        calls.push("restart");
      }
    },
    md5: { ArrayBuffer: { hash: (buffer) => md5(new Uint8Array(buffer)).toString("hex") } },
  };
  return { tool, calls };
}
test("primary browser language and explicit preference agree across website installers", () => {
  for (const langs of [
    ["zh-Hans"],
    ["zh-SG"],
    ["zh-CN"],
    ["zh-TW"],
    ["en-SG", "zh"],
    ["en-US"],
    ["fr", "zh"],
    [],
  ]) {
    for (const saved of [null, "invalid", "zh", "en"])
      assert.equal(languageFrom(saved, langs), preferredLanguage(saved, langs));
  }
  assert.equal(languageFrom(null, ["zh-SG"]), "zh");
  assert.equal(languageFrom(null, ["fr", "zh-CN"]), "en");
  assert.deepEqual(
    Object.keys(dialogCopy.zh).sort(),
    Object.keys(dialogCopy.en).sort(),
  );
});
test("verified bytes pass ordered ROM checks including SPI attach before erase, write and check", async () => {
  const b = await bundle(),
    { tool, calls } = fake(b),
    states = [];
  await flashDevice({}, b, tool, (s) => states.push(s));
  assert.deepEqual(calls, [
    "transport",
    "detectChip",
    "getSecurityInfo",
    "postConnect",
    "flashSpiAttach",
    "detectFlashSize",
    ["readFlashId", 0x174020],
    "readMac",
    "getSecurityInfo",
    "readMac",
    "detectFlashSize",
    ["readFlashId", 0x174020],
    "stub",
    "erase",
    "write",
    "check",
    "restart",
    "disconnect",
  ]);
  assert.deepEqual(
    states.map((s) => s.phase),
    ["preparing", "erasing", "writing", "writing", "verifying", "restarting"],
  );
  assert.equal(states[3].percent, 46);
});
test("flash page rejects an unattached SPI flash before starting the stub", async () => {
  const b = await bundle();
  const { tool, calls } = fake(b, { attachIneffective: true });
  await assert.rejects(flashDevice({}, b, tool, () => {}), {
    message: "wrongDevice",
  });
  assert.deepEqual(calls, [
    "transport",
    "detectChip",
    "getSecurityInfo",
    "postConnect",
    "flashSpiAttach",
    "detectFlashSize",
    ["readFlashId", 0xffffff],
    "disconnect",
  ]);
});
test("flash page and signed installer agree on C124 ROM security info", async () => {
  const b = await bundle();
  const boardSecurity = {
    flags: 0,
    flashCryptCnt: 0,
    keyPurposes: [0, 0, 0, 0, 0, 0, 12],
    chipId: 9,
  };
  assert.doesNotThrow(() => assertInstallerSecurity(boardSecurity));
  const { tool, calls } = fake(b, { security: boardSecurity });
  await flashDevice({}, b, tool, () => {});
  assert.ok(calls.includes("check") && calls.includes("restart"));

  const provisionedKeys = [
    [8, 0, 0, 0, 0, 0, 12],
    [0, 8, 0, 0, 0, 0, 12],
    [0, 0, 8, 0, 0, 0, 0],
    [0, 0, 0, 8, 0, 0, 12],
    [0, 0, 0, 0, 8, 0, 12],
    [0, 0, 0, 0, 0, 9, 12],
  ];
  const invalidCases = [
    ...provisionedKeys.map((keyPurposes, index) => [
      `KEY${index}`,
      { ...boardSecurity, keyPurposes },
    ]),
    ["short key purposes", { ...boardSecurity, keyPurposes: [0, 0, 0, 0, 0] }],
    ["flags", { ...boardSecurity, flags: 1 }],
    ["flash crypt count", { ...boardSecurity, flashCryptCnt: 1 }],
    ["chip ID", { ...boardSecurity, chipId: 0 }],
  ];
  for (const [name, info] of invalidCases) {
    assert.throws(
      () => assertInstallerSecurity(info),
      { message: "security-state" },
      name,
    );
    for (const options of [
      { security: info },
      { security: boardSecurity, recheckSecurity: info },
    ]) {
      const { tool, calls } = fake(b, options);
      await assert.rejects(
        flashDevice({}, b, tool, () => {}),
        { message: "safetyFailed" },
        name,
      );
      assert.deepEqual(calls.slice(-2), ["getSecurityInfo", "disconnect"], name);
      assert.ok(!calls.includes("stub"), name);
    }
  }
});
test("tampered bytes and unauthorized release fail before any port is opened", async () => {
  for (const kind of ["bytes", "release"]) {
    const b = await bundle();
    if (kind === "bytes") new Uint8Array(b.bytes)[0] ^= 1;
    else b.release.channel = "internal";
    const { tool, calls } = fake(b);
    await assert.rejects(flashDevice({}, b, tool, () => {}));
    assert.deepEqual(calls, []);
  }
});
test("unsupported chip, flash size, changed identity and provisioned security cannot erase or write", async () => {
  for (const options of [
    { chip: "ESP32" },
    { size: "4MB" },
    { changed: true },
    { security: { chipId: 9, flags: 1 } },
  ]) {
    const b = await bundle(),
      { tool, calls } = fake(b, options);
    await assert.rejects(
      flashDevice({}, b, tool, () => {}),
      /wrongDevice|safetyFailed/,
    );
    assert.ok(!calls.includes("erase") && !calls.includes("write"));
    assert.equal(calls.at(-1), "disconnect");
  }
});
test("write failure and wrong flash contents close transport and cannot report completion", async () => {
  for (const [options, message] of [
    [{ writeError: true }, "write"],
    [{ badWrite: true }, "verifyFailed"],
  ]) {
    const b = await bundle(),
      { tool, calls } = fake(b, options);
    await assert.rejects(flashDevice({}, b, tool, () => {}), { message });
    assert.equal(calls.at(-1), "disconnect");
    assert.ok(!calls.includes("restart"));
  }
});
test("verified USB reset disconnect is successful; the check is still required", async () => {
  const b = await bundle(),
    { tool, calls } = fake(b, { disconnectedOnReset: true });
  await flashDevice({}, b, tool, () => {});
  assert.ok(calls.includes("check") && calls.includes("restart"));
  assert.equal(calls.at(-1), "disconnect");
});

// An ESP32-S3 on a serial port, as the published installer library sees it.
// Like the real stub, it waits for each READ_FLASH block to be acknowledged and never resends.
function serialAccessory({ loseEndOfBlock, damage, wrongMd5, silentMd5 } = {}) {
  const END = 0xc0, ESC = 0xdb;
  const u32 = (value) => { const b = Buffer.alloc(4); b.writeUInt32LE(value >>> 0); return b; };
  const frame = (bytes) => Buffer.from([END, ...[...bytes].flatMap((v) => v === END ? [ESC, 0xdc] : v === ESC ? [ESC, 0xdd] : [v]), END]);
  const unframe = (bytes) => {
    const out = [];
    for (let i = 1; i < bytes.length - 1; i++) out.push(bytes[i] !== ESC ? bytes[i] : bytes[++i] === 0xdc ? END : ESC);
    return Buffer.from(out);
  };
  const flash = Buffer.alloc(8 << 20, 0xff);
  let output, address, packed, stub = false, reading;
  const send = (bytes) => output.enqueue(new Uint8Array(bytes));
  const reply = (op, data = [], value = 0) => send(frame(Buffer.concat([Buffer.from([1, op, data.length + 2, 0]), u32(value), Buffer.from(data), Buffer.alloc(stub ? 2 : 4)])));
  const sendBlock = () => {
    if (reading.sent === reading.size) return send(frame(md5(flash.subarray(0, reading.size))));
    const start = reading.sent;
    reading.sent = Math.min(start + 4096, reading.size);
    const bytes = frame(flash.subarray(start, reading.sent));
    send(start / 4096 === loseEndOfBlock ? bytes.subarray(0, -1) : bytes);
  };
  const run = (op, data) => {
    if (op === 0x08) for (let i = 0; i < 8; i++) reply(op, [], 1);
    else if (op === 0x14) reply(op, Buffer.concat([Buffer.alloc(12), u32(9), u32(0)]));
    // Registers: the SPI data register holds an 8 MB flash ID; the rest read as zero.
    else if (op === 0x0a) reply(op, [], data.readUInt32LE(0) === 0x60002058 ? 0x174020 : 0);
    else if (op === 0x06) { reply(op); stub = true; send(frame(Buffer.from("OHAI"))); }
    else if (op === 0xd0) { flash.fill(0xff); reply(op); }
    else if (op === 0x10) { address = data.readUInt32LE(12); packed = []; reply(op); }
    else if (op === 0x11) { packed.push(data.subarray(16)); reply(op); }
    else if (op === 0x12) {
      inflateSync(Buffer.concat(packed)).copy(flash, address);
      if (damage !== undefined) flash[damage] ^= 1;
      reply(op);
    } else if (op === 0x13) {
      const sum = md5(flash.subarray(data.readUInt32LE(0), data.readUInt32LE(0) + data.readUInt32LE(4)));
      if (wrongMd5) sum[15] ^= 1;
      if (!silentMd5) reply(op, sum);
    } else if (op === 0xd2) { reading = { sent: 0, size: data.readUInt32LE(4) }; reply(op); sendBlock(); }
    else reply(op);
  };
  return {
    flash,
    getInfo: () => ({ usbVendorId: 0x303a, usbProductId: 0x1001 }),
    async open() {
      this.readable = new ReadableStream({ start(controller) { output = controller; } });
      this.writable = new WritableStream({
        write(bytes) {
          const packet = unframe(bytes);
          if (packet.length === 4) sendBlock();
          else run(packet[1], packet.subarray(8));
        },
      });
    },
    async close() { this.readable = this.writable = null; },
    async setSignals() {},
  };
}
const library = import("../public/flash/vendor/esptool-js-0.7.1.bundle.js");
// Reading everything back once stopped at 91% with the published library, then failed after 100 seconds.
test("bytes lost while reading back cannot stop an installation that was written correctly", { timeout: 60000 }, async () => {
  const b = await bundle(),
    port = serialAccessory({ loseEndOfBlock: 177 }),
    states = [];
  await flashDevice(port, b, await library, (s) => states.push(s.phase));
  assert.deepEqual(port.flash.subarray(0, b.bytes.byteLength), Buffer.from(b.bytes));
  assert.deepEqual([...new Set(states)], ["preparing", "erasing", "writing", "verifying", "restarting"]);
});
test("one wrong byte, or a wrong answer from the accessory, says the check didn’t pass", { timeout: 60000 }, async () => {
  const b = await bundle();
  for (const options of [{ damage: 0 }, { damage: 0x9000 }, { damage: b.bytes.byteLength - 1 }, { wrongMd5: true }])
    await assert.rejects(flashDevice(serialAccessory(options), b, await library, () => {}), { message: "verifyFailed" });
});
test("an accessory that never answers the check ends the installation within ten seconds", { timeout: 60000 }, async () => {
  const b = await bundle();
  let checking;
  await assert.rejects(
    flashDevice(serialAccessory({ silentMd5: true }), b, await library, (s) => { if (s.phase === "verifying") checking ??= Date.now(); }),
    { message: "verifyFailed" },
  );
  assert.ok(Date.now() - checking < 10000);
});
