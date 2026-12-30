// The one list of public pages. Addresses, links, titles, descriptions and the sitemap all come from here.
import { flashCopy } from "../public/flash/flash-copy.js";

// Changing the domain means changing this line.
export const siteUrl = "https://saysotalktap.com/";

const page = (id, zh, en) => ({
  zh: { path: `${id}/`, title: `${zh[0]}｜SaySo – Talk & Tap`, description: zh[1] },
  en: { path: `${id}/en/`, title: `${en[0]} | SaySo – Talk & Tap`, description: en[1] },
});

export const pages = {
  home: {
    zh: {
      path: "zh/",
      title: "SaySo – Talk & Tap｜让 Claude 或 ChatGPT 看屏幕、帮你操作的 iPhone App",
      description: "SaySo 让 Claude 或 ChatGPT 在实时语音对话里看屏幕、帮你操作。帮你操作要你允许，还要 iPhone 15 及以后机型和另购的小配件。Claude 甚至免费账号也能用，ChatGPT 要 Plus 及以上。App Store 可下载。",
    },
    en: {
      path: "",
      title: "SaySo – Talk & Tap | iPhone app that lets Claude or ChatGPT see and tap your screen",
      description: "SaySo lets Claude (even free) or ChatGPT Plus and up see and tap your screen in a real-time voice chat. Tapping needs an iPhone 15 or later and an accessory.",
    },
  },
  start: page("start",
    ["安装指南：装 App、连 Claude 或 ChatGPT、装配件", "先装 SaySo、连接 Claude 或 ChatGPT，让它看到屏幕；配件到了再装好，让它帮你点。用 ChatGPT 要 Plus 及以上。"],
    ["Set up SaySo on your iPhone", "Install SaySo and connect Claude or ChatGPT so it can see your screen, then add the accessory so it can tap. ChatGPT needs Plus or higher."]),
  requirements: page("requirements",
    ["需要准备什么", "帮你点需要 iPhone 15 及以后机型、M5Stack AtomS3 Lite（C124）配件，账号用 Claude（甚至免费账号也能用）或 ChatGPT Plus 及以上。这里有完整清单。"],
    ["What you’ll need", "Tapping needs an iPhone 15 or later, an M5Stack AtomS3 Lite (C124), and Claude (even free) or ChatGPT Plus and up. See the full list."]),
  buy: page("buy",
    ["去哪里买 AtomS3 Lite（C124）配件", "SaySo 让 Claude 或 ChatGPT 在 iPhone 上帮你点，用的配件是 M5Stack AtomS3 Lite（C124）。按国家和地区找店，认清型号，别买成外形相近的几款。"],
    ["Where to buy the AtomS3 Lite (C124)", "The accessory that lets Claude or ChatGPT tap on your iPhone with SaySo is the M5Stack AtomS3 Lite (C124). Find a store by country and avoid look-alikes."]),
  guides: page("guides",
    ["可以怎么说、怎么让它停", "可以让 Claude 或 ChatGPT 在 iPhone 上帮你做什么，怎么开始、怎么停，哪些画面它看不到，以及为什么要看着它操作。"],
    ["What to say and how to stop", "Things to ask Claude or ChatGPT to do on your iPhone, how to start and stop, which screens it can’t see, and why to watch while it works."]),
  support: page("support",
    ["连不上、看不到、点不了怎么办", "SaySo 连不上、Claude 或 ChatGPT 看不到屏幕、不帮你点，或配件配对不成功？按这里的步骤一项项查，还不行就写邮件给我们。"],
    ["Can’t connect, share or tap?", "Claude or ChatGPT can’t see your screen or tap, or SaySo won’t connect? Check these steps for the app and the accessory, or email us."]),
  flash: {
    zh: {
      path: "flash/zh.html",
      title: flashCopy.zh.documentTitle,
      description: "在电脑上用 Chrome 或 Edge，给 M5Stack AtomS3 Lite（C124）装好配件程序，再和 iPhone 配对。需要一根能传数据的 USB-C 线。",
    },
    en: {
      path: "flash/",
      title: flashCopy.en.documentTitle,
      description: "Use Chrome or Edge on a computer to set up your M5Stack AtomS3 Lite (C124), then pair it with your iPhone. You’ll need a USB-C data cable.",
    },
  },
  privacy: page("privacy",
    ["隐私政策", "用 SaySo 共享 iPhone 屏幕时，画面发到哪里、存什么、存多久，怎么停止共享，哪些能删除。"],
    ["Privacy policy", "Where your iPhone screen goes when you share it with SaySo, what is stored and for how long, how to stop sharing, and what you can delete."]),
  terms: page("terms",
    ["条款和重要提示", "使用 SaySo 的条款：AI 会出错，最后一步请自己做，哪些情况不要用，以及哪些事由你负责。"],
    ["Terms and important notices", "The terms for using SaySo: AI can make mistakes, do the last step yourself, when not to use it, and what you’re responsible for."]),
  licenses: page("licenses",
    ["许可说明", "SaySo 的源代码许可、商标说明，以及官网用到的第三方软件。"],
    ["Licenses", "The source code license, trademark notice and third-party software used by the SaySo website."]),
};

/** The way back to the site root from a page, e.g. "../../" from start/en/. */
export const pagePrefix = (id, lang) => "../".repeat(pages[id][lang].path.split("/").length - 1) || "./";

/** Every internal link is built here. `prefix` leads from the current page to the site root. */
export const pageHref = (id, lang, prefix) => prefix + pages[id][lang].path;
