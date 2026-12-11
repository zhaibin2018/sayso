import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { copy, documentsEffectiveDate } from "../src/copy.js";
import { accessorySetup, accessorySetupUrl, installation, installationMessage, installationUrl, serviceDefinition, sharingInstructions, switchingGuide } from "../src/installation.js";
import { normalizeConfig } from "../src/config.mjs";
import { renderEntryBeta } from "../scripts/entry-beta.mjs";
import { assertBetaAnchors } from "../scripts/verify-beta-anchors.mjs";
const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const normalizeLines = (value) => value.replace(/\r\n/g, "\n");
const plain = (html) => normalizeLines(html).replace(/<[^>]*>/g, "").replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">");
const unmark = (value) => value.replaceAll("**", "");
const legacySharingLabels = /Start\s+Broadcast|开始直播|broadcast\s+window|打开系统广播窗口/i;
function strings(value) {
  if (typeof value === "string") return [value.replaceAll("**", "").replace(/\[([^\]]+)\]\(#section-\d+\)/g, "$1")];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value?.blocks) return value.blocks.flatMap((b) => strings(b.text || b.items || b.link));
  if (value?.route) return [value.before + value.label + value.after];
  return [];
}
test("both readable policy/support locales retain all approved paragraphs and FAQ answers", async () => {
  const config = normalizeConfig(JSON.parse(await read("public/site-config.json")));
  for (const lang of ["zh", "en"]) {
    const t = copy[lang];
    for (const route of ["support", "privacy"]) {
      const html = await read(`public/${route}/${lang === "en" ? "en/" : ""}index.html`);
      assert.doesNotMatch(html, /\bonclick\s*=/i);
      assert.match(html, /<script type="module" src="(?:\.\.\/)+document-language\.js"><\/script>/);
      const content = plain(html);
      const values = route === "privacy"
        ? [t.privacyIntro, ...strings(t.privacySections), t.privacyResources, t.publisherLabel, "BIN ZHAI", "saysoapp.help@gmail.com"]
        : strings(t.supportItems.map(([question, answer]) => [question, answer])).concat(strings(t.supportContactBody));
      for (const value of values) assert.ok(content.includes(normalizeLines(value)), `${lang}/${route}: ${value}`);
      assert.ok(html.includes(`href="${lang === "en" ? "../../" : "../"}#/${route}"`));
      if (route === "support") {
        for (const [, , id] of t.supportItems) assert.match(html, new RegExp(`<details[^>]*id="faq-${id}"[^>]*open`));
        assert.match(html.replace(/<wbr\s*\/?>|<\/?span\b[^>]*>/g, ""), /id="faq-start"[\s\S]*?<p>[^<]*<a href="(?:\.\.\/)+#\/start"[^>]*>[^<]+<\/a>[^<]*<\/p><ol>/);
        assertBetaAnchors("support-static", html, config.testFlightUrl);
        if (!config.testFlightUrl) assert.ok(content.includes(t.supportBetaPending));
      } else {
        assert.match(html, /<a[^>]+href="#section-6"[^>]*>/);
        assert.match(html, /<section id="section-6">/);
        assert.ok(content.includes(lang === "en" ? "diagnostic data" : "诊断数据"));
        assert.doesNotMatch(content, /diagnostic numbers|诊断数字/);
      }
      if (lang === "zh") assert.doesNotMatch(plain(html), /"/);
    }
  }
});
test("both readable terms locales include nine sections, the effective date and local navigation", async () => {
  const config = normalizeConfig(JSON.parse(await read("public/site-config.json")));
  for (const lang of ["zh", "en"]) {
    const en = lang === "en";
    const prefix = en ? "../../" : "../";
    const suffix = en ? "en/" : "";
    const html = await read(`public/terms/${suffix}index.html`);
    const privacy = await read(`public/privacy/${suffix}index.html`);
    const content = plain(html);
    const terms = copy[lang].termsDocument;
    assert.ok(html.includes(`<html lang="${en ? "en" : "zh-CN"}">`));
    assert.ok(html.includes(`src="${prefix}document-language.js"`));
    assert.ok(html.includes(`href="${en ? "../" : "./en/"}" data-language="${en ? "zh" : "en"}"`));
    assert.ok(html.includes(`href="${prefix}#/terms"`));
    assert.ok(content.includes(en ? `Effective date: ${documentsEffectiveDate.en}` : `生效日期：${documentsEffectiveDate.zh}`));
    assert.ok(content.includes(config.publisherName));
    assert.ok(html.includes(`href="mailto:${config.supportEmail}"`));
    assert.deepEqual([...html.matchAll(/<section id="section-(\d+)">/g)].map(match => Number(match[1])),
      [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const value of strings(terms.sections(config.supportEmail))) assert.ok(content.includes(value), value);
    assert.match(html, /href="https:\/\/www\.apple\.com\/legal\/internet-services\/itunes\/dev\/stdeula\/"[^>]*target="_blank" rel="noopener noreferrer"/);
    const footer = `href="${prefix}privacy/${suffix}">${copy[lang].privacy}</a><a href="${prefix}terms/${suffix}">${copy[lang].terms}</a>`;
    assert.ok(html.includes(footer) && privacy.includes(footer));
  }
});
test("short link keeps a single immutable release pointer and shares only the language preference", async () => {
  const html = await read("public/install/index.html");
  assert.doesNotMatch(html, /\bonclick\s*=/i);
  assert.match(html, /<script type="module" src="\.\.\/document-language\.js"><\/script>/);
  const commits = [...html.matchAll(/github(?:usercontent)?\.com\/zhaibin2018\/sayso\/(?:blob\/|tree\/)?([a-f0-9]{40})\//g)].map((m) => m[1]);
  const config = JSON.parse(await read("public/site-config.json"));
  if (!config.servicePackage) {
    assert.equal(commits.length,0);
    assert.match(html,/The compatible SaySo service package isn’t available yet/);
    assert.match(plain(html),/适用的 SaySo 服务安装包还未开放/);
    assert.match(html,/<p>[^<]*<a href=['"]\.\.\/#\/start['"]>Get started<\/a>/);
    assert.match(html.replace(/<wbr\s*\/?>|<\/?span\b[^>]*>/g, ""),/<p>[^<]*<a href=['"]\.\.\/#\/start['"]>开始使用<\/a>/);
    assert.doesNotMatch(html,/data-copy-message/);
  } else {
    assert.deepEqual([...new Set(commits)], [config.servicePackage.commit]);
    for (const field of [config.servicePackage.archivePath, config.servicePackage.manifestSha256, config.servicePackage.zipSha256]) {
      assert.equal(html.split(field).length - 1, 2);
    }
  }
  assert.equal(installationMessage.zh, `请帮我安装 SaySo 服务：${installationUrl}`);
  assert.equal(installationMessage.en, `Please install the SaySo service for me: ${installationUrl}`);
  for (const [lang, locale] of Object.entries(installation)) {
    assert.ok(plain(html).includes(serviceDefinition[lang]));
    assert.equal(locale.connection.steps.length, 2);
    assert.equal(locale.controlSteps.length, 2);
    for (const [title, , , faq] of locale.controlSteps) {
      assert.ok(title);
      assert.ok(faq === "flash" || copy.en.supportItems.some(item => item[2] === faq));
    }
  }
  assertInstallFooters(html);
});

function assertInstallFooters(html) {
  const sections = [...html.matchAll(/<footer>(.*?)<\/footer>/g)].map((match) => match[1]);
  assert.equal(sections.length, 2);
  for (const [index, footer] of sections.entries()) {
    const languagePath = index === 0 ? "en/" : "";
    assert.deepEqual([...footer.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
      ["../#/start", `../support/${languagePath}`, `../privacy/${languagePath}`, "../flash/"]);
    assert.doesNotMatch(footer, /·/);
  }
}

test("compatible package requires both pinned digests and every ordered migration", async () => {
  const { verifiedPackage } = await import("../scripts/service-package.mjs");
  const { createHash } = await import("node:crypto");
  const hash = s => createHash("sha256").update(s).digest("hex");
  const commit = "a".repeat(40), label = "v0.13.302-test", archivePath = "release/service/"+label+".zip";
  const skills = Array.from({length:10},(_,i)=>"sayso-test-"+i);
  const migrations = Array.from({length:41},(_,i)=>({path:"mcp/drizzle/"+String(i).padStart(4,"0")+"_test.sql",sha256:hash("fixture")}));
  const files = ["INSTALL.md","mcp/worker/index.ts","mcp/lib/share-control.ts","mcp/contracts/current-actions.json",...skills.map(s=>"plugins/sayso/skills/"+s+"/SKILL.md")].map(path=>({path,sha256:hash("fixture")})).concat(migrations).map(f=>({...f,bytes:7}));
  const manifest={version:"0.13.302",skill_version:"1.2.64",release_label:label,skills,migrations,files};
  const {spawnSync}=await import("node:child_process");
  function makeArchive(body) {
    const program=[
      "import io,json,sys,zipfile",
      "m=json.load(sys.stdin); out=io.BytesIO(); prefix=m['release_label']+'/'",
      "with zipfile.ZipFile(out,'w') as z:",
      " z.writestr(prefix+'manifest.json',json.dumps(m,ensure_ascii=False,separators=(',',':')))",
      " for f in m['files']: z.writestr(prefix+f['path'],sys.argv[1])",
      "sys.stdout.buffer.write(out.getvalue())"
    ].join("\n");
    const result=spawnSync(process.platform==="win32"?"python":"python3",["-c",program,body],{input:JSON.stringify(manifest)});
    assert.equal(result.status,0);
    return result.stdout;
  }
  let archive=makeArchive("fixture");
  const pin=()=>({commit,label,archivePath,manifestSha256:hash(JSON.stringify(manifest)),zipSha256:hash(archive)});
  const load=async url=>new Response(url.endsWith("manifest.json")?JSON.stringify(manifest):url.endsWith(".zip")?archive:"fixture");
  assert.ok((await verifiedPackage(pin(),load)).guideURL.includes(commit));
  await assert.rejects(verifiedPackage({...pin(),zipSha256:"0".repeat(64)},load),/digest/);
  archive=makeArchive("changed");
  await assert.rejects(verifiedPackage(pin(),load),/Archive contents/);
  const latestLabel = "v0.13.310-test";
  const latest = { ...pin(), label: latestLabel, archivePath: `release/service/${latestLabel}.zip` };
  Object.assign(manifest, { release_label: latestLabel, version: "0.13.310", skill_version: "1.2.65" });
  archive = makeArchive("fixture");
  const latestPin = () => ({ ...latest, manifestSha256: hash(JSON.stringify(manifest)), zipSha256: hash(archive) });
  await assert.rejects(verifiedPackage(latestPin(), load), /Incompatible/);
  migrations.push({path:"mcp/drizzle/0041_test.sql",sha256:hash("fixture")});
  files.push({...migrations.at(-1),bytes:7});
  archive = makeArchive("fixture");
  assert.equal((await verifiedPackage(latestPin(), load)).pluginVersion, "1.2.65");
  const previousLabel = "v0.13.309-test";
  Object.assign(manifest, { release_label: previousLabel, version: "0.13.309" });
  archive = makeArchive("fixture");
  assert.equal((await verifiedPackage({
    ...latestPin(), label: previousLabel, archivePath: `release/service/${previousLabel}.zip`,
  }, load)).version, "0.13.309");
  Object.assign(manifest, { release_label: latestLabel, version: "0.13.310", skill_version: "1.2.64" });
  await assert.rejects(verifiedPackage(latestPin(), load), /Incompatible/);
  Object.assign(manifest, { release_label: label, version: "0.13.302", skill_version: "1.2.64" });
  manifest.migrations.splice(40);
  await assert.rejects(verifiedPackage(pin(),load),/Incompatible/);
  const archivedLabel = "v0.13.300-test";
  await assert.rejects(verifiedPackage({
    ...pin(), label: archivedLabel, archivePath: `release/service/${archivedLabel}.zip`,
  }, () => assert.fail("Archived versions must be rejected before reading the package")), /Invalid service package pin/);
});

test("both installation languages retain the raw message and localized technical fields", async () => {
  const {renderInstallDocument}=await import("../scripts/install-document.mjs");
  const fields={commit:"a".repeat(40),label:"v0.13.302-test",version:"0.13.302",pluginVersion:"1.2.64",guideURL:"https://example.invalid/INSTALL.md",manifestURL:"https://example.invalid/manifest.json",archiveURL:"https://example.invalid/package.zip",manifestSha256:"a".repeat(64),zipSha256:"b".repeat(64)};
  const html=renderInstallDocument(fields);
  assert.equal((html.match(/data-copy-message/g)||[]).length,2);
  for(const lang of ["zh","en"]) assert.ok(plain(html).includes(installationMessage[lang]));
  for(const name of ["公开提交","Public commit","清单 SHA-256","Manifest SHA-256","0.13.302","1.2.64"]) assert.ok(plain(html).includes(name));
  assert.match(html,/<wbr>/);
  const introductions = {
    en: ['Install the SaySo service', 'Start in the SaySo app by tapping “Connect ChatGPT”.', "Don't have the app yet? See ", 'Get started', '.'],
    zh: ['安装 SaySo 服务', '请从 SaySo App 点“连接 ChatGPT”开始。', '还没装 App？看“', '开始使用', '”。'],
  };
  for (const rendered of [html, renderInstallDocument(null)]) {
    for (const [lang, [title, start, before, label, after]] of Object.entries(introductions)) {
      const section = rendered.match(new RegExp(`<section id="${lang}"[^>]*>(.*?)</section>`))[1];
      const intro = section.split("<details>")[0];
      assert.ok(plain(intro).startsWith(title + serviceDefinition[lang] + start + before + label + after));
      assert.ok(intro.includes(`<a href="../#/start">${label}</a>`));
      assert.ok(!intro.includes(installationMessage[lang]));
      assert.doesNotMatch(intro, /data-copy-message|Manifest SHA-256|清单 SHA-256/);
    }
  }
  const technicalCopy = plain(html);
  assert.match(technicalCopy, /Keep the connection request from the iPhone and follow the guide to return to SaySo\./);
  assert.match(technicalCopy, /The user confirms any authorization ChatGPT asks for\./);
  assert.match(technicalCopy, /ChatGPT 弹出的授权由用户自己确认。/);
  assert.match(technicalCopy, /Report installation, scheduled cleanup and phone connection separately\./);
  assert.match(technicalCopy, /分别报告安装、定期清理和手机连接情况。/);
  assert.doesNotMatch(technicalCopy, /installing the SaySo service from a computer|用电脑安装 SaySo 服务/);
  assertInstallFooters(html);
});

test("an invalid package replaces stale install links and fails generation", async () => {
  const { installDocument } = await import("../scripts/install-document.mjs");
  const directory = await mkdtemp(join(tmpdir(), "sayso-install-page-"));
  const page = join(directory, "install", "index.html");
  try {
    await mkdir(join(directory, "install"));
    const { writeFile } = await import("node:fs/promises");
    await writeFile(page, '<a data-copy-message href="https://example.invalid/package.zip">Stale</a>');
    await assert.rejects(installDocument(pathToFileURL(directory + "/"), { commit: "invalid" }), /Invalid service package/);
    const html = await readFile(page, "utf8");
    assert.doesNotMatch(html, /data-copy-message|package\.zip|For ChatGPT/);
    assertInstallFooters(html);
  } finally {
    await rm(page);
    const { rmdir } = await import("node:fs/promises");
    await rmdir(join(directory, "install"));
    await rmdir(directory);
  }
});

function stringsWithStraightQuotes(value, path = "zh") {
  if (typeof value === "string") return value.includes('"') ? [[path, value]] : [];
  return value && typeof value === "object"
    ? Object.entries(value).flatMap(([key, child]) => stringsWithStraightQuotes(child, `${path}.${key}`))
    : [];
}

test("Chinese copy contains no ASCII double quotes and the scan identifies a nested bad value", () => {
  assert.deepEqual(stringsWithStraightQuotes(copy.zh), []);
  assert.deepEqual(stringsWithStraightQuotes({ support: ['点"共享"'] }), [["zh.support.0", '点"共享"']]);
});

test("interactive documents and setup use the reviewed bilingual links and button names", async () => {
  assert.equal(accessorySetup.en.path, "flash/");
  assert.equal(accessorySetup.zh.path, "flash/?lang=zh");
  assert.equal(accessorySetup.zh.url, new URL("?lang=zh", accessorySetupUrl).href);
  const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  try {
    const { Home, Start, Support, Privacy, Guides, Licenses, Requirements } = await server.ssrLoadModule("/src/App.jsx");
    for (const lang of ["en", "zh"]) {
      const props = { t: copy[lang], lang, config: normalizeConfig() };
      const render = (Component) => renderToStaticMarkup(createElement(Component, props));
      const support = render(Support);
      const start = render(Start);
      const home = render(Home);
      const guides = render(Guides);
      const labels = installation[lang];
      const sharing = sharingInstructions[lang];
      const setup = accessorySetup[lang];
      const work = lang === "en" ? "Work" : "工作";
      const chat = lang === "en" ? "Chat" : "聊天";
      const staticStart = await read(`public/start/${lang === "en" ? "en/" : ""}index.html`);
      for (const [html, prefix] of [[start, ""], [staticStart, lang === "en" ? "../../" : "../"]]) {
        assert.ok(plain(html).includes(labels.title + labels.before + props.t.startPrerequisite + props.t.beforeSub + labels.phone));
        const withoutBreaks = html.replace(/<wbr\s*\/?>|<\/?span\b[^>]*>/g, "");
        assert.ok(withoutBreaks.includes(`<h2 id="control-title">${labels.optional}</h2>`));
        const setupPath = (prefix || "/") + setup.path;
        assert.ok(plain(html).includes(labels.controlSteps[0][1]));
        assert.ok(withoutBreaks.includes(`<a class="document-link" href="${setupPath}">${setup.page}</a>`));
        assert.ok(withoutBreaks.includes(`<div class="link-row accessory-step-links"><a class="button-primary text-link" href="${setupPath}">${setup.open}</a><a href="${prefix}#/buy">${lang === "en" ? "Where to buy" : props.t.buy}</a>`));
        assert.ok(withoutBreaks.includes(`<p class="install-prompt">${setup.url}</p>`));
        assert.match(withoutBreaks, new RegExp(`<button[^>]+data-copy-accessory-link[^>]*>${setup.copy}</button>`));
        assert.match(withoutBreaks, new RegExp(`<strong>“${work}”</strong>`));
        assert.match(withoutBreaks, new RegExp(`<strong>“${chat}”</strong>`));
        assert.equal((html.match(/<ol class="setup-actions" type="a">/g) ?? []).length, 3);
        const help = html.match(/<div class="details-content start-help">(.*?)<\/div>/s)[1];
        assert.ok(plain(help).startsWith(props.t.approve));
        assert.ok(!plain(help).includes(props.t.requirementGroups.screen[1][1]));
        const assistive = plain(html.slice(html.indexOf('id="assistive-touch"'), html.indexOf('class="setup-detail tapping-permissions"')));
        assert.ok(assistive.includes(labels.assistiveTouch.summary));
        assert.ok(assistive.includes(labels.assistiveTouch.steps.join("")));
        assert.ok(assistive.includes(labels.assistiveTouch.confirm));
        assert.doesNotMatch(assistive, /In SaySo, tap “Open Settings”|在 SaySo 点“打开设置”/);
      }
      assert.doesNotMatch(support + render(Privacy), /Read without scripts|无需脚本阅读|href="[^"]*(?:support|privacy)\/(?:en\/)?"/);
      assert.match(support.replace(/<wbr\s*\/?>|<\/?span\b[^>]*>/g, ""), /id="faq-start"[\s\S]*?<p>[^<]*<a href="#\/start"[^>]*>[^<]+<\/a>[^<]*<\/p><ol>/);
      for (const html of [start, support, guides]) {
        assert.ok(plain(html).includes(unmark(sharing.steps.join("")) + sharing.accessoryPrompt));
      }
      for (const html of [home, start, support, guides]) {
        assert.doesNotMatch(plain(html), legacySharingLabels);
      }
      assert.equal(sharing.steps.length, 5);
      assert.ok(plain(home).includes(unmark(sharing.short)));
      for (const html of [home, render(Requirements)]) {
        assert.ok(html.includes(`href="/${setup.path}"`));
        assert.ok(plain(html).includes(setup.open));
      }
      assert.ok(plain(home).includes(sharing.example));
      assert.ok(plain(start).includes(labels.sharingResult));
      assert.doesNotMatch(start, /View installation message|查看安装消息|desktop-install-title/);
      assert.ok(start.includes(switchingGuide));
      const connection = plain(start);
      assert.ok(connection.includes(unmark(labels.workChat)));
      assert.ok(connection.indexOf(serviceDefinition[lang]) < connection.indexOf(unmark(labels.workChat)));
      assert.ok(connection.includes(unmark(labels.connection.steps.join("") + labels.connection.recovery)));
      assert.ok(plain(start).includes(labels.sharingResult));
      assert.ok(!connection.includes(labels.install.expected));
      assert.ok(start.includes("id=\"assistive-touch\""));
      assert.equal(labels.assistiveTouch.steps.length, 7);
      assert.doesNotMatch(connection, /Settings did not open|记住你的确认|没能打开设置/);
      assert.ok(connection.includes(labels.permissions.title + labels.permissions.body));
      assert.ok(connection.indexOf(labels.permissions.title) < connection.indexOf(labels.tapping.title));
      for (const text of Object.values(labels.tapping)) assert.ok(connection.includes(text));
      assert.ok(plain(start).includes(lang === "en" ? "Start pairing" : "开始配对"));
      assert.ok(plain(start).includes(copy[lang].approve));
      assert.doesNotMatch(copy[lang].approve, /[.。]$/);
      assert.ok(plain(support).includes(copy[lang].supportBetaPending));
      assert.equal(plain(home).split(copy[lang].finalTapNote).length - 1, 1);
      assert.equal(plain(start).split(copy[lang].finalTapNote).length - 1, 1);
      assert.ok(plain(home).includes(copy[lang].sceneFinalTap));
      assert.ok(plain(guides).includes(copy[lang].finalTapNote));
      if (lang === "zh") {
        assert.ok(!plain(home).includes(copy.zh.appNameNote));
        assert.ok(connection.includes(copy.zh.appNameNote + copy.zh.keyboardNote));
        assert.ok(plain(guides).includes(copy.zh.appNameNote + copy.zh.keyboardNote));
      }
      for (const html of [home, start, guides]) {
        assert.ok(plain(html).includes(copy[lang].comparisonBody));
        assert.ok(html.includes("https://help.openai.com/en/articles/20001274-chatgpt-voice"));
      }
      assert.ok(plain(render(Licenses)).includes(copy[lang].licensesTitle + copy[lang].licensesIntro));
    }
  } finally { await server.close(); }
});

test("both support renderers use the validated invitation, including the closed state", async () => {
  const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
  try {
    const { Support, Start } = await server.ssrLoadModule("/src/App.jsx");
    const invite = "https://testflight.apple.com/join/Fixture123";
    const invalid = "https://testflight.apple.com.example.invalid/join/Fixture123";
    for (const lang of ["en", "zh"]) {
      for (const candidate of [null, invalid, invite]) {
        const config = normalizeConfig({ testFlightUrl: candidate });
        const props = { t: copy[lang], lang, config };
        for (const staticDocument of [false, true]) {
          const html = renderToStaticMarkup(createElement(Support, { ...props, staticDocument }));
          assertBetaAnchors("support-static", html, candidate);
          assert.equal(plain(html).includes(copy[lang].supportBetaPending), candidate !== invite);
          assert.equal(plain(html).includes(copy[lang].betaJoin), candidate === invite);
        }
        const start = renderToStaticMarkup(createElement(Start, props));
        assert.equal(plain(start).includes(installation[lang].install.expected), candidate === invite);
      }
    }
  } finally { await server.close(); }
});


test("new connections use iPhone confirmation and a new Work message is only a recovery step", () => {
  const { en, zh } = installation;
  assert.match(en.connection.steps.join(" "), /“Confirm connection on this iPhone”\. For an existing installation, tap “Generate connection”\./);
  assert.match(zh.connection.steps.join(" "), /“确认连接这台 iPhone”；如果服务以前已经装好，点“生成连接”。/);
  assert.doesNotMatch(en.connection.steps.join(" "), /new .?Work|“Continue current request”/);
  assert.doesNotMatch(zh.connection.steps.join(" "), /新.{0,2}工作|“继续当前请求”/);
  assert.match(unmark(en.connection.recovery), /^If the reply asks you to use a new “Work” conversation,.*“Continue current request”.*If the request has expired, tap “Start again”\./);
  assert.match(unmark(zh.connection.recovery), /^如果回复提示需要新的“工作”对话，.*“继续当前请求”。?.*请求已过期时，点“重新开始”。/);
});

test("the no-script entry contains distinct localized headings, beta status and matching document links", async () => {
  const template = await read("index.html");
  const css = await read("public/site-chrome.css");
  const invite = "https://testflight.apple.com/join/Fixture123";
  const invalid = "https://testflight.apple.com.example.invalid/join/Fixture123";
  for (const candidate of [null, invalid, invite]) {
    const html = renderEntryBeta(template, { testFlightUrl: candidate });
    assertBetaAnchors("entry", html, candidate);
    const entries = [...html.matchAll(/<main id="(en|zh)" class="shell no-script-home" lang="[^"]+">([\s\S]*?)<\/main>/g)];
    assert.deepEqual(entries.map(([, lang]) => lang), ["en", "zh"]);
    for (const [, lang, entry] of entries) {
      const suffix = lang === "en" ? "en/" : "";
      const other = lang === "en" ? "zh" : "en";
      const content = plain(entry);
      assert.equal(content.includes(copy[lang].betaPending), candidate !== invite);
      assert.equal(content.includes(copy[lang].betaJoin), candidate === invite);
      assert.ok(!content.includes(copy[other].betaPending) && !content.includes(copy[other].betaJoin));
      assert.ok(content.includes(copy[lang].subtitle));
      assert.ok(plain(entry.match(/<h1>.*?<\/h1>/s)[0]) === copy[lang].headline);
      assert.ok(plain(entry.match(/<p class="hero-subtitle">.*?<\/p>/s)[0]) === copy[lang].subtitle);
      assert.ok(entry.includes(`href="./start/${suffix}">${copy[lang].start}</a>`));
      assert.ok(entry.includes(`href="./support/${suffix}"`));
      assert.ok(entry.includes(`href="./privacy/${suffix}"`));
      for (const route of ["start", "support", "privacy"]) {
        const id = `${lang === "zh" ? "zh" : ""}/${route}`;
        const reader = html.split(`<main id="${id}"`)[1].split("</main>")[0];
        assert.ok(plain(reader).includes(lang === "zh" ? "这是无需脚本的阅读版。" : "You can read this version without JavaScript."));
        assert.ok(reader.includes(`class="reader-link" href="./${route}/${suffix}"`));
      }
    }
    assert.doesNotMatch(html, /Like having someone beside you|isn’t available to download yet|暂时不能下载使用/);
  }
  for (const [lang, suffix] of [["en", "en/"], ["zh", ""]]) {
    const start = plain(await read(`public/start/${suffix}index.html`));
    const { steps, recovery } = installation[lang].connection;
    assert.ok(start.includes(unmark(steps.join("") + recovery)));
    assert.ok(start.includes(unmark(sharingInstructions[lang].steps.join(""))));
  }
  assert.match(css, /\.no-script-entry:not\(:has\(main:target\)\) > #en,\s*\.no-script-entry > main:target \{ display: block; \}/);
});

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
  const sources = ["src/copy.js", "src/installation.js", "src/requirements.js", "public/flash/flash-copy.js",
    "public/flash/flash-dialog.js", "public/flash/index.html", "public/flash/zh.html", "scripts/install-document.mjs"];
  for (const file of sources) assert.doesNotMatch(await read(file), /‘[^’]+’/, file);
  assert.match(installation.en.tapping.askBody, /“Allow tapping”/);
  assert.match(installation.zh.tapping.askBody, /“允许帮你点”/);
  assert.match(installation.en.controlSteps[0][2], /“All installed!”/);
  assert.match(installation.en.controlSteps[1][1], /“Start pairing”/);
});
