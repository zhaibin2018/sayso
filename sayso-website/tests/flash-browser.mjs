import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import test from "node:test";
import { diagramAlts, flashCopy } from "../public/flash/flash-copy.js";
import { dialogCopy } from "../public/flash/flash-dialog.js";

// Run against npm run preview:integrated:
// node tests/flash-browser.mjs http://127.0.0.1:4320/sayso/ [screenshot-directory]
//
// Everything the page does is the shipped code: file checks, installer loading, flashDevice(), the
// window and the drawings. Without an accessory, two things are replaced, only in this browser:
//   1. navigator.serial: requestPort() returns an empty object, or rejects as if nothing was chosen.
//   2. ESPLoader and Transport from the installer bundle: they answer as an AtomS3 Lite and wait for
//      installer.next() before finishing each stage. The real bundle is still downloaded and verified.
// So real USB timing, the browser's own port window and a real accessory are not covered here.
const base = new URL(process.argv[2]);
assert.equal(base.origin, `http://127.0.0.1:${base.port}`);
const output = process.argv[3];
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.SAYSO_PLAYWRIGHT || "playwright");

const browser = await chromium.launch({ channel: "chrome" });
test.after(() => browser.close());
if (output) await mkdir(output, { recursive: true });

function fakeAccessory({ serial, choose }) {
  for (let target = navigator; target; target = Object.getPrototypeOf(target))
    Reflect.deleteProperty(target, "serial");
  window.serialRequests = 0;
  if (!serial) return;
  Object.defineProperty(navigator, "serial", {
    value: {
      async requestPort() {
        window.serialRequests++;
        if (!choose) throw new DOMException("No port selected by the user.", "NotFoundError");
        return {};
      },
    },
  });
  let release;
  const stage = (name) => new Promise((resolve, reject) => {
    installer.stage = name;
    release = { resolve, reject };
  });
  const installer = (window.installer = {
    next: () => release.resolve(),
    unplug: () => release.reject(Error("device lost")),
  });
  let written;
  installer.Transport = class { async disconnect() {} };
  installer.ESPLoader = class {
    chip = { CHIP_NAME: "ESP32-S3", readMac: async () => "identity" };
    detectChip() { return stage("preparing"); }
    async getSecurityInfo() { return { chipId: 9, flags: 0, flashCryptCnt: 0, keyPurposes: [0, 0, 0, 0, 0, 0] }; }
    async flashSpiAttach() {}
    async detectFlashSize() { return "8MB"; }
    async runStub() {}
    eraseFlash() { return stage("erasing"); }
    async writeFlash({ fileArray, reportProgress }) {
      written = fileArray[0].data;
      reportProgress(0, 43, 100);
      await stage("writing");
      reportProgress(0, 100, 100);
    }
    async flashMd5sum() {
      await stage("verifying");
      return installer.md5.ArrayBuffer.hash(written.slice().buffer);
    }
    after() { return stage("restarting"); }
  };
  const createObjectURL = URL.createObjectURL;
  URL.createObjectURL = (blob) => {
    const real = createObjectURL.call(URL, blob);
    if (blob.type !== "text/javascript") return real;
    const source = `import { md5 } from "${real}"; window.installer.md5 = md5; export * from "${real}"; export const { ESPLoader, Transport } = window.installer;`;
    return createObjectURL.call(URL, new Blob([source], { type: "text/javascript" }));
  };
}

// Every change to a drawing throws while window.breakDrawings is set.
function breakableDrawings(broken) {
  window.breakDrawings = broken;
  window.brokenDrawings = new Set();
  const setAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (...attribute) {
    const place = window.breakDrawings && this.closest("svg") && (this.closest(".dialog-figure") ? "window" : this.closest(".film") && "page");
    if (!place) return setAttribute.apply(this, attribute);
    window.brokenDrawings.add(place);
    throw Error("drawing failed");
  };
}

