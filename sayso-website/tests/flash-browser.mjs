import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import test from "node:test";
import { diagramAlts, flashCopy } from "../public/flash/flash-copy.js";
import { INSTALLER_URL, MD5_URL } from "../public/flash/flash-policy.js";

// node tests/flash-browser.mjs http://127.0.0.1:4327/sayso/ [screenshot-directory] [--pairing-only]
const base = new URL(process.argv[2]);
assert.equal(base.origin, `http://127.0.0.1:${base.port}`);
const output = process.argv[3];
const pairingOnly = process.argv[4] === "--pairing-only";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.SAYSO_PLAYWRIGHT || "playwright");
const installerFixtures = new Map([
  [INSTALLER_URL, `
    export class ESPLoader {}
    export class Transport {}
    export function getStubJsonByChipName() {
      return { decodedText: [0], decodedData: [0] };
    }
  `],
  [MD5_URL, "export default { ArrayBuffer: { hash() {} } };"],
]);

const browser = await chromium.launch({ channel: "chrome" });
test.after(() => browser.close());
if (output) await mkdir(output, { recursive: true });

for (const [mode, width, height, serial] of [
  ["mobile", 390, 844, false],
  ["desktop", 1440, 900, true],
]) {
  for (const lang of ["en", "zh"]) {
    test(`${mode} ${lang} shows the complete installation preview`, async () => {
      const context = await browser.newContext({
        viewport: { width, height },
        locale: "en-US",
        isMobile: !serial,
        hasTouch: !serial,
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      try {
        await context.addInitScript(serial => {
          for (let target = navigator; target; target = Object.getPrototypeOf(target)) {
            Reflect.deleteProperty(target, "serial");
          }
          window.serialRequests = 0;
          if (serial) {
            Object.defineProperty(navigator, "serial", {
              value: {
                requestPort() {
                  window.serialRequests++;
                  throw Error("Offline test cannot request a serial port");
                },
              },
            });
          }
        }, serial);
        await context.route("**/*", route => {
          const url = route.request().url();
          if (new URL(url).origin === base.origin) return route.continue();
          const body = installerFixtures.get(url);
          if (!body) return route.abort();
          return route.fulfill({
            contentType: "text/javascript",
            headers: { "access-control-allow-origin": "*" },
            body,
          });
        });
        const page = await context.newPage();
        const url = new URL(lang === "en" ? "flash/" : "flash/?lang=zh", base);
        assert.equal((await page.goto(url.href)).status(), 200);
        await page.waitForFunction(() => document.querySelector("#verification").dataset.state === "verified");
        assert.equal(await page.evaluate(() => "serial" in navigator), serial);
        assert.equal(await page.locator('[data-copy="intro"]').textContent(), flashCopy[lang].intro);
        assert.equal(await page.locator("#desktop-examples").isVisible(), true);
        assert.equal(await page.locator("#install-area button").isVisible(), serial);
        assert.equal(await page.locator("#browser-status").isVisible(), false);
        assert.equal(await page.locator("#verification").isVisible(), serial);
        const mobileInstall = page.locator("#mobile-install");
        assert.equal(await mobileInstall.isVisible(), !serial);
        assert.equal(await mobileInstall.textContent(), flashCopy[lang].mobileInstall);
        assert.equal(await page.locator('[data-copy="previewNote"]').isVisible(), !serial);
        assert.equal(await page.locator('[data-copy="portHelp"]').textContent(), flashCopy[lang].portHelp);
        assert.equal(await page.locator('details[open] [data-copy="failedInstall"]').isVisible(), true);

        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].map(img => {
            img.loading = "eager";
            return img.decode();
          }));
        });
        assert.equal(await page.locator('[data-image="port-picker"]').isVisible(), true);
        const pairingImage = page.locator('[data-image="pair-iphone"]');
        assert.equal(await pairingImage.isVisible(), true);
        assert.equal(await pairingImage.evaluate(img => img.src), new URL(`images/pair-iphone-${lang}.svg`, url).href);
        assert.equal(await pairingImage.getAttribute("alt"), diagramAlts["pair-iphone"][lang === "en" ? 0 : 1]);
        const screens = page.locator(".screens figure");
        assert.equal(await screens.count(), 3);
        const positions = await screens.evaluateAll(figures => figures.map(figure => {
          const img = figure.querySelector("img");
          const link = img.closest("a");
          const { x, y, width, bottom } = img.getBoundingClientRect();
          const container = figure.parentElement.getBoundingClientRect();
          return {
            width, y, bottom,
            centerOffset: x + width / 2 - (container.x + container.width / 2),
            captionY: figure.querySelector("figcaption").getBoundingClientRect().y,
            zoom: link.href === img.src && link.target === "_blank",
          };
        }));
        for (const [index, screen] of positions.entries()) {
          assert.ok(screen.width > 0 && screen.width <= 480);
          assert.ok(Math.abs(screen.centerOffset) < 1);
          assert.ok(screen.captionY >= screen.bottom && screen.zoom);
          if (index > 0) assert.ok(screen.y > positions[index - 1].bottom);
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert.equal(await page.evaluate(() => window.serialRequests), 0);
        if (output) {
          const clip = pairingOnly ? await pairingImage.evaluate((img, width) => {
            const section = img.closest("section");
            const heading = section.querySelector("h2").getBoundingClientRect();
            const figure = img.closest("figure").getBoundingClientRect();
            const top = Math.floor(heading.top + window.scrollY) - 12;
            const bottom = Math.ceil(figure.bottom + window.scrollY) + 12;
            return { x: 0, y: top, width, height: bottom - top };
          }, width) : undefined;
          await page.screenshot({
            path: join(output, `flash-${lang}-${mode}-${width}.png`),
            fullPage: true,
            clip,
            animations: "disabled",
          });
        }
      } finally {
        await context.close();
      }
    });
  }
}
