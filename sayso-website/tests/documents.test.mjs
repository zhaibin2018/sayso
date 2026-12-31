import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { copy, documentsEffectiveDate, privacyEffectiveDate } from "../src/copy.js";
import { documentParts, guidesText, privacyText, supportText, termsText } from "../src/document-text.js";
import { installation, openAccessoryPage, serviceDefinition, stepLabel } from "../src/installation.js";
import { requirements } from "../src/requirements.js";
import { normalizeConfig, visitScript } from "../src/config.mjs";
import { pagePictures, stillPicture } from "../scripts/still-picture.mjs";
import { pagePrefix, siteUrl } from "../src/pages.js";
import { pageProblems, publicPages } from "../scripts/page-checks.mjs";
const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const normalizeLines = (value) => value.replace(/\r\n/g, "\n");
// The generated file behind a public address. The two home pages are the build inputs, the rest is copied as is.
const pageFile = (address) => (address === "" || address === "zh/" ? "" : "public/") + (address.endsWith(".html") ? address : address + "index.html");
const readPage = (route, lang) => read(pageFile(route === "home" ? (lang === "en" ? "" : "zh/") : `${route}/${lang === "en" ? "en/" : ""}`));
const bare = (html) => html.replace(/<wbr\s*\/?>|<\/?span\b[^>]*>/g, "");
const siteFile = (address) => existsSync(new URL(`../public/${address}`, import.meta.url));
async function withPages(run) {
  const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  try {
    const { Page } = await server.ssrLoadModule("/src/App.jsx");
    const { SiteFooter } = await server.ssrLoadModule("/src/SiteChrome.jsx");
    await run((page, lang, config) => renderToStaticMarkup(createElement(Page, { page, lang, config: normalizeConfig(config), pictures: pagePictures(page, lang, pagePrefix(page, lang)) })),
      (lang, prefix) => renderToStaticMarkup(createElement(SiteFooter, { lang, prefix })));
  } finally { await server.close(); }
}
const plain = (html) => normalizeLines(html).replace(/<[^>]*>/g, "").replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">");
const unmark = (value) => value.replaceAll("**", "");
const legacySharingLabels = /Start\s+Broadcast|开始直播|broadcast\s+window|打开系统广播窗口/i;
function strings(value) {
  if (typeof value === "string") return [value.replaceAll("**", "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")];
  if (Array.isArray(value)) return value.flatMap(strings);
  return Object.values(value ?? {}).flatMap(strings);
}
// Every word of a text page, in reading order.
const documentStrings = (text, shown) => {
  const { intro, sections } = documentParts(text, shown);
  const words = (blocks) => blocks.flatMap((block) => strings(block.text ?? block.items));
  return [...words(intro), ...sections.flatMap(({ title, blocks }) => [title, ...words(blocks)])];
};
function assertInOrder(content, words, name) {
  let from = 0;
  for (const text of words) {
    const at = content.indexOf(text, from);
    assert.ok(at >= from, `${name}: ${text}`);
    from = at + text.length;
  }
}
test("all 20 public pages read without scripts, name themselves and link to each other", async () => {
  const html = Object.fromEntries(await Promise.all(Object.keys(publicPages).map(async (address) => [address, await read(pageFile(address))])));
  assert.equal(Object.keys(html).length, 20);
  assert.deepEqual(pageProblems(html, siteUrl, siteFile), []);
  const listed = [...(await read("public/sitemap.xml")).matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, url]) => url);
  assert.deepEqual(listed.toSorted(), Object.keys(html).map((address) => siteUrl + address).toSorted());

  // The checks themselves have to catch the three mistakes they exist for.
  const broken = (address, from, to) => {
    assert.ok(html[address].includes(from), from);
    return pageProblems({ ...html, [address]: html[address].replace(from, to) }, siteUrl, siteFile).join("\n");
  };
  const title = html["buy/en/"].match(/<title>[^<]*<\/title>/)[0];
  assert.match(broken("start/en/", /<title>[^<]*<\/title>/.exec(html["start/en/"])[0], title), /same title/);
  assert.match(broken("buy/", `<link rel="alternate" hreflang="en" href="${siteUrl}buy/en/">`, ""), /\/buy\/: hreflang en/);
  assert.match(broken("start/", 'href="../buy/"', 'href="../#/buy"'), /\/start\/: old link/);
});

test("one line holds the site address everywhere it is generated", async () => {
  const files = (await readdir(new URL("../src/", import.meta.url))).map((file) => "src/" + file).concat(
    (await readdir(new URL("../scripts/", import.meta.url))).filter((file) => file.endsWith(".mjs") && !file.endsWith(".test.mjs")).map((file) => "scripts/" + file));
  const uses = [];
  for (const file of files) if (/saysotalktap\.com|zhaibin2018\.github\.io/.test(await read(file))) uses.push(file);
  assert.deepEqual(uses, ["src/pages.js"]);
});

