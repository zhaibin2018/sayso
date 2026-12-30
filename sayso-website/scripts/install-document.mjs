import siteConfig from "../public/site-config.json" with { type: "json" };
import { normalizeConfig, visitScript } from "../src/config.mjs";
import { installationUrl, serviceDefinition } from "../src/installation.js";
import { pageHref } from "../src/pages.js";
import { proseHTML } from "../public/prose.js";

const copy = {
  en: {
    title: "Install or update the SaySo service",
    first: ["First-time setup", ": On your iPhone, open SaySo, tap “ChatGPT”, then “Connect ChatGPT”, and send the message SaySo filled in for you. ChatGPT installs it for you."],
    update: ["Update", ": When SaySo says your service has an update, tap it and send the message SaySo filled in for you. When ChatGPT says it’s done, go back to SaySo. You won’t need to reconnect."],
    safety: "Only send the message SaySo filled in for you. Don’t use install links from anywhere else.",
    noApp: ["Don’t have the app yet? See the ", "setup guide", "."],
    chatgpt: ["For ChatGPT", ": Download ", ", unzip it, and open INSTALL.md inside. To connect or install, follow only “Install SaySo”. To install only the skills, follow only “Install the skills”. To update, follow only “Update SaySo” and never create a new Site."],
    nav: ["Setup guide", "Troubleshooting", "Privacy", "Set up the accessory"],
  },
  zh: {
    title: "安装或更新 SaySo 服务",
    first: ["第一次安装", "：在 iPhone 上打开 SaySo，点“ChatGPT”，再点“连接 ChatGPT”，发送已填好的消息。ChatGPT 会替你安装。"],
    update: ["更新", "：SaySo 提示服务有新版本时，点它，在 ChatGPT 里发送已填好的消息。等 ChatGPT 说更新好了，再回到 SaySo。不用重新连接。"],
    safety: "只发送 SaySo 里填好的消息，不要用别处给的安装网址。",
    noApp: ["还没装 App？看“", "安装指南", "”。"],
    chatgpt: ["给 ChatGPT", "：下载 ", " ，解压，打开里面的 INSTALL.md。用户要连接或安装，只照“Install SaySo”做；用户只要装技能，只照“Install the skills”做；用户要更新，只照“Update SaySo”做，不要新建站。"],
    nav: ["安装指南", "遇到问题", "隐私", "准备配件"],
  },
};

export function renderInstallDocument(version, config = normalizeConfig(siteConfig)) {
  const file = `sayso-${version}.zip`;
  const section = (lang) => {
    const c = copy[lang];
    const zh = lang === "zh";
    const link = (page, name) => `<a href="${pageHref(page, lang, "../")}">${name}</a>`;
    const nav = ["start", "support", "privacy", "flash"].map((page, i) => link(page, c.nav[i])).join("");
    const step = ([label, text]) => `<p><strong>${label}</strong>${proseHTML(text)}</p>`;
    const [noAppBefore, noAppLabel, noAppAfter] = c.noApp;
    const noApp = `<p>${proseHTML(noAppBefore)}${link("start", noAppLabel)}${proseHTML(noAppAfter)}</p>`;
    // ChatGPT may read this paragraph as raw HTML, so the address and instructions stay unbroken text.
    const [label, before, after] = c.chatgpt;
    const chatgpt = `<p><strong>${label}</strong>${before}<a href="./${file}">${installationUrl}/${file}</a>${after}</p>`;
    return `<section id="${lang}" data-locale="${lang}" lang="${zh ? "zh-CN" : "en"}"><h1>${proseHTML(c.title)}</h1><p>${proseHTML(serviceDefinition[lang])}</p>${step(c.first)}${step(c.update)}<p>${proseHTML(c.safety)}</p>${noApp}${chatgpt}<footer>${nav}</footer></section>`;
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Install or update the SaySo service</title><link rel="icon" sizes="32x32" href="../assets/sayso-32.png"><link rel="stylesheet" href="../site-chrome.css"><link rel="stylesheet" href="./install.css"><script type="module" src="./install.js"></script>${visitScript(config, "../")}</head><body><header><a href="../">SaySo</a><nav><a href="#en" data-install-language="en" lang="en">English</a><a href="#zh" data-install-language="zh" lang="zh-CN">中文</a></nav></header><main>${section("en")}${section("zh")}</main></body></html>\n`;
}
