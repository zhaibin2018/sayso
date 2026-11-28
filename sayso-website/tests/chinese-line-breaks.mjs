import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Run against a local integrated preview:
// node tests/chinese-line-breaks.mjs http://127.0.0.1:4320/sayso/ [report.json]
const require = createRequire(import.meta.url);

function chromiumDriver() {
  if (process.env.SAYSO_PLAYWRIGHT) return require(process.env.SAYSO_PLAYWRIGHT).chromium;
  try {
    return require("playwright").chromium;
  } catch (error) {
    if (error.code !== "MODULE_NOT_FOUND") throw error;
    const npmCli = path.join(path.dirname(process.execPath), "node_modules/npm/bin/npm-cli.js");
    const globalRoot = execFileSync(process.execPath, [npmCli, "root", "-g"], { encoding: "utf8" }).trim();
    return require(path.join(globalRoot, "@playwright/cli/node_modules/playwright")).chromium;
  }
}

// Chromium reads the actual line boxes across text nodes. The reference
// vocabulary is independent of the site's markup and augments ICU where it
// segments a product name, a short parenthesis or a SaySo term into pieces.
export function inspectChineseLines() {
  const han = /\p{Script=Han}/u;
  const words = new Intl.Segmenter("zh-CN", { granularity: "word" });
  const graphemes = new Intl.Segmenter("zh-CN", { granularity: "grapheme" });
  const namesAndPaths = /USB JTAG\/serial debug unit|PCI Serial Port|Arduino IDE|GitHub Pages|M5Stack AtomS3 Lite|AtomS3 Lite|ChatGPT Plus|SaySo (?:Pro|App|配件)|iPhone \d+(?: Pro)?|USB[-‑]C|设置\s*→\s*(?:“[^”]+”|[\p{Script=Han}A-Za-z]+(?: [\p{Script=Han}A-Za-z]+)*)(?:\s*→\s*(?:“[^”]+”|[\p{Script=Han}]+))*/gu;
  const punctuationPair = /[，、；：。！？][“”‘’（）)】》」』]/gu;
  const forbiddenStart = /^[，、；：。！？、…·”’）)】》」』→↗←↓↑]|^\s*\p{Script=Han}[，、；：。！？、…·”’）)】》」』]/u;
  const references = /USB JTAG\/serial debug unit|PCI Serial Port|Arduino IDE|M5Stack AtomS3 Lite|AtomS3 Lite|ChatGPT Plus|SaySo Pro|iPhone \d+(?: Pro)?|FSL-1\.1-ALv2|USB[-‑]C|隐私政策|犯难|干什么|包装|截图|重试|滑动|自带|机型|额度|第三方|清空|内置|示意图|端口号|一键|截屏|看屏幕|帮你点|开始共享|辅助触控|权限|开放|安装工具|删除数据|连接链接|测试版|\d+[–-]\d+\s*分钟|第\s*\d+(?:[、，]\d+)*\s*[步骤节项]|（[^（）！？。；，]{1,24}）|[？！][”’）)】》」』]+/gu;
  const range = document.createRange();
  const canvas = document.createElement("canvas").getContext("2d");
  const checks = Object.fromEntries(
    ["underlines", "punctuationPairs", "lineStarts", "namesAndPaths", "exampleQuotes"].map(name => [name, { checked: 0, issues: [] }]),
  );
  const punctuationGaps = {};
  const sameLine = (a, b) => Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < Math.min(a.height, b.height) / 2;
  const running = [];
  const all = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let block;
  for (let node; (node = walker.nextNode());) {
    if (!node.data) continue;
    let parent = node.parentElement;
    if (parent.closest("script,style,template,[hidden],[aria-hidden=true]") || !parent.getClientRects().length) continue;
    const style = getComputedStyle(parent);
    if (style.visibility !== "visible") continue;
    const inlineLink = parent.closest("a.text-link");
    if (inlineLink && getComputedStyle(inlineLink).display === "inline-flex") parent = inlineLink;
    while (parent.parentElement) {
      const display = getComputedStyle(parent).display;
      if (!["inline", "contents"].includes(display) &&
        !parent.matches(".closing-punctuation > span, a.text-link")) break;
      parent = parent.parentElement;
    }
    if (parent !== block) {
      block = parent;
      const group = { element: block, text: "", nodes: [] };
      running.push(group);
    }
    const group = running.at(-1);
    group.nodes.push({ node, offset: group.text.length });
    group.text += node.data;
  }

  let checked = 0;
  let chineseBlocks = 0;
  for (const { element, text, nodes } of running) {
    if (!han.test(text) && !element.matches(":lang(zh)")) continue;
    if (han.test(text)) chineseBlocks++;
    const candidates = new Map();
    for (const { segment, index } of words.segment(text)) {
      if (/^\p{Script=Han}{2,}$/u.test(segment)) candidates.set(index + ":" + segment, [index, segment]);
    }
    for (const match of text.matchAll(references)) candidates.set(match.index + ":" + match[0], [match.index, match[0]]);
    const rects = new Map();
    const textNodeAt = position => nodes.findLast(entry => entry.offset <= position);
    const glyph = position => {
      if (rects.has(position)) return rects.get(position);
      const { node, offset } = textNodeAt(position);
      range.setStart(node, position - offset);
      range.setEnd(node, position - offset + 1);
      const rect = [...range.getClientRects()].find(box => box.height > 0 && box.width > 0);
      rects.set(position, rect);
      return rect;
    };
    const tag = element.tagName.toLowerCase() + (element.id ? "#" + element.id : "");
    const contextAt = (start, length) => text.slice(Math.max(0, start - 24), start + length + 24).trim();
    const checkTerm = (start, term) => {
      let previous;
      for (let i = 0; i < term.length; i++) {
        if (/\s/u.test(term[i])) continue;
        const current = glyph(start + i);
        if (!current) continue;
        if (previous && !sameLine(previous, current)) {
          return {
            word: term, lineEnd: term.slice(0, i).trimEnd(), lineStart: term.slice(i),
            element: tag, context: contextAt(start, term.length),
          };
        }
        previous = current;
      }
    };
    for (const [start, term] of candidates.values()) {
      checked++;
      const issue = checkTerm(start, term);
      if (issue) all.push(issue);
    }
    for (const [pattern, check] of [
      [namesAndPaths, checks.namesAndPaths],
      [/“这个开关是干什么的？”/gu, checks.exampleQuotes],
    ]) {
      for (const match of text.matchAll(pattern)) {
        check.checked++;
        const issue = checkTerm(match.index, match[0]);
        if (issue) check.issues.push(issue);
      }
    }
    const font = position => {
      const element = textNodeAt(position).node.parentElement;
      const style = getComputedStyle(element);
      return { style, em: parseFloat(style.fontSize) * element.currentCSSZoom };
    };
    const ink = (position, side) => {
      const { style, em } = font(position);
      canvas.font = `${style.fontStyle} ${style.fontWeight} ${em}px ${style.fontFamily}`;
      canvas.textAlign = "left";
      const metrics = canvas.measureText(text[position]);
      const edge = side === "right" ? metrics.actualBoundingBoxRight : -metrics.actualBoundingBoxLeft;
      return glyph(position).left + edge;
    };
    for (const match of text.matchAll(punctuationPair)) {
      const start = match.index;
      const before = glyph(start);
      const after = glyph(start + 1);
      if (!before || !after) continue;
      const { em } = font(start);
      const gapEm = sameLine(before, after) ? (ink(start + 1, "left") - ink(start, "right")) / em : null;
      checks.punctuationPairs.checked++;
      if (gapEm !== null) {
        const sample = punctuationGaps[match[0]] ??= { count: 0, minEm: gapEm, maxEm: gapEm };
        sample.count++;
        sample.minEm = Math.min(sample.minEm, gapEm);
        sample.maxEm = Math.max(sample.maxEm, gapEm);
      }
      if (gapEm === null || gapEm > 0.15) {
        checks.punctuationPairs.issues.push({ pair: match[0], gapEm, element: tag, context: contextAt(start, 2) });
      }
    }
    let previous;
    for (const { segment, index } of graphemes.segment(text)) {
      if (/^\s+$/u.test(segment)) continue;
      const current = glyph(index);
      if (!current) continue;
      if (!previous || !sameLine(previous, current)) {
        checks.lineStarts.checked++;
        if (forbiddenStart.test(text.slice(index))) {
          checks.lineStarts.issues.push({ lineStart: text.slice(index, index + 14), element: tag, context: contextAt(index, 14) });
        }
      }
      previous = current;
    }
  }
  for (const link of document.querySelectorAll("a[href]")) {
    if (!link.matches(":lang(zh)") && !han.test(link.textContent)) continue;
    if (!link.getClientRects().length || getComputedStyle(link).visibility !== "visible") continue;
    const carriers = [link, ...link.querySelectorAll("*")].filter(element =>
      getComputedStyle(element).textDecorationLine.includes("underline"));
    for (const carrier of carriers) {
      const labelWalker = document.createTreeWalker(carrier, NodeFilter.SHOW_TEXT);
      const nodes = [];
      for (let node; (node = labelWalker.nextNode());) {
        if (node.length && !node.parentElement.closest("[aria-hidden=true]") && node.parentElement.getClientRects().length) nodes.push(node);
      }
      const label = nodes.map(node => node.data).join("");
      if (!label.trim()) continue;
      checks.underlines.checked++;
      range.setStart(nodes[0], 0);
      range.setEnd(nodes.at(-1), nodes.at(-1).length);
      const full = [...range.getClientRects()];
      const start = label.length - label.trimStart().length;
      const end = label.trimEnd().length;
      let offset = 0;
      for (const node of nodes) {
        if (offset <= start && start < offset + node.length) range.setStart(node, start - offset);
        if (offset < end && end <= offset + node.length) range.setEnd(node, end - offset);
        offset += node.length;
      }
      const trimmed = [...range.getClientRects()].filter(box => box.width > 0);
      const extendsPastText = full.some(box => box.width > 0.5 && !trimmed.some(textBox =>
        sameLine(box, textBox) && box.left >= textBox.left - 0.5 && box.right <= textBox.right + 0.5));
      if (label !== label.trim() || extendsPastText) {
        checks.underlines.issues.push({ label, href: link.getAttribute("href"), extendsPastText });
      }
    }
  }
  return { checked, chineseBlocks, splits: all, checks, punctuationGaps,
    horizontalOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
}