async function open({ lang = "en", serial = true, choose = true, brokenDrawings = false, hash = "", motion = "reduce", javaScriptEnabled = true, computer = serial, width = computer ? 1440 : 390, height = computer ? 900 : 844 }, check) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: "en-US",
    isMobile: !computer,
    hasTouch: !computer,
    reducedMotion: motion,
    serviceWorkers: "block",
    javaScriptEnabled,
  });
  try {
    const outside = [], errors = [];
    await context.addInitScript(fakeAccessory, { serial, choose });
    await context.addInitScript(breakableDrawings, brokenDrawings);
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === base.origin) return route.continue();
      outside.push(url.href);
      return route.abort();
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    const path = lang === "en" ? "flash/" : javaScriptEnabled ? "flash/?lang=zh" : "flash/zh.html";
    assert.equal((await page.goto(new URL(path + hash, base).href)).status(), 200);
    if (javaScriptEnabled) {
      await page.waitForFunction(() => document.querySelector("#verification").dataset.state === "verified");
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
    }
    await check(page);
    assert.deepEqual(outside, []);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
const text = (page, key) => page.locator(`[data-copy="${key}"]`).textContent();
const drawing = (locator) => locator.locator("svg").first().evaluate((svg) => svg.innerHTML);
// Same scene, same picture: generated ids differ between two copies of a drawing.
const picture = async (locator) => (await drawing(locator)).replace(/figure-\d+/g, "figure");
async function settled(page, locator) {
  const deadline = Date.now() + 12_000; // The longest drawing takes about 5 seconds.
  let before = await picture(locator);
  // A drawing may stand still for 0.6 seconds before it moves, and longer on a busy computer.
  for (let still = 0; still < 15;) {
    assert.ok(Date.now() < deadline, "the drawing stops");
    await page.waitForTimeout(100);
    const now = await picture(locator);
    still = now === before ? still + 1 : 0;
    before = now;
  }
  return before;
}

