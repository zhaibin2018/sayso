import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { installation } from "../src/installation.js";
import { requirements } from "../src/requirements.js";
import { documentParts, guidesText, privacyText, supportText } from "../src/document-text.js";
import { flashCopy } from "../public/flash/flash-copy.js";

const approved = {
  en: {
    quota: "SaySo’s free plan includes 10 tapping sessions a month. A session starts with the AI’s first successful tap or other action and lasts until sharing ends. Letting it see your screen never uses a session. SaySo Pro has no monthly tapping limit.",
    setup: "The first setup takes about 10 minutes.",
    oldQuota: /10 minutes have passed|30 minutes|timers|multiple actions per session/,
    developer: "Screen images aren’t automatically sent to the SaySo developer, and they don’t pass through servers the developer operates.",
    retention: "an image can stay longer, with no guaranteed maximum.",
    ended: "Once your service is told, it deletes any image it still holds from that share.",
    daily: "In Claude, start a real-time voice chat: tap the sound-wave button at the far right of the message box, not the mic to its left. In ChatGPT, first send the message that’s already filled in, then start Voice in the same conversation.",
    retry: "In SaySo, tap “Continue current request”. A connection request lasts 15 minutes. If yours expires, tap “Start again”.",
    eligibility: "SaySo works with Claude, even with a free account. ChatGPT needs Plus or higher; Free and Go don’t work right now. To use Claude, you must be at least 18 and have a free Cloudflare account, which you can create during setup.",
    idle: "sharing ends if the AI doesn’t use it for 15 minutes",
    old: /only the latest screen image|recognized text can no longer be read after 15 seconds/i,
  },
  zh: {
    quota: "SaySo 免费版每月有 10 次“帮你点”。一次共享里，AI 第一次操作成功才算 1 次，之后不再算。看屏幕不算次数。SaySo Pro 的帮你点没有每月次数上限。",
    setup: "第一次安装约 10 分钟。",
    oldQuota: /超过 10 分钟|30 分钟|计时|每次可以连着操作/,
    developer: "画面不会自动发给 SaySo 开发者，也不经过开发者运营的服务器。",
    retention: "图可能留得更久，没有保证的上限。",
    ended: "服务收到通知后，会删掉这次共享还留着的图。",
    daily: "用 Claude，开实时语音对话：点输入框最右边的声波按钮，不是它左边的麦克风。用 ChatGPT，先发送已经填好的消息，再在同一对话开启语音。",
    retry: "回 SaySo 点“继续当前请求”。连接请求 15 分钟内有效，过期就点“重新开始”。",
    eligibility: "用 Claude，甚至免费账号也能用；用 ChatGPT 要 Plus 及以上，Free 和 Go 目前用不了。用 Claude 要年满 18 岁，还要一个免费的 Cloudflare 账号，安装时可以当场注册。",
    idle: "默认 15 分钟没用，共享会自动结束",
    old: /只保留最新一张|识别出的文字 15 秒/,
  },
};

for (const [lang, expected] of Object.entries(approved)) {
  const { sections } = documentParts(privacyText[lang]);
  // Found by number or id, because unnumbered sections sit between the numbered ones.
  const section = (n) => JSON.stringify(sections.find(({ title }) => title.startsWith(n + ". ")).blocks);

  test(lang + " uses the approved quota and keeps the two distinct privacy clocks", () => {
    assert.equal(requirements[lang].feeParagraphs[0], expected.quota);
    assert.doesNotMatch(requirements[lang].feeParagraphs.join(" "), expected.oldQuota);
    // The connection request and an idle share end by themselves, each after its own 15 minutes.
    assert.ok(installation[lang].connection.recovery.includes(expected.retry));
    const answer = documentParts(supportText[lang]).sections.find(({ id }) => id === "faq-see-screen");
    assert.ok(JSON.stringify(answer.blocks).includes(expected.idle), JSON.stringify(answer.blocks));
  });

  test(lang + " privacy describes conditional read access and unbounded retention", () => {
    assert.ok(JSON.stringify(sections.find(({ id }) => id === "at-a-glance").blocks).includes(expected.developer));
    assert.ok(section(2).includes(expected.retention));
    assert.doesNotMatch(section(2), expected.old);
    assert.ok(section(3).includes(expected.ended));
  });

  test(lang + " first setup and daily instructions use the approved flow", () => {
    assert.equal(requirements[lang].account, expected.eligibility);
    assert.ok(installation[lang].connection.steps[1].endsWith(expected.setup));
    assert.equal(documentParts(guidesText[lang]).sections[0].blocks[0].items[2], expected.daily);
  });
}


test("home descriptions name the ChatGPT plan and keep iPhone requirements", async () => {
  const expected = {
    en: "SaySo lets Claude (even free) or ChatGPT Plus and up see and tap your screen in a real-time voice chat. Tapping needs an iPhone 15 or later and an accessory.",
    zh: "SaySo 让 Claude 或 ChatGPT 在实时语音对话里看屏幕、帮你操作。帮你操作要你允许，还要 iPhone 15 及以后机型和另购的小配件。Claude 甚至免费账号也能用，ChatGPT 要 Plus 及以上。App Store 可下载。",
  };
  for (const [lang, file] of [["en", "../index.html"], ["zh", "../zh/index.html"]]) {
    const html = await readFile(new URL(file, import.meta.url), "utf8");
    for (const [attribute, name] of [["name", "description"], ["property", "og:description"]])
      assert.equal(html.match(new RegExp(`<meta ${attribute}="${name}" content="([^"]+)"`))?.[1], expected[lang], name);
  }
  for (const [lang, phone] of [["en", "iPhone with iOS 26 or later"], ["zh", "iPhone，iOS 26 或更新"]]) {
    assert.equal(requirements[lang].phone[0], phone);
  }
});

test("requirements, first setup and flash name the approved C124 accessory in both languages", () => {
  for (const [lang, name] of [["en", "M5Stack AtomS3 Lite (C124) accessory"], ["zh", "M5Stack AtomS3 Lite（C124）配件"]]) {
    assert.equal(requirements[lang].accessory[0], name, `requirements ${lang}`);
    assert.ok(installation[lang].needs.includes(name), `start ${lang}`);
    assert.ok(flashCopy[lang].intro.includes(name.replace(/ ?(accessory|配件)$/, "")), `flash ${lang}`);
  }
});

test("bilingual typing guidance keeps the ABC keyboard without narrowing the Worker character range", () => {
  for (const lang of ["en", "zh"]) {
    const keyboard = documentParts(guidesText[lang]).sections[0].blocks.at(-1).text;
    assert.match(keyboard, /ABC/);
    assert.doesNotMatch(keyboard + requirements[lang].keyboardNote, /only type English letters|只能输入英文字母/);
  }
});