test("old hash links and the first language guess lead to the right address", async () => {
  const script = await read("public/entry.js");
  const open = (hash, { saved = null, languages = ["en-US"], search } = {}) => {
    const moves = [];
    runInNewContext(script, {
      localStorage: { getItem: () => saved }, navigator: { languages },
      location: { hash, search, replace: (target) => moves.push(target) },
    });
    return moves[0];
  };
  const zh = { languages: ["zh-CN", "en"] };
  for (const route of ["start", "requirements", "buy", "guides", "support", "privacy", "terms", "licenses"]) {
    assert.equal(open(`#/${route}`), `${route}/en/`);
    assert.equal(open(`#/${route}`, zh), `${route}/`);
    assert.equal(open(`#zh/${route}`), `${route}/`);
  }
  assert.equal(open("#/firmware"), "flash/");
  assert.equal(open("#/firmware", zh), "flash/zh.html");
  assert.equal(open("#/privacy?section=section-6"), "privacy/en/#section-6");
  assert.equal(open("#/start?section=assistive-touch", zh), "start/#assistive-touch");
  assert.equal(open(""), undefined);
  assert.equal(open("", zh), "zh/");
  assert.equal(open("#zh"), "zh/");
  assert.equal(open("#en", zh), undefined);
  assert.equal(open("", { ...zh, saved: "en" }), undefined);
  assert.equal(open("", { saved: "zh" }), "zh/");
  assert.equal(open("#/unknown"), undefined);
  // Where the visitor came from is kept.
  assert.equal(open("", { ...zh, search: "?ref=post" }), "zh/?ref=post");
  assert.equal(open("#/start?section=assistive-touch", { search: "?ref=post" }), "start/en/?ref=post#assistive-touch");
  const loads = await Promise.all(Object.keys(publicPages).map(async (address) => (await read(pageFile(address))).includes("entry.js") && address));
  assert.deepEqual(loads.filter((value) => value !== false), [""], "only the English home page guesses");
});

