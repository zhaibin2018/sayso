// What every finished public page must satisfy. `npm test` runs it on the files,
// check-integrated-http.mjs on the assembled site as it is served.

// Written out on purpose: these addresses are public, so a changed page table must not move them unnoticed.
// Each lists words a reader without scripts has to find.
const account = "SaySo works with free or paid Claude accounts and ChatGPT Plus or Pro, but not with ChatGPT Free or Go right now. To use Claude, you must be at least 18 and have a free Cloudflare account, which you can create during setup.";
const accountZh = "SaySo 支持 Claude 免费或付费账号，以及 ChatGPT Plus 或 Pro；ChatGPT Free 和 Go 目前用不了。用 Claude 要年满 18 岁，还要一个免费的 Cloudflare 账号，安装时可以当场注册。";
const definition = "SaySo – Talk & Tap is an iPhone app that lets Claude or ChatGPT see your screen while you talk. With a small USB-C accessory, sold separately, the AI can also tap, type and scroll for you when you allow it.";
const definitionZh = "SaySo – Talk & Tap 是一款 iPhone App：你说话时，Claude 或 ChatGPT 能看到你的屏幕。再接上一个另购的 USB-C 小配件，你允许后，AI 还能帮你点按、打字、滑动。";
const disclaimer = "SaySo is independent and not affiliated with, endorsed by or sponsored by Anthropic, OpenAI, Cloudflare, M5Stack or Apple.";
const disclaimerZh = "SaySo 是独立产品，与 Anthropic、OpenAI、Cloudflare、M5Stack、Apple 没有关联，也未获其认可或赞助。";
export const publicPages = {
  "": ["Talk. It taps.", "A free Claude account works, or ChatGPT Plus or Pro. Tapping takes a small accessory, sold separately.", "It taps only when you allow it, on an iPhone 15 or later.", "ChatGPT Free and Go don’t work right now.", "This isn’t guaranteed, so watch while it works.",
    "No jailbreak needed.", definition],
  "zh/": ["你说， 它来点。", "免费的 Claude 账号也能用，ChatGPT 要 Plus 或 Pro。想让它点，要另买一个小配件。", "你允许了，它才动手；让它点要 iPhone 15 及以后机型。", "ChatGPT Free 和 Go 目前用不了。", "不能保证每次都会这样，请看着它操作。",
    "不用越狱。", definitionZh],
  "start/en/": ["Setup guide", "SaySo works with free or paid Claude accounts and ChatGPT Plus or Pro, but not with ChatGPT Free or Go right now.", "With Claude, you must be at least 18, and you’ll need a free Cloudflare account. It hosts your own small service, which Claude uses to see your screen. You can sign up during setup, and there’s no Cloudflare app to install. You don’t need this account with ChatGPT.", "then “ChatGPT”, then “Connect ChatGPT”.", "For payments, orders, sending and deleting, make the final tap yourself."],
  "start/": ["安装指南", "SaySo 支持 Claude 免费或付费账号，以及 ChatGPT Plus 或 Pro；ChatGPT Free 和 Go 目前用不了。", "用 Claude 要年满 18 岁，还要一个免费的 Cloudflare 账号，用来放你自己的小服务，Claude 靠它看到你的屏幕。安装时当场注册就行，不用装 Cloudflare 的 App。用 ChatGPT 不需要这个账号。", "再点“ChatGPT”，然后点“连接 ChatGPT”。", "付款、下单、发送和删除，最后一下请你自己点。"],
  "requirements/en/": [account, "A computer, only to set up the accessory"],
  "requirements/": [accountZh, "一台电脑，只在装配件程序时用"],
  "buy/en/": ["C124", "DigiKey", account],
  "buy/": ["C124", "DigiKey", accountZh],
  "guides/en/": ["User guide", "Stop tapping", "End sharing before you enter or view card numbers, passwords or verification codes."],
  "guides/": ["使用指南", "停止帮你点", "输入或查看卡号、密码、验证码之前，先结束共享。"],
  "support/en/": ["saysoapp.help@gmail.com", "How do I make it stop?"],
  "support/": ["saysoapp.help@gmail.com", "怎么让它停下？"],
  "flash/": ["Set up the accessory", "M5Stack AtomS3 Lite (C124)"],
  "flash/zh.html": ["准备配件", "M5Stack AtomS3 Lite（C124）"],
  "privacy/en/": ["1. What is collected and where it goes"],
  "privacy/": ["1. 收集什么，发到哪里"],
  "terms/en/": ["8. Changes"],
  "terms/": ["8. 更新"],
  "licenses/en/": ["FSL-1.1-ALv2"],
  "licenses/": ["FSL-1.1-ALv2"],
};
const pairs = Object.keys(publicPages).reduce((all, address, i, list) => i % 2 ? all : [...all, [address, list[i + 1]]], []);

