import { readFile, readdir } from "node:fs/promises";
import { resolve, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { normalizeConfig, releaseGaps } from "../src/config.mjs";
import { installationUrl } from "../src/installation.js";

// Approved SaySo product ID as shipped in the App Store build.
const productId = "6838294498";
const betaCopy = /test\s*flight|\b(?:beta\s+(?:test(?:ing|ers?)?|sign[ -]?up|version|access|program|invitation)|(?:public|open|closed|pre)[ -]beta|(?:join|try)\s+(?:the\s+)?beta|(?:test|preview)\s+(?:build|version|release)|for testing only|coming soon|not yet (?:available )?on the app store)\b/i;
const betaChinese = /公测|内测|外测|测试版|测试邀请|测试报名|测试渠道|仅供测试|即将开放|预览版|(?:还没|尚未|暂未)上架/u;
// The privacy effective date placeholder must be replaced with the real date before publication.
const datePlaceholder = /公开当天/u;
const anchors = html => [...html.matchAll(/<a\b[^>]*\s+href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)]
  .map(([, double, single, bare]) => (double ?? single ?? bare).replaceAll("&amp;", "&"));
const visible = html => html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
  .replace(/<!--[^]*?-->|<[^>]*>/g, "").replace(/&nbsp;|&#160;/g, " ");
const hasBeta = html => {
  const text = visible(html);
  return /testflight\.apple\.com|data-beta-link/i.test(html) ||
    betaCopy.test(text) || betaChinese.test(text.replace(/\s/g, ""));
};
const appLink = url => {
  try {
    const u = new URL(url);
    return u.origin === "https://apps.apple.com" && !u.username && !u.password &&
      /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d+\/?$/i.test(u.pathname) &&
      u.pathname.replace(/\/$/, "").endsWith("/id" + productId);
  } catch {
    return false;
  }
};

async function* htmlFiles(root) {
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = resolve(root, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(path);
    else if (entry.isFile() && entry.name.endsWith(".html")) yield path;
  }
}

export async function formalReleaseGaps(root, raw, { source, readme, visit }) {
  const gaps = releaseGaps(raw);
  const config = normalizeConfig(raw);
  const expected = normalizeConfig(source);
  const same = (label, ready) => { if (!ready) gaps.push(label); };
  const read = name => readFile(resolve(root, name), "utf8");
  const json = async name => JSON.parse(await read(name));
  const html = {};
  for await (const path of htmlFiles(root)) {
    const name = relative(root, path).replaceAll("\\", "/");
    html[name] = await readFile(path, "utf8");
    same(name + " contains TestFlight or test copy", !hasBeta(html[name]));
    same(name + " still shows the effective date placeholder", !datePlaceholder.test(visible(html[name]).replace(/\s/g, "")));
    same(name + " has a different App Store product",
      anchors(html[name]).filter(href => /apps\.apple\.com/i.test(href)).every(appLink));
  }
  for (const key of ["appStoreUrl", "appStoreBadge", "appStoreBadgeZh", "supportEmail", "publisherName",
    "repositoryUrl", "privacyApproved", "quotaVerified", "releaseReady"]) {
    same("artifact " + key + " differs from approved site config", config[key] === expected[key]);
  }
  same("configured App Store URL must be the SaySo product", appLink(config.appStoreUrl));
  same("TestFlight invitation is still configured", raw.testFlightUrl == null && source.testFlightUrl == null);
  same("official installer must point to the integrated flash guide", config.installerPath === "./flash/");
  same("publisher name is blank", Boolean(config.publisherName?.trim()));
  const download = (name, hrefs) => {
    same(name + " missing SaySo App Store download link", hrefs.includes(config.appStoreUrl));
    same(name + " has a different App Store product", hrefs.filter(href => /apps\.apple\.com/i.test(href)).every(appLink));
  };
  function requireLinks(name, body, required) {
    const hrefs = anchors(body ?? "");
    for (const link of required) same(name + " missing expected link", hrefs.includes(link));
  }
  for (const [name, up, suffix] of [["index.html", "./", "en/"], ["zh/index.html", "../", ""]]) {
    download(name, anchors(html[name] ?? ""));
    requireLinks(name, html[name], ["start/", "privacy/", "support/"].map(page => up + page + suffix));
  }
  const readmeLinks = [...readme.matchAll(/\]\((https:\/\/[^\s)]+)\)/g)].map(([, href]) => href);
  download("README.md", readmeLinks.map(href =>
    appLink(href) && appLink(config.appStoreUrl) ? config.appStoreUrl : href));
  same("README.md missing public installation link",
    readmeLinks.some(href => href.replace(/\/$/, "") === installationUrl));
  same("README.md contains TestFlight or test copy", !hasBeta(readme));

  for (const suffix of ["", "en/"]) {
    const start = "start/" + suffix + "index.html";
    const support = "support/" + suffix + "index.html";
    const privacy = "privacy/" + suffix + "index.html";
    download(start, anchors(html[start] ?? ""));
    requireLinks(support, html[support], ["mailto:" + config.supportEmail]);
    requireLinks(privacy, html[privacy], ["mailto:" + config.supportEmail]);
    same(privacy + " does not identify the configured publisher",
      Boolean(config.publisherName && visible(html[privacy] ?? "").includes(config.publisherName)));
  }

  for (const locale of ["en", "zh"]) {
    const section = [...(html["install/index.html"] ?? "").matchAll(/<section\b[^>]*data-locale="(en|zh)"[^>]*>([\s\S]*?)<\/section>/g)]
      .filter(([, lang]) => lang === locale);
    same("install page missing or duplicating " + locale + " section", section.length === 1);
    if (section.length === 1) {
      requireLinks("install page " + locale, section[0][2], ["./sayso-" + source.serviceVersion + ".zip",
        ...(locale === "zh" ? ["../start/", "../flash/zh.html", "../privacy/", "../support/"]
          : ["../start/en/", "../flash/", "../privacy/en/", "../support/en/"])]);
    }
  }

  try {
    const firmware = await json("flash/firmware/release.json");
    const manifest = await json("flash/firmware/manifest.json");
    if (!/^sayso-c124-[a-z0-9.-]+\.bin$/i.test(firmware.file)) throw Error("firmware path");
    const image = await readFile(resolve(root, "flash/firmware", firmware.file));
    const policy = await import(pathToFileURL(resolve(root, "flash/flash-policy.js")).href);
    await policy.verifyBundle(manifest, firmware, image);
    same("firmware image is not a merged ESP32-S3 image",
      image[0] === 0xe9 && image[12] === 9 && image[13] === 0);
    same("firmware public release approval",
      firmware.hardwareValidated === true && firmware.publicationApproved === true &&
      policy.canInstall(firmware, {secure: true, serial: true, verified: true, installerLoaded: true}));
    for (const name of ["flash/index.html", "flash/zh.html"]) {
      same(name + " firmware version or digest mismatch",
        html[name]?.includes('<dd id="version">' + firmware.version + "</dd>") &&
        html[name]?.includes('<code id="sha256">' + firmware.sha256 + "</code>"));
    }
  } catch {
    gaps.push("firmware manifest, image, digest or flash policy failed verification");
  }

  if (!gaps.length) {
    await visit((name, body) => {
      same(name + " contains TestFlight or test copy", !hasBeta(body));
      same(name + " still shows the effective date placeholder", !datePlaceholder.test(visible(body).replace(/\s/g, "")));
      const lang = name.endsWith("/zh") ? "zh-CN" : "en";
      same(name + " failed to render in the requested language",
        /<main\b/.test(body) && body.includes('<html lang="' + lang + '"'));
      same(name + " has a different App Store product", anchors(body)
        .filter(href => /apps\.apple\.com/i.test(href)).every(appLink));
      if (/^(home|start)\//.test(name)) download(name, anchors(body));
      if (/^(support|privacy)\//.test(name)) {
        requireLinks(name, body, ["mailto:" + config.supportEmail]);
      }
    });
  }
  return gaps;
}
