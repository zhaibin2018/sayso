// One sentence says which ChatGPT plan SaySo needs. Every page that mentions it uses this one.
const accounts = {
  en: "SaySo doesn’t work with ChatGPT Free or Go right now. You need ChatGPT Plus or Pro.",
  zh: "ChatGPT Free 和 Go 目前用不了 SaySo，需要 ChatGPT Plus 或 Pro。",
};

// Where the app can be downloaded. The home, buying and requirements pages use this sentence, and the repository README repeats it.
const availability = {
  en: "SaySo is available on the App Store in the US, Canada, Singapore, Malaysia, Australia, New Zealand and Taiwan.",
  zh: "目前在美国、加拿大、新加坡、马来西亚、澳大利亚、新西兰和台湾的 App Store 能下载。",
};

// The first paragraph is the full counting rule, shown on the home page.
const feeParagraphs = {
  en: [
    "SaySo’s free plan includes 10 tapping sessions a month. A session starts with ChatGPT’s first successful tap or other action and lasts until sharing ends. Letting ChatGPT see your screen never uses a session. SaySo Pro has no monthly tapping limit.",
    "SaySo Pro is available monthly or annually. See prices in SaySo under Settings > Subscription plans. Your ChatGPT subscription and the accessory are sold separately.",
  ],
  zh: [
    "SaySo 免费版每月有 10 次“帮你点”。一次共享里，ChatGPT 第一次操作成功才算 1 次，之后不再算。看屏幕不算次数。SaySo Pro 的帮你点没有每月次数上限。",
    "SaySo Pro 可以按月或按年订阅，价格在 SaySo 的“设置 → 订阅方案”里看。ChatGPT 订阅和配件另购。",
  ],
};

export const requirements = {
  "en": {
    "phone": [
      "iPhone with iOS 26 or later",
      "iPhones with a Lightning port work too, but ChatGPT can’t tap on them.",
      availability.en
    ],
    "chatgpt": [
      "Your own ChatGPT account",
      "A work or school account may need an administrator to enable ChatGPT Sites first."
    ],
    "network": [
      "Internet and ChatGPT Voice",
      "Start Voice in ChatGPT, then go to the app you need help with and ask. ChatGPT usage limits still apply."
    ],
    "tappingPhone": [
      "An iPhone 15 or later",
      "iOS 26 or later."
    ],
    "accessory": [
      "M5Stack AtomS3 Lite (C124) accessory",
      "Sold separately. You’ll also need a USB-C data cable. The one that came with your iPhone works. If your computer only has USB-A ports, use a USB-A to USB-C data cable for setup."
    ],
    "computer": [
      "A computer, only to set up the accessory",
      "Use Chrome or Edge on a computer to install the free software on the accessory. After that, you won’t need the computer."
    ],
    "account": accounts.en,
    "availability": availability.en,
    "keyboardNote": "SaySo can type in English only.",
    "feeParagraphs": feeParagraphs.en
  },
  "zh": {
    "phone": [
      "iPhone，iOS 26 或更新",
      "Lightning 接口的旧 iPhone 也能让 ChatGPT 看屏幕。",
      availability.zh
    ],
    "chatgpt": [
      "你自己的 ChatGPT 账号",
      "工作或学校账号可能要管理员先开通 Sites。"
    ],
    "network": [
      "网络，以及 ChatGPT 语音",
      "先在 ChatGPT 里开语音，再去要帮忙的 App 里问。ChatGPT 的使用额度照常计算。"
    ],
    "tappingPhone": [
      "iPhone 15 及以后机型",
      "iOS 26 或更新。"
    ],
    "accessory": [
      "M5Stack AtomS3 Lite（C124）配件",
      "另外买。还要一根能传数据的 USB-C 线，iPhone 自带的就行。电脑只有 USB-A 口时，用 USB-A 转 USB-C 的数据线。"
    ],
    "computer": [
      "一台电脑，只在装配件程序时用",
      "用电脑上的 Chrome 或 Edge 给配件装好程序。装好以后，平时不用电脑。"
    ],
    "account": accounts.zh,
    "availability": availability.zh,
    "keyboardNote": "打字目前只能打英文，不能输入中文。",
    "feeParagraphs": feeParagraphs.zh
  }
};
export const requirementGroups = lang => ({
  screen: ["phone", "chatgpt", "network"].map(key => requirements[lang][key]),
  tapping: ["tappingPhone", "accessory", "computer"].map(key => requirements[lang][key]),
});
export const requirementRows = lang => Object.values(requirementGroups(lang)).flat();
