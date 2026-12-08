// Renders scripts/social-card/social-card.html to public/assets/sayso-social.png (1200x630).
// Needs Playwright and a local Chrome: SAYSO_PLAYWRIGHT=<path to playwright> node scripts/render-social-card.mjs
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.SAYSO_PLAYWRIGHT || "playwright");
const source = fileURLToPath(new URL("./social-card/social-card.html", import.meta.url));
const output = fileURLToPath(new URL("../public/assets/sayso-social.png", import.meta.url));

const browser = await chromium.launch({ channel: "chrome", args: ["--disable-lcd-text", "--allow-file-access-from-files"] });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(source).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const ready = await page.evaluate(() => ({
    font: document.fonts.check('800 100px "Inter Variable"') && [...document.fonts].some((f) => f.status === "loaded"),
    icon: document.querySelector(".icon").naturalWidth > 0,
    fits: document.querySelector("h1").scrollWidth <= 1200 - 160,
  }));
  if (!ready.font || !ready.icon || !ready.fits) throw new Error(`Social card not ready: ${JSON.stringify(ready)}`);
  await page.screenshot({ path: output, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(`Wrote ${output}`);
} finally {
  await browser.close();
}