test("the guide, support and privacy pages hold every approved word in order, without scripts", async () => {
  for (const lang of ["zh", "en"]) {
    const t = copy[lang], up = lang === "en" ? "../../" : "../", en = lang === "en" ? "en/" : "";
    for (const [route, words] of [
      ["guides", [t.guides, ...documentStrings(guidesText[lang]), ...strings(t.guidesEnd)]],
      ["support", [t.support, ...documentStrings(supportText[lang])]],
      ["privacy", [t.privacyTitle, privacyEffectiveDate[lang], t.publisherLabel, "BIN ZHAI", "saysoapp.help@gmail.com", ...documentStrings(privacyText[lang]), t.privacyResources]],
    ]) {
      const html = await readPage(route, lang);
      assert.doesNotMatch(html, /\bonclick\s*=/i);
      assertInOrder(plain(html.slice(html.indexOf("<main"))), words, `${lang}/${route}`);
      if (lang === "zh") assert.doesNotMatch(plain(html.slice(html.indexOf("<main"), html.indexOf("</main>"))), /"/);
    }
    const support = await readPage("support", lang);
    const answers = [...support.matchAll(/<details id="(faq-[a-z-]+)">/g)].map(([, id]) => id);
    assert.deepEqual(answers, ["faq-see-screen", "faq-tapping", "faq-stop", "faq-connect", "faq-accessory", "faq-change", "faq-uncertain", "faq-cancel-pro", "faq-retention"],
      "every answer starts folded and keeps its address");
    assert.match(support, /<section class="document-sections" id="contact">/);
    assert.ok(support.includes(`src="${up}support.js"`));
    for (const target of [lang === "en" ? "flash/" : "flash/zh.html", `privacy/${en}`, `privacy/${en}#contacting-support`])
      assert.ok(support.includes(`href="${up}${target}"`), target);
    const privacy = await readPage("privacy", lang);
    assert.match(privacy, /<section id="contacting-support">/);
    assert.deepEqual([...privacy.matchAll(/<section id="section-(\d+)">/g)].map((match) => Number(match[1])), [1, 2, 3, 4]);
    assert.ok(plain(privacy).includes(lang === "en" ? "diagnostic records" : "诊断记录"));
    assert.doesNotMatch(plain(privacy), /diagnostic numbers|诊断数字/);
  }
});

test("old addresses of support answers still open the answer that replaced them", async () => {
  const script = await read("public/support.js");
  const ids = new Set(documentParts(supportText.en).sections.map(({ id }) => id));
  const visit = (hash) => {
    const opened = [];
    runInNewContext(script, {
      location: { hash }, addEventListener() {},
      document: { getElementById: (id) => !ids.has(id) ? null
        : { matches: () => id !== "contact", scrollIntoView: () => opened.push(id), set open(value) { assert.equal(value, true); } } },
    });
    return opened;
  };
  for (const [from, to] of Object.entries({ "faq-connect": "faq-connect", "faq-pairing": "faq-accessory", "faq-end-sharing": "faq-stop",
    "faq-free-sessions": "faq-tapping", "faq-service-deleted": "faq-connect", "faq-delete": "faq-retention" }))
    assert.deepEqual(visit("#" + from), [to]);
  for (const hash of ["", "#contact", "#unknown"]) assert.deepEqual(visit(hash), []);
});

test("the privacy policy mentions visit counting only when an address for it is set", async () => {
  const shown = { en: ["Website visits", "GoatCounter"], zh: ["网站访问统计", "GoatCounter"] };
  await withPages((render) => {
    for (const lang of ["en", "zh"]) {
      const [off, on] = [{}, { statisticsUrl: "https://example.goatcounter.com/count" }].map((config) => render("privacy", lang, config));
      for (const word of shown[lang]) {
        assert.ok(plain(on).includes(word), word);
        assert.ok(!plain(off).includes(word), word);
      }
      assert.ok(on.includes('href="https://www.goatcounter.com/help/privacy"'));
      assert.doesNotMatch(on, /<script|gc\.zgo\.at|example\.goatcounter/);
      const full = documentStrings(privacyText[lang], ["visits"]);
      assertInOrder(plain(on), full, `${lang} on`);
      assert.equal(full.length, documentStrings(privacyText[lang]).length + 1, "one paragraph");
      assert.doesNotMatch(plain(on + off), /\{visits\}/);
    }
  });
  assert.equal(normalizeConfig(JSON.parse(await read("public/site-config.json"))).statisticsUrl, "https://sayso.goatcounter.com/count");
});

test("every page people open counts visits once, and none does without an address", async () => {
  const { renderInstallDocument } = await import("../scripts/install-document.mjs");
  const config = normalizeConfig(JSON.parse(await read("public/site-config.json")));
  for (const address of [...Object.keys(publicPages), "install/"]) {
    const script = visitScript(config, "../".repeat(address.split("/").length - 1) || "./");
    assert.equal((await read(pageFile(address))).split(script).length, 2, address);
  }
  assert.doesNotMatch(await read("public/404.html"), /goatcounter/);
  assert.equal(visitScript(normalizeConfig({}), "./"), "");
  assert.doesNotMatch(renderInstallDocument("1.2.3", normalizeConfig({})), /goatcounter/);
});

test("page headers open the other language's page and remember the choice", async () => {
  const script = (await read("public/site-chrome.js")).replaceAll("\r\n", "\n").replace(/^import .*;\n/gm, "").replace("export function", "function")
    + "\ninitSiteChrome(renderLanguage);";
  for (const inPage of [false, true]) {
    const remembered = [], rendered = [], clicks = {};
    const link = { dataset: { siteLanguage: "zh" }, addEventListener: (_, handler) => { clicks.zh = handler; } };
    const element = () => ({ dataset: {}, setAttribute() {}, getAttribute: () => "nav", addEventListener() {} });
    const header = { ...element(), querySelector: element, querySelectorAll: () => [link] };
    let prevented = false;
    runInNewContext(script, {
      renderLanguage: inPage ? (locale) => rendered.push(locale) : undefined,
      getLanguage: () => "en", rememberLanguage: (locale) => remembered.push(locale),
      getTheme: () => "light", toggleTheme() {}, watchTheme() {}, window: { addEventListener() {} },
      document: { documentElement: { dataset: {} }, getElementById: element, querySelector: () => null, querySelectorAll: () => [header] },
    });
    clicks.zh({ preventDefault: () => { prevented = true; } });
    assert.deepEqual(remembered, ["zh"]);
    assert.equal(prevented, inPage, "only pages holding both languages stay where they are");
    assert.deepEqual(rendered, inPage ? ["en", "zh"] : []);
  }
});

test("both readable terms locales include eight sections, the effective date and local navigation", async () => {
  const config = normalizeConfig(JSON.parse(await read("public/site-config.json")));
  for (const lang of ["zh", "en"]) {
    const en = lang === "en";
    const html = await readPage("terms", lang);
    const content = plain(html);
    assert.ok(html.includes(`href="${en ? "../../terms/" : "../terms/en/"}" data-site-language="${en ? "zh" : "en"}"`));
    assert.ok(content.includes(en ? `Effective date: ${documentsEffectiveDate.en}` : `生效日期：${documentsEffectiveDate.zh}`));
    assert.ok(content.includes(config.publisherName));
    assert.ok(html.includes(`href="mailto:${config.supportEmail}"`));
    assert.deepEqual([...html.matchAll(/<section id="section-(\d+)">/g)].map(match => Number(match[1])),
      [1, 2, 3, 4, 5, 6, 7, 8]);
    assertInOrder(content, documentStrings(termsText[lang]), lang);
    assert.match(html, /href="https:\/\/www\.apple\.com\/legal\/internet-services\/itunes\/dev\/stdeula\/"[^>]*target="_blank" rel="noopener noreferrer"/);
  }
});
test("the install page is generated for the configured service version", async () => {
  const html = await read("public/install/index.html");
  const { renderInstallDocument } = await import("../scripts/install-document.mjs");
  const { serviceVersion } = JSON.parse(await read("public/site-config.json"));
  assert.equal(normalizeLines(html), renderInstallDocument(serviceVersion));
  assert.doesNotMatch(html, /\bonclick\s*=/i);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<script type="module" src="\.\/install\.js"><\/script>/);
  for (const [lang, locale] of Object.entries(installation)) {
    assert.ok(plain(html).includes(serviceDefinition[lang]));
    assert.equal(locale.connection.steps.length, 4);
  }
  assertInstallFooters(html);
});