for (const [mode, serial] of [["mobile", false], ["desktop", true]]) {
  for (const lang of ["en", "zh"]) {
    test(`${mode} ${lang} shows the complete installation preview`, () => open({ lang, serial }, async (page) => {
      const index = lang === "en" ? 0 : 1;
      assert.equal(await page.evaluate(() => "serial" in navigator), serial);
      for (const key of ["intro", "stepLabel1", "step1", "step1Body", "stepLabel2", "step2", "step2Body", "stepLabel3", "step3", "choose", "erase", "after", "done", "assistiveNext"]) {
        assert.equal(await text(page, key), flashCopy[lang][key]);
        assert.equal(await page.locator(`[data-copy="${key}"]`).isVisible(), true, key);
      }
      assert.equal(await page.locator("#install-area button").isVisible(), serial);
      assert.equal(await page.locator("#browser-status").isVisible(), false);
      // Only a failed check is worth a line.
      assert.equal(await page.locator("#verification").isVisible(), false);
      if (serial) assert.equal(await page.locator("#install-area button").textContent(), flashCopy[lang].install);
      assert.equal(await page.locator("#handoff").isVisible(), !serial);
      const folds = page.locator("main details");
      assert.equal(await folds.count(), 2);
      for (const fold of await folds.all()) {
        assert.equal(await fold.locator("p").last().isVisible(), false);
        await fold.locator("summary").click();
        for (const item of await fold.locator("p").all()) assert.equal(await item.isVisible(), true);
      }
      const films = page.locator(".film");
      assert.equal(await films.count(), 4);
      for (const film of await films.all()) {
        const name = await film.getAttribute("data-film");
        const label = await film.getAttribute("aria-label");
        assert.ok(label.startsWith(diagramAlts[name][index]) && label.endsWith(diagramAlts.replay[index]), label);
        const box = await film.boundingBox();
        assert.ok(box.width > 200 && box.width <= 600);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.equal(await page.evaluate(() => window.serialRequests), 0);
      if (output) await page.screenshot({ path: join(output, `flash-${lang}-${mode}.png`), fullPage: true });
    }));
  }
}

test("each step plays its own drawing once and a click replays it", () => open({ motion: "no-preference" }, async (page) => {
  for (const name of ["connect", "hold", "choose"]) {
    const film = page.locator(`[data-film="${name}"]`);
    assert.ok((await film.getAttribute("aria-label")).startsWith(diagramAlts[name][0]));
    const last = await settled(page, film);
    await film.click();
    assert.notEqual(await picture(film), last, `${name} starts again`);
    assert.equal(await settled(page, film), last, `${name} stops on the same picture`);
  }
}));

test("step 2 lights the side key in both sizes at once and never the front key", () => open({ motion: "no-preference" }, async (page) => {
  const film = page.locator('[data-film="hold"]');
  await settled(page, film);
  await film.click();
  const read = () => film.evaluate((element) => {
    const opacity = (name) => element.querySelector(`[data-n="${name}"]`).getAttribute("opacity");
    const front = [...element.querySelectorAll('path[d^="M-24 -31"], path[d="M0 -7v14"]')];
    return { light: [opacity("glow"), opacity("small-glow")], front: front.map((part) => part.outerHTML).join("") };
  });
  const { front } = await read();
  assert.equal(front.split("<path").length - 1, 4); // Key and light, in both sizes.
  const seen = [];
  for (let i = 0; i < 60; i++) {
    const now = await read();
    assert.equal(now.front, front);
    assert.equal(now.light[0], now.light[1]);
    seen.push(Number(now.light[0]));
    await page.waitForTimeout(80);
  }
  assert.ok(seen.includes(1), "the light comes on");
  assert.equal(seen.at(-1), 0, "the light goes off");
}));

test("in step 3 the new item stays inside the screen in every frame", () => open({ motion: "no-preference" }, async (page) => {
  const choose = page.locator('[data-film="choose"]');
  await settled(page, choose);
  await choose.click();
  const frames = await choose.evaluate(async (film) => {
    const row = film.querySelector('[data-n="row"]');
    const screen = film.querySelector('rect[rx="9"]').getBoundingClientRect();
    const frames = [];
    for (const start = performance.now(); performance.now() - start < 2000;) {
      const { left, right } = row.getBoundingClientRect();
      frames.push({ shown: Number(row.getAttribute("opacity")), left: left - screen.left, right: screen.right - right });
      await new Promise(requestAnimationFrame);
    }
    return frames;
  });
  assert.ok(frames.some(({ shown }) => shown === 0) && frames.filter(({ shown }) => shown > 0 && shown < 1).length > 10);
  for (const { left, right } of frames) assert.ok(left > 0 && right > 0, `${left} ${right}`);
}));

test("step 2 keeps “2 seconds” and “2 秒以上” on one line and clear of the picture", async () => {
  for (const lang of ["en", "zh"]) for (const width of [320, 402, 1440]) for (const scale of [1, 2])
    await open({ lang, serial: width === 1440, width }, async (page) => {
      const step = page.locator('.steps3 li:has([data-film="hold"])');
      const texts = step.locator('[data-copy="step2"], [data-copy="step2Body"]');
      await step.evaluate((step, scale) => {
        for (const text of step.querySelectorAll("h2, p"))
          text.style.fontSize = `${parseFloat(getComputedStyle(text).fontSize) * scale}px`;
      }, scale);
      const lines = await step.locator('[data-copy="step2Body"]').evaluateAll((texts) => texts.map((text) => {
        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
        const letters = [];
        while (walker.nextNode())
          for (let i = 0; i < walker.currentNode.data.length; i++) letters.push([walker.currentNode, i]);
        const start = letters.map(([node, i]) => node.data[i]).join("").search(/2\s(?:seconds|秒以上)/);
        const length = document.documentElement.lang === "en" ? 9 : 5;
        const tops = letters.slice(start, start + length).map(([node, i]) => {
          const range = document.createRange();
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          return Math.round(range.getBoundingClientRect().top);
        });
        return start < 0 ? 0 : new Set(tops).size;
      }));
      assert.deepEqual(lines, [1], `${lang} ${width} ×${scale}`);
      const film = await page.locator('[data-film="hold"]').boundingBox();
      for (const text of await texts.all()) assert.ok(film.y + film.height <= (await text.boundingBox()).y, `${lang} ${width} picture`);
    });
});

test("reduced motion shows the last picture at once", async () => {
  const last = {};
  const names = ["connect", "hold", "choose", "phone"];
  await open({ motion: "no-preference" }, async (page) => {
    for (const name of names) {
      const film = page.locator(`[data-film="${name}"]`);
      await film.scrollIntoViewIfNeeded();
      last[name] = await settled(page, film);
    }
  });
  await open({ motion: "reduce" }, async (page) => {
    // Before anyone scrolls to it, and after a click.
    for (const name of names) assert.equal(await picture(page.locator(`[data-film="${name}"]`)), last[name], name);
    for (const name of names) {
      await page.locator(`[data-film="${name}"]`).click();
      assert.equal(await picture(page.locator(`[data-film="${name}"]`)), last[name], name);
    }
  });
});

for (const lang of ["en", "zh"]) {
  const t = dialogCopy[lang], other = lang === "en" ? "zh" : "en";
  const dialog = (page) => page.locator(".flash-dialog");
  const heading = (page, value) => page.waitForFunction((value) =>
    document.querySelector("#flash-dialog-title")?.textContent === value, value);
  const progress = (page) => dialog(page).locator("progress").evaluate((element) =>
    ({ shown: !element.hidden, value: element.getAttribute("value") }));
  const label = (page) => dialog(page).locator('[data-n="percent"]').textContent();
  const shot = async (page, name) => output && page.screenshot({ path: join(output, `window-${lang}-${name}.png`) });
  const start = async (page) => {
    assert.equal(await page.evaluate(() => window.serialRequests), 0);
    await page.locator("#install-area button").click();
    await heading(page, t.confirm);
    assert.equal(await page.evaluate(() => window.serialRequests), 1);
    assert.equal(await dialog(page).locator("#flash-dialog-body").textContent(), t.confirmBody);
    assert.equal(await label(page), "");
    await shot(page, "confirm");
    await dialog(page).locator('[data-action="install"]').click();
    await heading(page, t.preparing);
  };
  const next = async (page, stage) => {
    await page.waitForFunction((stage) => window.installer.stage === stage, stage);
    await page.evaluate(() => window.installer.next());
  };

  test(`${lang} no accessory selected explains which item to choose`, () => open({ lang, choose: false }, async (page) => {
    await page.locator("#install-area button").click();
    await heading(page, t.error);
    assert.equal(await dialog(page).locator("#flash-dialog-body").textContent(), t.noPort);
    assert.equal((await progress(page)).shown, false);
    assert.match(await dialog(page).locator(".dialog-figure").textContent(), /USB JTAG\/serial debug unit/);
    await shot(page, "no-port");
    await dialog(page).locator('[data-action="close"]').click();
    await dialog(page).waitFor({ state: "detached" });
    assert.equal(await page.locator("#install-area button").isEnabled(), true);
  }));

  test(`${lang} the installation window follows the real state to the end`, () => open({ lang }, async (page) => {
    await start(page);
    assert.equal(await label(page), "");
    assert.deepEqual(await progress(page), { shown: true, value: null });
    await next(page, "preparing");
    await heading(page, t.erasing);
    assert.equal(await label(page), "");
    await next(page, "erasing");
    await heading(page, t.writing);
    await page.waitForFunction(() => window.installer.stage === "writing");
    assert.equal(await label(page), "43%");
    assert.deepEqual(await progress(page), { shown: true, value: "43" });
    await shot(page, "43");
    // Switching language keeps the same state and number.
    await dialog(page).locator(`[data-lang="${other}"]`).click();
    await heading(page, dialogCopy[other].writing);
    assert.equal(await label(page), "43%");
    await dialog(page).locator(`[data-lang="${lang}"]`).click();
    await heading(page, t.writing);
    await next(page, "writing");
    await heading(page, t.verifying);
    await page.waitForFunction(() => window.installer.stage === "verifying");
    assert.equal(await label(page), "");
    assert.deepEqual(await progress(page), { shown: true, value: null });
    await next(page, "verifying");
    await heading(page, t.restarting);
    assert.equal(await label(page), "");
    assert.deepEqual(await progress(page), { shown: true, value: null });
    await next(page, "restarting");
    await heading(page, t.finished);
    assert.equal(await label(page), "");
    assert.equal((await progress(page)).shown, false);
    assert.equal(await dialog(page).locator("#flash-dialog-body").textContent(), t.finishedBody);
    await shot(page, "finished");
  }));

  test(`${lang} an interrupted installation stops the picture and says how to retry`, () => open({ lang }, async (page) => {
    await start(page);
    await next(page, "preparing");
    await next(page, "erasing");
    await heading(page, t.writing);
    await page.waitForFunction(() => window.installer.stage === "writing");
    const plug = dialog(page).locator('.dialog-figure [data-n="plug"]');
    const connected = await plug.getAttribute("transform");
    await page.evaluate(() => window.installer.unplug());
    await heading(page, t.error);
    assert.equal(await dialog(page).locator("#flash-dialog-body").textContent(), t.writeFailed);
    assert.equal(await label(page), "");
    assert.equal((await progress(page)).shown, false);
    assert.notEqual(await plug.getAttribute("transform"), connected);
    await shot(page, "interrupted");
  }));

  // The page tells people to reload when nothing moves, because the window can't be closed then.
  for (const stage of ["preparing", "writing"])
    test(`${lang} reloading while ${stage} asks once, then installation can start again`, () => open({ lang }, async (page) => {
      await start(page);
      if (stage === "writing") for (const done of ["preparing", "erasing"]) await next(page, done);
      await page.waitForFunction((stage) => window.installer.stage === stage, stage);
      assert.equal(await dialog(page).locator('[data-action="close"]').isVisible(), false);
      for (let i = 0; i < 6; i++) await page.keyboard.press("Escape");
      assert.equal(await dialog(page).isVisible(), true);
      const asked = [];
      page.on("dialog", (question) => { asked.push(question.type()); return question.accept(); });
      await page.reload();
      assert.deepEqual(asked, ["beforeunload"]);
      await page.waitForFunction(() => document.querySelector("#verification").dataset.state === "verified");
      assert.equal(await dialog(page).count(), 0);
      await start(page);
      for (const done of ["preparing", "erasing", "writing", "verifying", "restarting"]) await next(page, done);
      await heading(page, t.finished);
      // Escape still closes the window when nothing is being installed.
      await page.keyboard.press("Escape");
      await dialog(page).waitFor({ state: "detached" });
      await page.locator("#install-area button").click();
      await heading(page, t.confirm);
      await page.keyboard.press("Escape");
      await dialog(page).waitFor({ state: "detached" });
    }));

  for (const from of ["the start", "halfway"])
    test(`${lang} drawings that fail from ${from} never stop the installation`, () => open({ lang, brokenDrawings: from === "the start" }, async (page) => {
      await start(page);
      await next(page, "preparing");
      await heading(page, t.erasing);
      await page.evaluate(() => { window.breakDrawings = true; });
      await next(page, "erasing");
      await heading(page, t.writing);
      await dialog(page).locator(`[data-lang="${other}"]`).click();
      await heading(page, dialogCopy[other].writing);
      for (const done of ["writing", "verifying", "restarting"]) await next(page, done);
      await heading(page, dialogCopy[other].finished);
      assert.deepEqual(await page.evaluate(() => [...window.brokenDrawings].sort()), ["page", "window"]);
    }));
}

test("a phone gets the link to continue on a computer", () => open({ serial: false }, async (page) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: base.origin });
  await page.locator("#copy-link").click();
  await page.waitForFunction((copied) => document.querySelector("#copy-feedback").textContent === copied, flashCopy.en.copySuccess);
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), new URL("flash/", base).href);
}));