const decode = (text) => text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"')
  .replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
export const visibleText = (html) => decode(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, "").replace(/<!--[\s\S]*?-->|<[^>]*>/g, ""));
const attribute = (tag, name) => { const value = tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]; return value === undefined ? undefined : decode(value); };
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];

/**
 * @param html    page address -> HTML, for every address in publicPages
 * @param siteUrl where the site is published, ending in "/"
 * @param exists  whether another file of the site exists, by address
 */
export function pageProblems(html, siteUrl, exists) {
  const problems = [];
  const expect = (ok, message) => { if (!ok) problems.push(message); };
  const seen = { title: new Map(), description: new Map() };
  for (const [en, zh] of pairs) for (const [address, lang] of [[en, "en"], [zh, "zh-CN"]]) {
    const name = "/" + address;
    const page = html[address];
    if (!page) { problems.push(`${name}: missing`); continue; }
    const head = page.slice(0, page.indexOf("</head>"));
    const text = visibleText(page.slice(page.indexOf("<body")));
    expect(page.includes(`<html lang="${lang}">`), `${name}: language is not ${lang}`);
    expect(tags(page, "h1").length === 1, `${name}: needs exactly one H1`);
    for (const words of publicPages[address]) expect(text.includes(words), `${name}: missing “${words}”`);
    expect(text.includes(lang === "en" ? disclaimer : disclaimerZh), `${name}: missing the independence statement`);

    const titles = [...head.matchAll(/<title>([^<]*)<\/title>/g)].map(([, value]) => decode(value));
    const descriptions = tags(head, "meta").filter((tag) => attribute(tag, "name") === "description").map((tag) => attribute(tag, "content"));
    for (const [kind, values] of [["title", titles], ["description", descriptions]]) {
      expect(values.length === 1 && values[0], `${name}: needs one ${kind}`);
      expect(!seen[kind].has(values[0]), `${name}: same ${kind} as /${seen[kind].get(values[0])}`);
      seen[kind].set(values[0], address);
    }
    expect(lang !== "en" || descriptions[0]?.length <= 160, `${name}: description is too long`);

    const links = tags(head, "link");
    const canonical = links.filter((tag) => attribute(tag, "rel") === "canonical").map((tag) => attribute(tag, "href"));
    expect(canonical.length === 1 && canonical[0] === siteUrl + address, `${name}: canonical does not point to itself`);
    const alternates = Object.fromEntries(links.filter((tag) => attribute(tag, "rel") === "alternate")
      .map((tag) => [attribute(tag, "hreflang"), attribute(tag, "href")]));
    for (const [hreflang, target] of [["en", en], ["zh-CN", zh], ["x-default", en]])
      expect(alternates[hreflang] === siteUrl + target, `${name}: hreflang ${hreflang} does not point to /${target}`);
  }

  // Follow plain links from the home page, the way a reader or crawler without scripts would.
  const reached = new Set([""]);
  for (const address of reached) {
    for (const tag of tags(html[address] ?? "", "a")) {
      const href = attribute(tag, "href") ?? "";
      const target = new URL(href, siteUrl + address);
      if (!target.href.startsWith(siteUrl)) {
        expect(/^(https|mailto):$/.test(target.protocol), `/${address}: bad link ${href}`);
        continue;
      }
      expect(!/^#\/|^#zh\//.test(target.hash), `/${address}: old link ${href}`);
      const to = target.pathname.slice(new URL(siteUrl).pathname.length);
      if (html[to] === undefined) { expect(exists(to), `/${address}: broken link ${href}`); continue; }
      const id = decodeURIComponent(target.hash.slice(1));
      // #en on the home page only tells entry.js which language was chosen.
      expect(!id || (to === "" && id === "en") || html[to].includes(` id="${id}"`), `/${address}: no such place ${href}`);
      reached.add(to);
    }
  }
  for (const address of Object.keys(publicPages)) expect(reached.has(address), `/${address}: not reachable from the home page`);
  return problems;
}