function assertInstallFooters(html) {
  const sections = [...html.matchAll(/<footer>(.*?)<\/footer>/g)].map((match) => match[1]);
  assert.equal(sections.length, 2);
  for (const [index, footer] of sections.entries()) {
    const languagePath = index === 0 ? "en/" : "";
    assert.deepEqual([...footer.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
      [`../start/${languagePath}`, `../support/${languagePath}`, `../privacy/${languagePath}`, index === 0 ? "../flash/" : "../flash/zh.html"]);
    assert.doesNotMatch(footer, /·/);
  }
}

test("both installation languages show the approved text and the versioned package without scripts", async () => {
  const { renderInstallDocument } = await import("../scripts/install-document.mjs");
  const html = renderInstallDocument("1.2.3");
  const approved = {
    en: [
      "Install or update the SaySo service",
      "Your private SaySo service is hosted by OpenAI in your ChatGPT account. Who can access it depends on the Site’s sharing settings and workspace permissions.",
      "First-time setup: On your iPhone, open SaySo, tap “ChatGPT”, then “Connect ChatGPT”, and send the message SaySo filled in for you. ChatGPT installs it for you.",
      "Update: When SaySo says your service has an update, tap it and send the message SaySo filled in for you. When ChatGPT says it’s done, go back to SaySo. You won’t need to reconnect.",
      "Only send the message SaySo filled in for you. Don’t use install links from anywhere else.",
      "Don’t have the app yet? See the setup guide.",
      "For ChatGPT: Download https://saysotalktap.com/install/sayso-1.2.3.zip, unzip it, and open INSTALL.md inside. To connect or install, follow only “Install SaySo”. To install only the skills, follow only “Install the skills”. To update, follow only “Update SaySo” and never create a new Site.",
    ],
    zh: [
      "安装或更新 SaySo 服务",
      "你的私人 SaySo 服务由 OpenAI 托管在你的 ChatGPT 账号中。可见范围由站点的共享设置和工作区权限决定。",
      "第一次安装：在 iPhone 上打开 SaySo，点“ChatGPT”，再点“连接 ChatGPT”，发送已填好的消息。ChatGPT 会替你安装。",
      "更新：SaySo 提示服务有新版本时，点它，在 ChatGPT 里发送已填好的消息。等 ChatGPT 说更新好了，再回到 SaySo。不用重新连接。",
      "只发送 SaySo 里填好的消息，不要用别处给的安装网址。",
      "还没装 App？看“安装指南”。",
      "给 ChatGPT：下载 https://saysotalktap.com/install/sayso-1.2.3.zip ，解压，打开里面的 INSTALL.md。用户要连接或安装，只照“Install SaySo”做；用户只要装技能，只照“Install the skills”做；用户要更新，只照“Update SaySo”做，不要新建站。",
    ],
  };
  for (const [lang, expected] of Object.entries(approved)) {
    const section = html.match(new RegExp(`<section id="${lang}"[^>]*>(.*?)<footer>`, "s"))[1];
    assert.deepEqual([...section.matchAll(/<(h1|p)>(.*?)<\/\1>/gs)].map(([, , text]) => plain(text)), expected);
    assert.ok(section.includes('<a href="./sayso-1.2.3.zip">https://saysotalktap.com/install/sayso-1.2.3.zip</a>'));
    assert.ok(section.includes(`<a href="../start/${lang === "en" ? "en/" : ""}">`));
  }
  assert.doesNotMatch(html, /<details|<button|SHA-256/);
  assertInstallFooters(html);
});

function stringsWithStraightQuotes(value, path = "zh") {
  if (typeof value === "string") return value.includes('"') ? [[path, value]] : [];
  return value && typeof value === "object"
    ? Object.entries(value).flatMap(([key, child]) => stringsWithStraightQuotes(child, `${path}.${key}`))
    : [];
}

test("Chinese copy contains no ASCII double quotes and the scan identifies a nested bad value", () => {
  assert.deepEqual(stringsWithStraightQuotes([copy.zh, installation.zh, guidesText.zh, supportText.zh, privacyText.zh, termsText.zh]), []);
  assert.deepEqual(stringsWithStraightQuotes({ support: ['点"共享"'] }), [["zh.support.0", '点"共享"']]);
});

test("the setup guide, help and guide use the reviewed bilingual links and button names", async () => {
  // Said wherever tapping is explained: the last tap, card details, tricks on the screen, mistakes.
  const safety = {
    en: { home: ["payments", "This isn’t guaranteed, so watch while it works."],
      start: ["The AI can make mistakes, so watch while it taps. For payments, orders, sending and deleting, make the final tap yourself.", "can try to trick the AI"],
      guides: ["For payments, orders, sending and deleting, SaySo tells the AI to leave the final tap to you.", "End sharing before you enter or view card numbers, passwords or verification codes.", "Watch for tricks on screen", "Watch your screen whenever the AI can tap for you."],
      support: ["Check the app before you try again.", "Banking and payment apps and protected videos may not be visible to the AI"],
      privacy: ["End sharing before you enter or view card numbers, passwords or verification codes."],
      terms: ["Do the last step yourself for anything that pays, places an order, transfers money, sends a message, deletes something, or changes account or security settings."] },
    zh: { home: ["付款", "不能保证每次都会这样，请看着它操作。"],
      start: ["AI 可能会点错，它操作时请看着。付款、下单、发送和删除，最后一下请你自己点。", "可能故意误导 AI"],
      guides: ["遇到付款、下单、发送和删除，SaySo 会要求 AI 把最后一下留给你。", "输入或查看卡号、密码、验证码之前，先结束共享。", "屏幕上的字可能会骗它", "它能帮你点的时候，请看着屏幕。"],
      support: ["先到那个 App 里核对，别反复重试。", "银行、支付等 App 和受保护的视频可能会隐藏画面"],
      privacy: ["输入或查看卡号、密码、验证码之前，先结束共享。"],
      terms: ["付款、下单、转账、发消息、删除，或者修改账号和安全设置，最后那一下请你自己点。"] },
  };
  for (const lang of ["en", "zh"]) {
      const t = copy[lang];
      const [home, start, support, guides, requirementsPage, licenses, privacy, terms] = await Promise.all(
        ["home", "start", "support", "guides", "requirements", "licenses", "privacy", "terms"].map((route) => readPage(route, lang)));
      const labels = installation[lang];
      const open = openAccessoryPage[lang];
      const up = lang === "en" ? "../../" : "../", en = lang === "en" ? "en/" : "";
      const setupPath = up + (lang === "en" ? "flash/" : "flash/zh.html");
      assert.ok(bare(start).includes(`<h2 class="part" id="control-title">${labels.optional}</h2>`));
      assert.ok(bare(start).includes(`<a href="${setupPath}" class="text-link button-primary">${open}</a>`));
      for (const target of [`${setupPath}#trouble-installing`, `${up}support/${en}#faq-connect`, `${up}support/${en}#faq-see-screen`, `${up}support/${en}#faq-accessory`,
        `${up}requirements/${en}`, `${up}guides/${en}`, `${up}support/${en}`])
        assert.ok(start.includes(`href="${target}"`), target);
      assert.doesNotMatch(start, /cant-find-work|start\/images\/(?:old-3|new-1|new-3)\.png/);
      for (const html of [home, start, support, guides]) {
        assert.doesNotMatch(plain(html), legacySharingLabels);
      }
      assert.ok(requirementsPage.includes(`href="${setupPath}"`));
      assert.ok(plain(requirementsPage).includes(open));
      assert.doesNotMatch(start, /View installation message|查看安装消息|desktop-install-title/);
      const connection = plain(start);
      assert.ok(connection.includes(labels.connection.claudeRecovery + labels.connection.recovery));
      assert.doesNotMatch(connection, /Settings did not open|记住你的确认|没能打开设置/);
      assert.ok(connection.includes(labels.permissions.title + labels.permissions.body + labels.permissions.injection));
      for (const [html, sentences] of [[home, safety[lang].home], [start, safety[lang].start], [guides, safety[lang].guides],
        [support, safety[lang].support], [privacy, safety[lang].privacy], [terms, safety[lang].terms]])
        for (const text of sentences) assert.ok(plain(html).includes(text), text);
      assert.ok(guides.includes(`href="${up}start/${en}"`));
      assert.ok(plain(licenses).includes(t.licensesTitle + t.licensesIntro));
      assert.match(t.licensesBody, /BIN ZHAI/);
  }
});

test("both home pages hold all their words, places and drawings without scripts", async () => {
  const words = (value) => typeof value === "string" ? [value] : value.flatMap(words);
  for (const [lang, address, up, suffix] of [["en", "index.html", "./", "en/"], ["zh", "zh/index.html", "../", ""]]) {
    const html = await read(address);
    const content = plain(html.slice(html.indexOf("<main"), html.indexOf("</main>")));
    const { scenes, ready, questions, ...rest } = copy[lang].homePage;
    for (const text of words([...Object.entries(rest).filter(([key]) => key !== "youSay").map(([, value]) => value),
      ...scenes.map(([, ...texts]) => texts), ...ready.map(([title, paragraphs, , label], i) => [stepLabel[lang](i + 1) + title, paragraphs, label]),
      ...questions.map(([question, answer, , label]) => [question, answer, label ?? ""])]))
      assert.ok(content.includes(unmark(text)), `${lang}: ${text}`);
    assert.equal(ready.length, 3);
    assert.equal(questions.length, 6);
    for (const page of ["requirements", "buy", "start", "privacy", "support"])
      assert.ok(html.includes(`href="${up}${page}/${suffix}"`), page);
    assert.ok(html.includes(`href="${up}support/${suffix}#contact"`));
    assert.ok(html.includes('href="#ready"') && html.includes('id="ready"'));
    assert.doesNotMatch(content, /待拍|待核|待法务|待补|示意|to be filmed|to confirm|placeholder|illustration/i);
  }
});

test("the buying page checks phone, account and typing first, then the model, then the shops, then what to do next", async () => {
  for (const lang of ["en", "zh"]) {
    const html = await readPage("buy", lang);
    const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
    const { shops, about, ...words } = copy[lang].buyPage;
    const order = [words.title, words.lead, words.checksTitle, ...words.checks, words.model, ...about, words.where,
      ...shops.flatMap(([region, list]) => [region, ...list.flatMap(([name, text]) => [name, text])]), words.price, words.next, words.nextBody, copy[lang].start, words.arrived];
    assert.equal(words.checks[1], copy[lang].account);
    assertInOrder(plain(main), order, lang);
    assert.deepEqual([...main.matchAll(/class="shop" href="([^"]+)" target="_blank" rel="noopener noreferrer"/g)].map(([, url]) => url), [
      "https://www.amazon.com/dp/B0D6S1LD1G",
      "https://amicus.com.sg/products/atoms3-lite-esp32s3-dev-kit/",
      "https://www.amazon.sg/dp/B0D6S1LD1G",
      "https://www.digikey.com/en/products/detail/m5stack-technology-co-ltd/C124/18070571",
      "https://shop.m5stack.com/products/atoms3-lite-esp32s3-dev-kit",
    ]);
    assert.ok(main.includes(`href="${lang === "en" ? "../../start/en/" : "../start/"}" class="text-link button-primary"`));
    assert.ok(main.includes(`href="${lang === "en" ? "../../flash/" : "../flash/zh.html"}"`));
    assert.match(main, /class="film"><svg /);
  }
});