for (const lang of ["en", "zh"])
  test(`${lang} a computer whose browser can’t connect is told to use Chrome or Edge`, () => open({ lang, serial: false, computer: true }, async (page) => {
    const t = flashCopy[lang].otherBrowser;
    for (const key of Object.keys(t)) assert.equal(await text(page, key), t[key]);
    assert.equal(await page.locator("#handoff").isVisible(), true);
    assert.equal(await page.locator("#install-area button").isVisible(), false);
  }));

for (const serial of [true, false]) {
  for (const lang of ["en", "zh"]) {
    test(`links from other pages open the folded help (${serial ? "desktop" : "phone"} ${lang})`, async () => {
      for (const id of ["trouble-installing", "pair-recovery"]) {
        await open({ lang, serial, hash: `#${id}` }, async (page) => {
          assert.equal(await page.locator("#trouble-installing").evaluate((fold) => fold.open), true);
          const target = page.locator(`#${id}`);
          assert.equal(await target.isVisible(), true);
          const { y } = await target.boundingBox();
          assert.ok(y >= 0 && y < (serial ? 900 : 844) - 60, `${id} is at ${y}`);
        });
      }
    });
  }
}

for (const lang of ["en", "zh"])
  test(`${lang} without JavaScript the steps and reminders can be read`, () => open({ lang, javaScriptEnabled: false }, async (page) => {
    for (const key of ["step1", "step1Body", "step2", "step2Body", "step3", "choose", "noScriptInstall", "erase", "done"]) {
      const item = page.locator(`[data-copy="${key}"]`);
      assert.equal(await item.isVisible(), true, key);
      assert.equal(await item.textContent(), flashCopy[lang][key]);
    }
    assert.equal(await page.locator(".film").first().isVisible(), false);
    await page.locator("#trouble-installing summary").click();
    assert.equal(await page.locator("#pair-recovery").isVisible(), true);
  }));
