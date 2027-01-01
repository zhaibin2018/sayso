// Every public page is written here as complete HTML: header, content and footer read without scripts.
import { createServer } from "vite";
import react from "@vitejs/plugin-react";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { createElement } from "react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderInstallDocument } from "./install-document.mjs";
import { pagePictures } from "./still-picture.mjs";
import { siteBase } from "./assemble-pages.mjs";
import { flashCopy } from "../public/flash/flash-copy.js";
import { normalizeConfig, visitScript } from "../src/config.mjs";
import { definition } from "../src/home-copy.js";
import { pageHref, pagePrefix, pages, siteUrl } from "../src/pages.js";
import { proseHTML } from "../public/prose.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const languages = ["zh", "en"];
const htmlLang = (lang) => (lang === "zh" ? "zh-CN" : "en");
const escape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const write = async (file, text) => {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await writeFile(path.join(root, file), text);
};
// Runs before anything is drawn, so a saved appearance never flashes. Same rule as site-preferences.js.
const themeScript = `<script>{let t;try{t=localStorage.getItem("sayso-theme")}catch{}document.documentElement.dataset.theme=/^(dark|light)$/.test(t)?t:matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"}</script>`;

/** What search engines and share previews read, plus the shared appearance. */
function headTags(id, lang, config) {
  const { path: address, title, description } = pages[id][lang];
  const appId = config.appStoreUrl?.match(/\/id(\d+)\/?$/)[1];
  const image = siteUrl + "assets/sayso-social.png";
  const meta = (kind, values) => Object.entries(values)
    .map(([name, content]) => `<meta ${kind}="${name}" content="${escape(content)}">`);
  const alternate = (hreflang, target) => `<link rel="alternate" hreflang="${hreflang}" href="${siteUrl}${pages[id][target].path}">`;
  return [
    `<title>${escape(title)}</title>`,
    ...meta("name", { description, ...(appId && { "apple-itunes-app": `app-id=${appId}` }) }),
    `<link rel="canonical" href="${siteUrl}${address}">`,
    alternate("en", "en"), alternate("zh-CN", "zh"), alternate("x-default", "en"),
    ...meta("property", {
      "og:type": "website", "og:url": siteUrl + address, "og:title": title, "og:description": description,
      "og:image": image, "og:image:width": "1200", "og:image:height": "630",
      "og:image:alt": "SaySo – Talk & Tap: Just say so. It taps for you.",
    }),
    ...meta("name", { "twitter:card": "summary_large_image" }),
    themeScript,
    visitScript(config, pagePrefix(id, lang)),
  ].join("\n");
}

/** Tells search engines which of the products called SaySo this one is. Read as text, never run. */
const structuredData = (lang, config) => `<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "MobileApplication",
  name: "SaySo – Talk & Tap",
  url: siteUrl + pages.home[lang].path,
  description: definition[lang],
  operatingSystem: "iOS 26 or later",
  applicationCategory: "UtilitiesApplication",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  ...(config.appStoreUrl && { installUrl: config.appStoreUrl }),
  sameAs: ["https://www.youtube.com/@saysotalktap"],
}).replaceAll("<", "\\u003c")}</script>`;

/** The site name Google shows in results. Google reads it only from the home page at the domain root. */
const siteName = `<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "SaySo – Talk & Tap",
  alternateName: ["SaySo", new URL(siteUrl).host],
  url: siteUrl,
})}</script>`;