test("each home page tells search engines what SaySo is, with its store link and no rating it does not have", async () => {
  const { appStoreUrl } = JSON.parse(await read("public/site-config.json"));
  for (const [lang, file, address] of [["en", "index.html", ""], ["zh", "zh/index.html", "zh/"]]) {
    const found = [...(await read(file)).matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(([, data]) => JSON.parse(data));
    assert.equal(found.length, lang === "en" ? 2 : 1);
    const app = found[0];
    assert.equal(app["@type"], "MobileApplication");
    assert.equal(app.url, siteUrl + address);
    assert.ok(plain(await read(file)).includes(app.description), "the same words are on the page");
    assert.equal(app.offers.price, "0");
    assert.equal(app.installUrl, "https://apps.apple.com/app/id6838294498");
    assert.equal(app.installUrl, appStoreUrl);
    assert.ok(!("aggregateRating" in app) && !("review" in app));
    if (lang === "en") assert.deepEqual(found[1], { "@context": "https://schema.org", "@type": "WebSite",
      name: "SaySo – Talk & Tap", alternateName: ["SaySo", "saysotalktap.com"], url: "https://saysotalktap.com/" });
  }
});

test("a home clip replaces its drawing and has nothing but a play button", async () => {
  const clip = { mp4: "media/a.mp4", poster: "media/a.jpg", noteZh: "真实录像，2 倍速。" };
  await withPages((render) => {
    const [drawn, filmed] = [{}, { videos: { hero: clip, wallpaper: clip } }].map((config) => render("home", "zh", config));
    assert.doesNotMatch(drawn, /<video|<figcaption/);
    assert.ok(drawn.includes('id="hero-screen"') && drawn.includes('id="wallpaper-screen"'));
    assert.equal((filmed.match(/<video src="\.\.\/media\/a\.mp4" poster="\.\.\/media\/a\.jpg"/g) ?? []).length, 2);
    assert.doesNotMatch(filmed, /<track|<source|autoplay|id="hero-screen"|id="wallpaper-screen"/i);
    assert.equal(filmed.split(`aria-label="${copy.zh.play}"`).length - 1, 2);
    assert.match(plain(filmed), /你说“把字调大一点。”真实录像，2 倍速。/);
  });
});

test("home download shows the official App Store badge in the page language", async () => {
  const site = JSON.parse(await read("public/site-config.json"));
  const files = { en: "assets/app-store-badge/en-us.svg", zh: "assets/app-store-badge/zh-cn.svg" };
  assert.equal(site.appStoreBadge, files.en);
  assert.equal(site.appStoreBadgeZh, files.zh);
  for (const file of Object.values(files)) assert.match(await read("public/" + file), /^<svg[^>]*viewBox="0 0 [\d.]+ 40"/);
  const appStoreUrl = "https://apps.apple.com/app/id6838294498";
  await withPages((render) => {
    for (const [lang, prefix] of [["en", "./"], ["zh", "../"]]) {
      const html = render("home", lang, { ...site, appStoreUrl });
      assert.ok(html.includes(`src="${prefix}${files[lang]}"`), lang + " badge");
      assert.ok(!html.includes(files[lang === "en" ? "zh" : "en"]), lang + " must not show the other badge");
      const qr = html.match(/<div class="qr-slot"><svg role="img" aria-label="([^"]*)"[^>]*>.*?<\/svg>/s);
      assert.equal(qr?.[1], copy[lang].qrLabel);
      assert.doesNotMatch(render("home", lang, { ...site, appStoreUrl: null }), /download-row|qr-slot|app-store-badge/);
    }
  });
});

