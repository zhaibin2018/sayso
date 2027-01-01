import { requirements } from "./requirements.js";

// The one description of SaySo, also used by the structured data on both home pages and the repository README.
export const definition = {
  en: "SaySo – Talk & Tap is an iPhone app that lets Claude or ChatGPT see your screen during a real-time voice chat. With a small USB-C accessory, sold separately, the AI can also tap, type and scroll for you when you allow it.",
  zh: "SaySo – Talk & Tap 是一款 iPhone App，让 Claude 或 ChatGPT 在实时语音对话里看到你的屏幕。再接上一个另购的 USB-C 小配件，你允许后，AI 还能帮你点按、打字、滑动。",
};

// The first sentence says who asked the AI to stop, the second that it may not. They always stay together.
export const finalTapNote = {
  en: ["For payments, orders, sending and deleting, SaySo tells the AI to leave the final tap to you.", "This isn’t guaranteed, so watch while it works."],
  zh: ["遇到付款、下单、发送和删除，SaySo 会要求 AI 把最后一下留给你。", "不能保证每次都会这样，请看着它操作。"],
};

export const homeCopy = {
  en: {
    headline: ["Just say so.", "It taps for you."],
    subtitle: "**SaySo** lets Claude or ChatGPT see and tap your iPhone screen during a real-time voice chat. Interrupt anytime.",
    key: [
      "With SaySo, seeing your screen is free, no accessory needed.",
      "Works with a free Claude account. ChatGPT needs Plus or higher.",
      "Tapping needs a small USB-C accessory, about US$8–15 plus shipping.",
    ],
    checkReady: "See what you’ll need",
    fine: "Tapping needs an iPhone 15 or later, and your permission.",
    youSay: "You say",
    heroQuote: "“Make the text bigger.”",
    scenesTitle: "Hand off the little stuff.",
    scenes: [
      ["wallpaper", "“Change my wallpaper to plain black.”", "It finds the right menu, so you don’t have to."],
      ["message", "“Reply to Sam: running 10 minutes late.”", "It types. You tap Send."],
      ["reviews", "“Check the reviews. Is this place worth it?”", "It scrolls through them, then tells you what it thinks."],
    ],
    chargeTitle: "You’re in charge.",
    chargeLead: "The AI can tap only when the accessory is plugged in, sharing is on, and you’ve allowed it.",
    charge: [
      ["You allow it", "Sharing doesn’t mean tapping. Choose “Allow tapping” or “Allow automatically” to let the AI tap for you."],
      ["You stop it", "Go back to SaySo and tap “Stop tapping”. To stop sharing your screen too, tap “End sharing”."],
      ["Make the final tap yourself", ...finalTapNote.en],
    ],
    readyTitle: "Three steps to get started.",
    readyLead: "Check step 1 before you buy anything.",
    ready: [
      ["Check your iPhone and account", ["The AI can see your screen on any iPhone with iOS 26 or later. Tapping needs an iPhone 15 or later.", "You need a Claude account (even a free one works) or ChatGPT Plus or higher. To use Claude, you must be at least 18 and have a free Cloudflare account, which you can create during setup.", requirements.en.availability], "requirements", "See the full list"],
      ["Get the accessory", ["An M5Stack AtomS3 Lite (C124), usually about US$8–15 plus shipping, and a USB-C data cable. Prices and availability vary by store."], "buy", "Where to buy in your country"],
      ["Set it up, then talk", [
        "While the accessory ships, install the app and connect Claude or ChatGPT. You can already ask it about your screen. When the accessory arrives, set it up on a computer, pair it with your iPhone, and turn on AssistiveTouch.",
        "Each time, plug in the accessory and start sharing in SaySo. Open Claude or ChatGPT from there and start Voice. In ChatGPT, send the filled-in message first. Then go to the app you need help with and ask.",
      ], "start", "Setup guide"],
    ],
    costsTitle: "What it costs",
    plans: [["SaySo Free", "10 tapping sessions a month"], ["SaySo Pro", "US$4.99 a month or US$29.99 a year, renews automatically"]],
    costs: [
      "Letting the AI see your screen never uses a session. Start with SaySo Free. If you need more, subscribe to Pro in the SaySo app.",
      "Prices are for the US. ChatGPT and paid Claude subscriptions are sold separately, and so is the accessory. Claude and ChatGPT usage limits still apply. With Claude Free, you may reach the limit mid-task and have to wait.",
    ],
    questionsTitle: "Questions",
    questions: [
      ["What is SaySo – Talk & Tap, and who makes it?", `SaySo is an independent tool made by an individual developer, not an Anthropic or OpenAI product. ${definition.en}`, "support", "Contact us", "contact"],
      ["Doesn’t ChatGPT already have screen sharing?", "Yes, on eligible plans. With the SaySo accessory and your permission, ChatGPT can also tap, type and scroll for you."],
      ["How can the AI tap on my iPhone?", "Plug the SaySo accessory into your iPhone’s USB-C port. It works like a mouse and keyboard, and with AssistiveTouch turned on, your iPhone accepts its taps, typing and scrolling. No jailbreak needed. Typing supports many languages, including English, Chinese, Japanese, Korean, Malay and Tamil, plus emoji."],
      ["Where do my screen images go?", "Images go to a private SaySo service in your own ChatGPT account (hosted by OpenAI) or Cloudflare account, then to ChatGPT or Claude (Anthropic). With Claude, the service is always on Cloudflare. Images aren’t automatically sent to the SaySo developer, and they don’t pass through servers the developer operates.", "privacy", "Privacy policy"],
      ["What can’t SaySo do?", "The AI may not be able to see banking, payment or digital ID apps, company-managed apps or protected videos."],
      ["How are free sessions counted?", requirements.en.feeParagraphs[0]],
    ],
  },
  zh: {
    headline: ["你说一声，", "它帮你点。"],
    subtitle: "**SaySo** 让 Claude 或 ChatGPT 在实时语音对话里看到你的 iPhone 屏幕，帮你操作。随时能打断，说停就停。",
    key: [
      "SaySo 免费看屏幕，不用配件。",
      "Claude 免费账号就能用，ChatGPT 要 Plus 及以上。",
      "帮你操作要另买一个 USB-C 小配件，通常 8–15 美元，运费另算。",
    ],
    checkReady: "看看需要准备什么",
    fine: "帮你操作要 iPhone 15 及以后机型。你允许了，它才动手。",
    youSay: "你说",
    heroQuote: "“把字调大一点。”",
    scenesTitle: "琐碎的事，交给它。",
    scenes: [
      ["wallpaper", "“帮我把壁纸换成纯黑的。”", "菜单在哪，它来找。"],
      ["message", "“用英文回 Sam：我会晚到 10 分钟。”", "它来打字，你来点发送。"],
      ["reviews", "“看看评价，这家店值不值得去？”", "它往下翻着看，再说说它的看法。"],
    ],
    chargeTitle: "你说了算。",
    chargeLead: "配件插着、正在共享、你也允许了，AI 才能点。",
    charge: [
      ["你允许", "共享不等于让 AI 帮你点。还要另外点“允许帮你点”，或选择“自动允许”。"],
      ["你叫停", "回 SaySo 点“停止帮你点”。屏幕也不想共享了，就点“结束共享”。"],
      ["最后一下，你来点", ...finalTapNote.zh],
    ],
    readyTitle: "三步开始用。",
    readyLead: "先看第 1 步，再买配件。",
    ready: [
      ["先核对手机和账号", ["让 AI 看屏幕，iPhone 要装 iOS 26 或更新。帮你点，还得是 iPhone 15 及以后机型。", "要有 Claude 账号，免费的就行；或者 ChatGPT Plus 及以上。用 Claude 要年满 18 岁，还要一个免费的 Cloudflare 账号，安装时可以当场注册。", requirements.zh.availability], "requirements", "看完整清单"],
      ["买一个小配件", ["M5Stack AtomS3 Lite（C124），一般约 8–15 美元，运费另算；还要一根能传数据的 USB-C 线。价格和库存以店铺为准。"], "buy", "看各地去哪买"],
      ["装好，开口说", [
        "等货时，先装 App、连接 Claude 或 ChatGPT，就能让它看屏幕了。配件到了，用电脑给它装好程序，再在 iPhone 上配对、打开“辅助触控”。",
        "每次用时，插上配件，在 SaySo 开始共享，再点开 Claude 或 ChatGPT，开启语音；用 ChatGPT 时，先发出填好的消息。然后去要帮忙的 App 里说。",
      ], "start", "安装指南"],
    ],
    costsTitle: "费用",
    plans: [["SaySo 免费版", "每月 10 次“帮你点”"], ["SaySo Pro", "每月 4.99 美元，或每年 29.99 美元，自动续订"]],
    costs: [
      "看屏幕不算次数。先用 SaySo 免费版，不够再到 SaySo App 里订阅 Pro。",
      "以上是美国区价格。配件、ChatGPT 订阅和 Claude 付费订阅都另购。Claude 和 ChatGPT 的用量限制仍适用。用 Claude 免费版，可能做到一半就到上限，要等恢复后再接着用。",
    ],
    questionsTitle: "常见问题",
    questions: [
      ["SaySo – Talk & Tap 是什么，谁做的？", `SaySo 是个人开发者独立开发的工具，不是 Anthropic 或 OpenAI 的产品。${definition.zh}`, "support", "联系我们", "contact"],
      ["ChatGPT 不是本来就能共享屏幕吗？", "部分方案可以。接上 SaySo 配件，你允许后，ChatGPT 还能帮你点、打字和滑动。"],
      ["AI 怎么能点到我的 iPhone？", "把 SaySo 配件插到 iPhone 的 USB-C 接口，它就像一套鼠标和键盘。打开“辅助触控”后，iPhone 会接受它的点按、打字和滑动，不用越狱。打字支持多国语言，包括英文、中文、日文、韩文、马来文、泰米尔文等，还能打表情。"],
      ["画面会发到哪里？", "画面先到你自己的 ChatGPT 账号（由 OpenAI 托管）或 Cloudflare 账号里的私人 SaySo 服务，再到 ChatGPT 或 Claude（Anthropic）。用 Claude 时，服务一定在 Cloudflare 上。画面不会自动发给 SaySo 开发者，也不经过开发者运营的服务器。", "privacy", "隐私政策"],
      ["有哪些限制？", "银行、支付、身份认证类 App，公司管理的 App 和受保护的视频，画面可能看不到。"],
      ["免费次数怎么算？", requirements.zh.feeParagraphs[0]],
    ],
  },
};
