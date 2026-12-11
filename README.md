# SaySo – Talk & Tap

SaySo – Talk & Tap is an iPhone app that lets ChatGPT see your screen while you talk in ChatGPT Voice. With a small USB-C accessory, it can also tap, type and scroll for you when you allow it.

Seeing your screen is free. Tapping needs an iPhone 15 or later and the AtomS3 Lite accessory, sold separately and set up once on a computer. You need ChatGPT Plus or higher, in your own ChatGPT app and account. For now, typing is limited to English letters, numbers and spaces.

SaySo is independent and not affiliated with OpenAI, M5Stack or Apple.

[Website](https://zhaibin2018.github.io/sayso/) · [Get started](https://zhaibin2018.github.io/sayso/start/en/) · [Set up the accessory](https://zhaibin2018.github.io/sayso/flash/) · [Support](https://zhaibin2018.github.io/sayso/support/en/) · [Privacy](https://zhaibin2018.github.io/sayso/privacy/en/) · [中文](#中文)

This repository is the source for the website and the accessory install page.

## Current status

| Part | Status |
| --- | --- |
| SaySo iPhone app | Not yet on the App Store. Join the beta on [TestFlight](https://testflight.apple.com/join/u2J9sxSv). |
| SaySo service for ChatGPT | Available. Install it from the SaySo app by tapping “Connect ChatGPT”. Currently service `0.13.310` with plugin `1.2.65` ([installation page](https://zhaibin2018.github.io/sayso/install)). |
| Accessory firmware | USB firmware `1.1.1` on the [accessory setup page](https://zhaibin2018.github.io/sayso/flash/). Final hands-on testing is still in progress; see [FIRMWARE_STATUS.md](FIRMWARE_STATUS.md). |

## What you’ll need

- An iPhone with iOS 17 or later. ChatGPT can see your screen on both Lightning and USB-C iPhones.
- ChatGPT Plus or higher, in your own ChatGPT app and account. A work or school account may need an administrator to enable access first.
- To have ChatGPT tap for you:
  - an iPhone with USB-C (iPhone 15 or later);
  - an M5Stack AtomS3 Lite (C124), bought separately, and a USB-C data cable (the cable that came with your iPhone works if your computer has a USB-C port; otherwise use a USB-A to USB-C data cable);
  - a computer with Chrome or Edge, used once to install the SaySo accessory software (firmware).

Check the [compatibility list](https://zhaibin2018.github.io/sayso/start/en/) to see which iPhone models and iOS versions have been tested.

## How it works

1. **Install the SaySo app** on your iPhone from the [TestFlight beta](https://testflight.apple.com/join/u2J9sxSv).

   You’ll use two ChatGPT modes: **Work** to install and connect the service, and **Chat** for everyday help. To switch, tap the model name in ChatGPT.
2. **Connect ChatGPT.** The SaySo service is a private service set up in your own ChatGPT account.
   1. In SaySo, tap “Connect ChatGPT”.
   2. In ChatGPT, choose **Work** and send the prefilled message. The first time, ChatGPT installs your private service.
   3. On the same iPhone, open the link in ChatGPT’s reply and tap “Confirm connection on this iPhone” (or “Generate connection” for an existing installation).
   4. Tap “Return to SaySo to connect”. You’re done when SaySo’s home screen shows “SaySo service: Connected”.
3. **Start sharing and ask.** In SaySo, tap “Start sharing”. If SaySo asks for consent, review where your screen goes, then tap “Agree and start sharing” if you agree. In the iOS window, check that it shows SaySo and tap “Start Broadcast”. Tap “Open ChatGPT”. In ChatGPT, tap the model name, choose **Chat**, then choose Instant for faster replies, and send the prefilled message. Start Voice in ChatGPT, then switch to the app you want help with and ask your question.
4. **Optional: let ChatGPT tap.**
   - Install the SaySo accessory software (firmware) once: open the [accessory setup page](https://zhaibin2018.github.io/sayso/flash/) in Chrome or Edge on a computer.
   - When installation finishes, unplug the accessory from the computer and plug it into your iPhone. When “SaySo accessory found” appears, tap “Start pairing”, then press the accessory’s front button once when its light flashes.
   - Turn on AssistiveTouch (Settings → Accessibility → Touch → AssistiveTouch). To drag, also turn on “Perform Touch Gestures”.
   - In SaySo, choose “Allow automatically” or “Ask me each time”. With “Ask me each time”, tap “Allow tapping” in SaySo when you want help.
   - Before SaySo types for you, switch your keyboard to English (ABC).

The [Get started](https://zhaibin2018.github.io/sayso/start/en/) page has every step, what you should see after each one, and help when something goes wrong.

**You stay in control.**
- Whenever tapping is on, you can tap “Stop tapping” in SaySo. It works straight away, without waiting for ChatGPT.
- ChatGPT is told to stop at the final button and let you tap it. It usually does, but this isn’t guaranteed, so check before every tap.
- When you’re done, tap “End sharing” on the SaySo home screen.

## Costs

- Letting ChatGPT see your screen is free with SaySo.
- SaySo’s free plan includes 10 tapping sessions each month. A session starts when ChatGPT first taps for you. It lasts up to 30 minutes and ends after 15 minutes of no activity.
- SaySo Pro is available monthly or annually. To see prices, open Settings in the SaySo app and choose “Subscription plans” under SaySo Pro.
- Your ChatGPT subscription and the accessory are separate purchases.

## Privacy

When you start sharing: your screen goes to your own private service in your ChatGPT account, hosted by OpenAI, and to ChatGPT itself — it isn’t sent to the developer or through any server the developer runs. SaySo hides its own screen from ChatGPT. It also hides Apple purchase, subscription and Apple ID pages. Banking and payment apps, identity apps such as Singpass, company-managed apps and protected videos may hide their screens. Their notifications can still appear on the shared screen. SaySo will tell you when ChatGPT can’t see a protected screen and won’t try to bypass the protection. See the [privacy policy](https://zhaibin2018.github.io/sayso/privacy/en/).

## What’s in this repository

| Path | Contents |
| --- | --- |
| `sayso-website/` | The website, bilingual guides and the accessory setup page. To build it yourself, see [sayso-website/README.md](sayso-website/README.md). |
| `release/service/` | Published SaySo service packages. Each package is fixed and has its own `INSTALL.md`, `manifest.json`, checksums and `verify.py`. The current package is `v0.13.310-20261208-plugin1.2.65`. |
| `mcp/`, `plugins/`, `INSTALL.md` in the root | An older source snapshot kept for reference. To install, use the installation page, not these files. |

The iPhone app, the accessory firmware source code, keys and internal test records are not included.

## License

**Licensed under FSL-1.1-ALv2. Copyright 2026 ZHAI BIN.**
- This is source-available software, not OSI-approved open source.
- Each version also becomes available under Apache-2.0 two years after it is published.
- See [LICENSE.md](LICENSE.md), [license details](LICENSE_DETAILS.md) and [fsl.software](https://fsl.software/).

Third-party components keep their own licenses; see [THIRD_PARTY.md](THIRD_PARTY.md). For SaySo branding, see [TRADEMARK.md](TRADEMARK.md). External contributions are not accepted at this time; see [CONTRIBUTING.md](CONTRIBUTING.md).

---

## 中文

SaySo – Talk & Tap 是一款 iPhone App，让 ChatGPT 在你用 ChatGPT 语音聊天时看到你的屏幕。接上一个小小的 USB-C 配件，你允许时它还能帮你点、打字和滚动。

看屏幕免费。帮你点需要 iPhone 15 或更新机型，以及另购、用电脑设置一次的 AtomS3 Lite 配件。需要 ChatGPT Plus 或更高套餐，用你自己的 ChatGPT App 和账号。打字目前只支持英文字母、数字和空格。

SaySo 是独立产品，与 OpenAI、M5Stack、Apple 没有关联。

[官网](https://zhaibin2018.github.io/sayso/) · [开始使用](https://zhaibin2018.github.io/sayso/start/) · [设置配件](https://zhaibin2018.github.io/sayso/flash/) · [支持](https://zhaibin2018.github.io/sayso/support/) · [隐私](https://zhaibin2018.github.io/sayso/privacy/)

本仓库是官网和配件固件安装页的源码。

**现状**
- SaySo App 还没上架 App Store，可以通过 [TestFlight 公测](https://testflight.apple.com/join/u2J9sxSv) 安装。
- SaySo 服务已经可以安装：在 SaySo App 点“连接 ChatGPT”开始。当前是服务 `0.13.310`、插件 `1.2.65`。
- 配件设置页提供 USB 固件 `1.1.1`，最终实机测试还在进行中。

**需要准备什么**
- iPhone，iOS 17 或更新。Lightning 和 USB-C 的 iPhone 都可以让 ChatGPT 看屏幕。
- ChatGPT Plus 或更高套餐，用你自己的 ChatGPT App 和账号。工作或学校账号可能要管理员先开通。
- 要帮你点，还需要：
  - USB-C 接口的 iPhone（iPhone 15 及以后）；
  - M5Stack AtomS3 Lite（C124），和一根能传数据的 USB-C 线（电脑有 USB-C 口时用 iPhone 自带的线就行；只有 USB-A 口时，用 USB-A 转 USB-C 的数据线）；
  - 一台装有 Chrome 或 Edge 的电脑，只用来给配件装一次 SaySo 配件软件（固件）。

哪些 iPhone 机型和 iOS 版本测试过，见[兼容列表](https://zhaibin2018.github.io/sayso/start/)。

**怎么用**
1. 在 iPhone 上从 [TestFlight 公测](https://testflight.apple.com/join/u2J9sxSv) 安装 SaySo App。

   会用到 ChatGPT 的两种模式：**“工作”**用来安装和连接服务，**“聊天”**用来日常提问。在 ChatGPT 点模型名称就能切换。
2. 连接 ChatGPT：
   1. 在 SaySo 点“连接 ChatGPT”；
   2. 在 ChatGPT 选 **“工作”**，发送预填消息。首次使用时，ChatGPT 会装好你的私人服务；
   3. 在这台 iPhone 上打开回复里的链接，点“确认连接这台 iPhone”（以前装过服务的，点“生成连接”）；
   4. 点“回到 SaySo 完成连接”，SaySo 首页显示“SaySo 服务：已连接”时就完成了。
3. 开始共享并提问：在 SaySo 点“开始共享”。如果 SaySo 询问是否同意，先阅读画面会发到哪里，同意后点“同意并开始共享”。在 iOS 窗口确认显示的是 SaySo，点“开始直播”。点“打开 ChatGPT”，在 ChatGPT 点模型名称，选 **“聊天”**，模型选 Instant（回应更快），发送预填消息，开启 ChatGPT 语音，再切到你想请它帮忙的 App 提问。
4. 想让它帮你点（可选）：
   - 用电脑的 Chrome 或 Edge 打开[配件设置页](https://zhaibin2018.github.io/sayso/flash/)，给配件装一次 SaySo 配件软件（固件）；
   - 装好后，把配件从电脑上拔下，插到 iPhone 上，看到“发现 SaySo 配件”后点“开始配对”，等灯闪烁再按一下配件正面按钮；
   - 打开辅助触控（设置 → 辅助功能 → 触控 → 辅助触控）；要拖动，还要打开“执行触控手势”；
   - 在 SaySo 里选“自动允许”或“每次先问我”。选“每次先问我”的话，需要帮你点时在 SaySo 点“允许帮你点”；
   - 让 SaySo 打字前，把键盘切到英文（ABC）。

每一步的详细说明、做完应该看到什么、遇到问题怎么办，见[开始使用](https://zhaibin2018.github.io/sayso/start/)页面。

**你随时可以停。**
- 在 SaySo 点“停止帮你点”马上生效，不用等 ChatGPT。
- ChatGPT 会按要求停在最后一个按钮，让你自己点。通常会这样做，但不能保证，所以每次点之前请看一眼。
- 用完后，在 SaySo 首页点“结束共享”。

**费用**
- SaySo 看屏幕免费。
- 免费版每月包含 10 次帮你点。从 ChatGPT 第一次帮你点开始算一次，最长 30 分钟，空闲 15 分钟就结束。
- SaySo Pro 可以按月或按年订阅。价格请在 SaySo App 的设置里，SaySo Pro 下的“订阅方案”查看。
- ChatGPT 订阅和配件需要另外购买。

**隐私**

开始共享后，画面发到你自己 ChatGPT 账号里、由 OpenAI 托管的私人服务和 ChatGPT 本身，不会发给开发者，也不经过开发者运营的服务器。SaySo 会对 ChatGPT 隐藏自己的画面。Apple 的购买、订阅和 Apple ID 页面也会隐藏。银行、支付、Singpass 等身份认证 App、公司管理的 App 和受保护的视频可能会隐藏画面。这些 App 的通知仍可能出现在共享画面里。ChatGPT 看不到受保护的画面时，SaySo 会告诉你，并尊重该应用的保护。详见[隐私政策](https://zhaibin2018.github.io/sayso/privacy/)。

**许可**

FSL-1.1-ALv2，源码可见，但不是 OSI 认可的开源许可；每个版本发布两年后，同时以 Apache-2.0 授权。详见 [LICENSE.md](LICENSE.md)。