export async function auditChineseLines(base, output) {
  const origin = new URL(base);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname), "Use a local integrated preview");
  assert.ok(origin.pathname.endsWith("/"), "The preview base URL must end with /");
  const browser = await chromiumDriver().launch({ channel: "chrome", args: ["--disable-features=Serial"] });
  const runs = [];
  try {
    const probe = await browser.newPage();
    try {
      await probe.setContent(`<html lang="zh-CN">
        <p>包装 犯<br>难 USB JTAG/<br>serial debug unit</p>
        <p>开头<br>点。<br>→ 下一步</p>
        <p>设置 → SaySo<br> 配件</p>
        <p>例句“这个开关是干什么<br>的？”</p>
        <p>冒号：“测试”</p>
        <a href="#fixture" style="text-decoration: underline; white-space: pre">链接 </a>
      </html>`);
      const result = await probe.evaluate(inspectChineseLines);
      assert.deepEqual(result.splits.map(split => split.word).sort(), ["USB JTAG/serial debug unit", "犯难"]);
      assert.deepEqual(result.checks.underlines.issues.map(issue => issue.label), ["链接 "]);
      assert.ok(result.checks.punctuationPairs.issues.some(issue => issue.pair === "：“"));
      assert.deepEqual(result.checks.lineStarts.issues.map(issue => issue.lineStart.slice(0, 2)), ["点。", "→ ", "的？"]);
      assert.ok(result.checks.namesAndPaths.issues.some(issue => issue.word === "设置 → SaySo 配件"));
      assert.equal(result.checks.exampleQuotes.issues.length, 1);
    } finally {
      await probe.close();
    }
    const interactive = [
      ["", "interactive"], ...["start", "guides", "requirements", "buy", "firmware", "support", "privacy",
        "licenses", "line-audit-missing"].map(name => ["#/" + name, "interactive"]),
    ];
    const documents = ["start/", "support/", "privacy/", "install/#zh", "flash/zh.html", "accessory-install/"];
    const errors = [["line-audit-missing/", "http-404"]];
    const noScript = ["#zh", "#zh/start", "#zh/support", "#zh/privacy"].map(route => [route, "no-script-entry"]);
    for (const width of [320, 390, 720, 1440]) {
      for (const javaScriptEnabled of [true, false]) {
        const context = await browser.newContext({
          viewport: { width, height: width < 600 ? 844 : 900 },
          locale: "zh-CN", javaScriptEnabled, reducedMotion: "reduce", serviceWorkers: "block",
        });
        try {
          if (width >= 720 && javaScriptEnabled) {
            // Show the desktop instructions without connecting to a device.
            await context.addInitScript(() => Object.defineProperty(navigator, "serial", {
              value: { requestPort: () => Promise.reject(new Error("Line audit fixture")) },
            }));
          }
          await context.route("**/*", route => new URL(route.request().url()).origin === origin.origin
            ? route.continue() : route.abort());
          const page = await context.newPage();
          const collect = async (route, mode, state = "default") => {
            await page.evaluate(() => document.fonts.ready.then(() => undefined));
            const result = await page.evaluate(inspectChineseLines);
            assert.ok(result.chineseBlocks, `${mode} ${route} ${state} did not render Chinese`);
            if (mode !== "text") assert.ok(result.horizontalOverflow <= 0,
              `${mode} ${route} ${state} at ${width}px scrolls ${result.horizontalOverflow}px horizontally`);
            runs.push({ width, route, mode, state, ...result });
          };
          const routes = [
            ...(javaScriptEnabled ? interactive : noScript),
            ...documents.map(route => [route, javaScriptEnabled ? "static" : "no-script-document"]),
            ...(javaScriptEnabled ? errors : [["line-audit-missing/#zh", "no-script-404"]]),
            ...(javaScriptEnabled ? [["THIRD_PARTY_NOTICES.zh.txt", "text"]] : []),
          ];
          for (const [route, mode] of routes) {
            await page.goto("about:blank");
            const response = await page.goto(new URL(route, origin).href);
            assert.equal(response.status(), mode.endsWith("404") ? 404 : 200, route);
            if (mode !== "text") await page.locator("h1:visible").first().waitFor();
            if (javaScriptEnabled && mode !== "text")
              await page.waitForFunction(() => document.documentElement.lang.startsWith("zh"));
            await page.locator("details").evaluateAll(details => details.forEach(detail => detail.open = true));
            if (mode === "interactive" && route === "") {
              for (const button of await page.locator(".scene-button").all()) {
                await button.click();
                await collect(route, mode, await button.locator("span").first().textContent());
              }
              const menu = page.locator(".menu-button");
              if (await menu.isVisible()) {
                await menu.click();
                await collect(route, mode, "navigation-open");
              }
            } else await collect(route, mode);
            if (javaScriptEnabled && route === "flash/zh.html") {
              await page.evaluate(async () => {
                const { createFlashDialog, dialogCopy } = await import(new URL("./flash-dialog.js", location.href).href);
                const dialog = createFlashDialog({ language: "zh", onLanguage() {}, onInstall() {} });
                globalThis.lineAuditFixture = { dialog, copy: dialogCopy.zh };
                dialog.show();
              });
              const states = await page.evaluate(() => Object.keys(globalThis.lineAuditFixture.copy)
                .filter(key => /^(?:noPort|.*Failed|wrongDevice)$/.test(key)));
              for (const state of ["confirm", "preparing", "erasing", "writing", "verifying", "restarting", "finished", ...states]) {
                await page.evaluate(state => globalThis.lineAuditFixture.dialog.render(
                  /^(?:noPort|.*Failed|wrongDevice)$/.test(state) ? { phase: "error", error: state }
                    : { phase: state, slow: state === "preparing", percent: state === "writing" ? 42 : undefined },
                ), state);
                await collect(route, "flash-dialog-fixture", state);
              }
            }
          }
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
  const splits = runs.flatMap(({ splits, checked, chineseBlocks, ...page }) => splits.map(split => ({ ...page, ...split })));
  const checks = Object.fromEntries(Object.keys(runs[0].checks).map(name => [name, {
    checked: runs.reduce((total, run) => total + run.checks[name].checked, 0),
    issues: runs.flatMap(({ width, route, mode, state, checks }) =>
      checks[name].issues.map(issue => ({ width, route, mode, state, ...issue }))),
  }]));
  const punctuationGaps = {};
  for (const run of runs) {
    for (const [pair, values] of Object.entries(run.punctuationGaps)) {
      const summary = punctuationGaps[pair] ??= { count: 0, minEm: values.minEm, maxEm: values.maxEm };
      summary.count += values.count;
      summary.minEm = Math.min(summary.minEm, values.minEm);
      summary.maxEm = Math.max(summary.maxEm, values.maxEm);
    }
  }
  const result = { pagesAndStates: runs.length, checked: runs.reduce((total, run) => total + run.checked, 0), splits, checks, punctuationGaps, runs };
  if (output) await writeFile(output, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify({ pagesAndStates: result.pagesAndStates, checked: result.checked, splits: splits.length,
    checks: Object.fromEntries(Object.entries(checks).map(([name, check]) => [name, { checked: check.checked, issues: check.issues.length }])) }, null, 2));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { splits, checks } = await auditChineseLines(process.argv[2], process.argv[3]);
  if (splits.length || Object.values(checks).some(check => check.issues.length)) process.exitCode = 1;
}