test("App Store links appear only on the home page and in step 1, with the badge in the page language", async () => {
  const store = "https://apps.apple.com/app/id6838294498";
  const badges = { appStoreBadge: "assets/app-store-badge/en-us.svg", appStoreBadgeZh: "assets/app-store-badge/zh-cn.svg" };
  await withPages((render, footer) => {
    for (const lang of ["en", "zh"]) {
      const badge = lang === "zh" ? badges.appStoreBadgeZh : badges.appStoreBadge;
      for (const appStoreUrl of [null, store]) {
        const start = render("start", lang, { appStoreUrl, ...badges });
        assert.equal(start.includes(`class="store-badge" href="${store}"`), appStoreUrl === store);
        assert.equal(start.includes(`src="${lang === "en" ? "../../" : "../"}${badge}"`), appStoreUrl === store, "the badge follows the page prefix");
        assert.ok(plain(start).includes(installation[lang].install.how));
        assert.ok(plain(start).includes(installation[lang].install.expected));
      }
      assert.doesNotMatch(footer(lang, "../"), /store-badge|apps\.apple\.com/, "the footer has no badge");
      assert.deepEqual([...footer(lang, "../").matchAll(/href="\.\.\/([a-z]+)\//g)].map(([, page]) => page), ["guides", "support", "privacy", "terms", "licenses"]);
      for (const page of ["requirements", "buy", "guides", "support", "privacy", "terms", "licenses"])
        assert.doesNotMatch(render(page, lang, { appStoreUrl: store, ...badges }), /apps\.apple\.com/, page);
      assert.ok(plain(render("start", lang, { appStoreUrl: store })).includes(copy[lang].download), "text link when no badge asset");
    }
  });
});

test("first connections use the approved iPhone flow and preserve recovery", () => {
  assert.deepEqual(installation.en.connection.steps, [
    "Open SaySo and tap “ChatGPT”, then “Connect ChatGPT”.",
    "ChatGPT opens with a message SaySo wrote for you, asking it to set up your private SaySo service, then connect this iPhone. Just tap Send. The first setup takes about 10 minutes.",
    "If ChatGPT asks you to connect Plugin Creator (by OpenAI), tap “Connect”, then tap it again on the next page. It will continue on its own.",
    "When ChatGPT sends you a link, tap it on this iPhone. If asked, sign in with the same ChatGPT account. Then make the 4 taps shown in the pictures. The last window shows a long string of text. That’s normal.",
  ]);
  assert.equal(installation.en.connection.recovery, "With ChatGPT: Still setting up? Go back to ChatGPT and wait for the link. Can’t find it? In SaySo, tap “Continue current request”. A connection request lasts 15 minutes. If yours expires, tap “Start again”.");
  assert.deepEqual(installation.zh.connection.steps, [
    "打开 SaySo，点“ChatGPT”，再点“连接 ChatGPT”。",
    "ChatGPT 会打开，SaySo 已经替你填好一条消息，请它装好你的私人 SaySo 服务，再连上这台 iPhone。点发送就行。第一次安装约 10 分钟。",
    "ChatGPT 请你连接 Plugin Creator（By OpenAI）时，点“连接”，下一页再点一次。它会自己接着装。",
    "ChatGPT 发来链接后，在这台 iPhone 上点它。要登录，就用同一个 ChatGPT 账号。再照图点 4 下。最后那个窗口会显示一长串字，是正常的。",
  ]);
  assert.equal(installation.zh.connection.recovery, "用 ChatGPT：ChatGPT 还在装？回那个对话等链接。找不到了，回 SaySo 点“继续当前请求”。连接请求 15 分钟内有效，过期就点“重新开始”。");
});

test("AssistiveTouch keeps its six steps", () => {
  assert.deepEqual(installation.en.assistiveTouch.steps, [
    "In SaySo, tap “Set up AssistiveTouch”.",
    "Open iPhone Settings and tap “Accessibility”, just below “General”.",
    "Tap “Touch”, then “AssistiveTouch”.",
    "Turn on “AssistiveTouch”. A round button appears at the edge of the screen.",
    "Scroll down and turn on “Perform Touch Gestures”.",
    "Back in SaySo, tap “I’ve turned on both”.",
  ]);
  assert.deepEqual(installation.zh.assistiveTouch.steps, [
    "在 SaySo 点“设置辅助触控”。",
    "打开 iPhone 的“设置”，点“通用”下面的“无障碍”（有的 iPhone 叫“辅助功能”）。",
    "点“触控”，再点“辅助触控”。",
    "打开“辅助触控”，屏幕边上会出现一个圆按钮。",
    "在同一页往下找，打开“执行触控手势”。",
    "回到 SaySo，点“两项都打开了”。",
  ]);
});

// The words of each step, in the order a reader meets them. Everything here has to be there without scripts.
const startSteps = (lang) => {
  const s = installation[lang];
  return [
    ["app", s.install.title, s.install.how, s.install.expected],
    ["taps", s.connection.title, s.connection.claude, ...s.connection.claudeSteps.slice(0, 3), s.connection.claimPicture,
      ...s.connection.claudeSteps.slice(3), s.connection.allowPicture, s.connection.chatgpt, ...s.connection.steps, s.connection.chatgptCost, s.connection.expected],
    ["share", s.sharing.title, ...s.sharing.steps, s.sharing.expected, s.sharing.end],
    ["setup", s.setup.title, s.setup.use, s.setup.expected, openAccessoryPage[lang], s.help],
    ["pair", s.pairing.title, ...s.pairing.steps, s.pairing.expected, s.help],
    ["assist", s.assistiveTouch.title, ...s.assistiveTouch.steps, s.assistiveTouch.search],
  ];
};
for (const lang of ["en", "zh"]) {
  test(`all six steps of the setup guide have their words and their finished picture without scripts (${lang})`, async () => {
    const html = await readPage("start", lang);
    const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
    const s = installation[lang], t = copy[lang];
    const steps = main.split(/<li class="step(?: has-taps)?"/).slice(1).map((step) => step.split("<section")[0]);
    assert.equal(steps.length, 6);
    for (const [index, [picture, ...words]] of startSteps(lang).entries()) {
      // Folded parts do not count: the words of a step have to be in sight.
      const shown = plain("<li" + steps[index].replace(/<details[\s\S]*?<\/details>/g, ""));
      assertInOrder(shown, [stepLabel[lang](index + 1), ...words], `${lang} step ${index + 1}`);
      assert.ok(steps[index].includes(stillPicture(picture, lang, lang === "en" ? "../../" : "../")), `${lang} step ${index + 1} picture`);
      assert.equal((steps[index].match(/data-film="/g) ?? []).length, index > 1 ? 1 : 0, "the first two steps have nothing to play");
      assert.ok(!steps[index].includes("/buy/"));
    }
    assert.ok(steps[5].startsWith(' id="assistive-touch" tabindex="-1"'));
    assertInOrder(plain(main), [s.title, s.lead, s.account, s.cloudflare, ...s.map.flat(), s.phone, s.optional, s.notYet, s.needs, s.first.title, ...s.first.steps,
      s.first.expected, s.first.everyday, s.first.guard, s.costsTitle, s.costs, s.moreTitle, s.permissions.title, t.requirements, t.guides, t.support], lang);
    const taps = plain(steps[1]);
    for (const [i, label] of (lang === "en" ? ["Open link", "Connect this iPhone", "Return to SaySo to connect", "Open link"] : ["打开链接", "连接这台 iPhone", "回到 SaySo 完成连接", "打开链接"]).entries())
      assert.ok(taps.includes(label) && taps.includes(lang === "en" ? `Tap ${i + 1}` : `第 ${i + 1} 下`), label);
    // Claude: each picture is in its place without scripts, with its caption in sight and the words of its four screens.
    const ask = lang === "en" ? "or “Ask ›”" : "或“Ask ›”";
    const screens = {
      claim: ["Sign up", "Sign in", "Claim", "sayso", "Verify and claim", "Setting up your account", "Your site is claimed."],
      allow: ["Read-only", "Needs approval ›", ask, "Blocked", "Always ask", "Needs approval", "Always allow", "SaySo", "Write/delete", "Needs approval ›", ask, "→ Always allow"],
    };
    const shots = [...steps[1].matchAll(/<figure class="shots">([\s\S]*?)<\/figure>/g)].map(([, figure]) => figure);
    assert.equal(shots.length, 2);
    for (const [i, [picture, texts]] of Object.entries(screens).entries()) {
      assert.ok(shots[i].includes(stillPicture(picture, lang, lang === "en" ? "../../" : "../")), `${lang} ${picture} picture`);
      const drawn = [...shots[i].matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(([, text]) => text);
      const counts = [1, 2, 3, 4].map((n) => lang === "en" ? `Tap ${n}` : `第 ${n} 下`);
      if (picture === "claim") counts[3] = lang === "en" ? "You’ll see this" : "看到这句";
      assert.deepEqual(drawn.filter((text) => /^(?:Tap \d|第 \d 下|You’ll see this|看到这句)$/.test(text)), counts, `${lang} ${picture} counts`);
      assertInOrder(drawn.join("\n"), texts, `${lang} ${picture}`);
      assert.ok(plain(shots[i].split("<figcaption>")[1]).includes(s.connection[`${picture}Picture`]), `${lang} ${picture} caption`);
    }
    assert.match(steps[1], /<ol class="step-list" start="4">/);
    assert.equal((main.match(/href="[^"]*\/buy\/(?:en\/)?"/g) ?? []).length, 2, "where to buy: at the top and before step 4");
    assert.match(html, /import \{ startFigures \} from "(?:\.\.\/)+start-art\.js"/);
  });
}

test("generated website pages omit legacy iOS sharing labels", async () => {
  const files = await readdir(new URL("../public/", import.meta.url), { recursive: true, withFileTypes: true });
  for (const file of files.filter((file) => file.isFile() && file.name.endsWith(".html"))) {
    const path = join(file.parentPath, file.name);
    const html = await readFile(path, "utf8");
    assert.doesNotMatch(html, legacySharingLabels, path);
    assert.doesNotMatch(plain(html).replace(/&nbsp;|&#0*160;|&#x0*a0;/gi, " "), legacySharingLabels, path);
  }
});

test("website button references use curly double quotes in both languages", async () => {
  const sources = ["src/copy.js", "src/document-text.js", "src/installation.js", "src/requirements.js", "public/flash/flash-copy.js",
    "public/flash/flash-dialog.js", "public/flash/index.html", "public/flash/zh.html", "scripts/install-document.mjs"];
  for (const file of sources) {
    assert.doesNotMatch(await read(file), /‘[^’]+’/, file);
  }
  assert.match(installation.en.first.steps[2], /“Allow tapping”/);
  assert.match(installation.zh.first.steps[2], /“允许帮你点”/);
  assert.match(installation.en.setup.expected, /“All installed!”/);
  assert.match(installation.en.pairing.steps[2], /“Start pairing”/);
});
