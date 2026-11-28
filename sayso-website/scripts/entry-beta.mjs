import { normalizeConfig } from "../src/config.mjs";
import { copy } from "../src/copy.js";
import { proseHTML } from "../public/prose.js";

export function renderEntryBeta(html, invitationConfig) {
  const { testFlightUrl } = normalizeConfig(invitationConfig);
  for (const lang of ["en", "zh"]) {
    const marker = `<!-- no-script-beta-${lang} -->`;
    if (!html.includes(marker)) throw new Error(`Missing ${lang} no-script beta marker`);
    const t = copy[lang];
    const banner = testFlightUrl
      ? `<a class="button-primary" href="${testFlightUrl}" data-beta-link="entry" target="_blank" rel="noopener noreferrer"><span>${proseHTML(t.betaJoin)}</span><span aria-hidden="true"> ↗</span></a>`
      : `<p class="preview-banner"><span>${proseHTML(t.betaPending)}</span></p>`;
    html = html.replace(marker, banner);
    html = html.replace(`<!-- no-script-heading-${lang} -->`,
      `<h1>${proseHTML(t.headline)}</h1><p class="hero-subtitle">${proseHTML(t.subtitle)}</p>`);
  }
  const readers = ["start", "support", "privacy"].flatMap(route => ["en", "zh"].map(lang => {
    const zh = lang === "zh";
    const title = proseHTML(copy[lang][route]);
    const description = proseHTML(zh ? "这是无需脚本的阅读版。" : "You can read this version without JavaScript.");
    const bodyLink = proseHTML(zh ? `阅读${copy[lang][route]}正文` : `Read the ${copy[lang][route].toLowerCase()} page`);
    return `<main id="${zh ? "zh" : ""}/${route}" class="shell no-script-home" lang="${zh ? "zh-CN" : "en"}"><h1>${title}</h1><p>${description}</p><nav aria-label="${zh ? "站点导航" : "Site navigation"}"><a class="reader-link" href="./${route}/${zh ? "" : "en/"}">${bodyLink}</a><a href="#${lang}">${zh ? "首页" : "Home"}</a><a href="#${zh ? "" : "zh"}/${route}" lang="${zh ? "en" : "zh-CN"}">${zh ? "English" : "中文"}</a></nav></main>`;
  })).join("\n");
  return html.replace("<!-- no-script-readers -->", readers);
}