// This renderer only loads SSR modules. Avoid the browser config's client warmup
// and watcher: writing the generated pages must not start a new dependency scan
// while the short-lived renderer is closing.
const server = await createServer({
  configFile: false,
  root,
  plugins: [react()],
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
try {
  const { Page } = await server.ssrLoadModule("/src/App.jsx");
  const { SiteHeader, SiteFooter, NotFound } = await server.ssrLoadModule("/src/SiteChrome.jsx");
  const { copy } = await server.ssrLoadModule("/src/copy.js");
  const rawConfig = JSON.parse(await readFile(path.join(root, "public/site-config.json"), "utf8"));
  const config = normalizeConfig(rawConfig);
  const render = (Component, props) => renderToStaticMarkup(createElement(Component, props));
  await write("public/install/index.html", renderInstallDocument(rawConfig.serviceVersion));
  await copyFile(path.join(root, "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"),
    path.join(root, "public/assets/inter-latin.woff2"));

  for (const id of Object.keys(pages).filter((id) => id !== "flash")) {
    for (const lang of languages) {
      const home = id === "home";
      const prefix = pagePrefix(id, lang);
      const props = { page: id, lang, config };
      const languageLinks = Object.fromEntries(languages.map((other) => [other, pageHref(id, other, prefix)]));
      // The root address guesses a language, so the way back to English says so.
      if (home) languageLinks.en += "#en";
      const scripts = home
        ? `<script type="application/json" id="page-data">${JSON.stringify(props).replaceAll("<", "\\u003c")}</script>
<script type="module" src="/src/main.jsx"></script>`
        : `<script type="module">import { initSiteChrome } from "${prefix}site-chrome.js"; initSiteChrome();</script>${
          { start: `\n<script type="module">import { startFigures } from "${prefix}start-art.js"; startFigures();</script>`,
            support: `\n<script type="module" src="${prefix}support.js"></script>` }[id] ?? ""}`;
      const content = home ? renderToString(createElement(Page, props)) : render(Page, { ...props, pictures: pagePictures(id, lang, prefix) });
      const file = home ? "" : "public/";
      await write(file + pages[id][lang].path + "index.html", `<!doctype html>
<html lang="${htmlLang(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${home && lang === "en" ? `<script src="${prefix}entry.js"></script>\n` : ""}${headTags(id, lang, config)}${home ? "\n" + structuredData(lang, config) : ""}${home && lang === "en" ? "\n" + siteName : ""}
<link rel="icon" sizes="32x32" href="${prefix}assets/sayso-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="${prefix}assets/sayso-180.png">
<link rel="stylesheet" href="${prefix}site-chrome.css">
<link rel="stylesheet" href="${prefix}document.css">
</head>
<body>
<a class="skip-link" href="#main-content">${copy[lang].skip}</a>
${render(SiteHeader, { lang, page: id, prefix, languageLinks })}
<main id="main-content" class="${home ? "" : "shell "}route-${id}" tabindex="-1">${content}</main>
${render(SiteFooter, { lang, prefix })}
${scripts}
</body>
</html>
`);
    }
  }

  await write("public/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.values(pages).flatMap((page) => languages.map((lang) => `  <url><loc>${siteUrl}${page[lang].path}</loc></url>`)).join("\n")}
</urlset>
`);

  const base = siteBase();
  const errorParts = ["en", "zh"].map((lang) => {
    const header = render(SiteHeader, { lang, prefix: base, languageLinks: { en: "#en", zh: "#zh" } });
    return `<section id="${lang}" lang="${htmlLang(lang)}"><a class="skip-link" href="#error-${lang}">${copy[lang].skip}</a>${header}<main id="error-${lang}" class="shell route-not-found" tabindex="-1">${render(NotFound, { lang, prefix: base })}</main></section>`;
  });
  await write("public/404.html", `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found · SaySo</title>${themeScript}<link rel="icon" href="${base}assets/sayso-88.png"><link rel="stylesheet" href="${base}site-chrome.css"><script type="module" src="${base}site-not-found.js"></script></head><body class="static-site error-page">${errorParts.join("")}</body></html>\n`);

  // The accessory page is written by hand. Only its marked parts, texts and release facts are filled in.
  const flashHeaders = ["en", "zh"].map((lang) => render(SiteHeader, {
    lang, page: "start", prefix: "../", languageLinks: { en: "./", zh: "./zh.html" },
  }));
  const flashFooters = ["en", "zh"].map((lang) => render(SiteFooter, { lang, prefix: "../" }));
  const flashRelease = JSON.parse(await readFile(path.join(root, "public/flash/firmware/release.json"), "utf8"));
  for (const lang of languages) {
    const file = lang === "zh" ? "public/flash/zh.html" : "public/flash/index.html";
    let html = await readFile(path.join(root, file), "utf8");
    for (const [name, content] of Object.entries({
      "site-head": headTags("flash", lang, config),
      "site-header": flashHeaders.join(""),
      "site-footer": flashFooters.join(""),
    })) {
      const marker = new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`);
      if (!marker.test(html)) throw new Error(`Missing ${name} marker in ${file}`);
      html = html.replace(marker, (_, open, close) => open + content + close);
    }
    await write(file, html
      .replace(/(<([\w-]+)\b[^>]* data-copy="([^"]+)"[^>]*>)[\s\S]*?(<\/\2>)/g,
        (_, open, _tag, key, close) => open + proseHTML(flashCopy[lang][key]) + close)
      .replace(/(<dd id="version">)[^<]*/, (_, open) => open + escape(flashRelease.version))
      .replace(/(<code id="sha256">)[^<]*/, (_, open) => open + escape(flashRelease.sha256)));
  }
} finally { await server.close(); }
