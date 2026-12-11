export const installationUrl = "https://zhaibin2018.github.io/sayso/install";
export const installationMessage = {
  en: `Please install the SaySo service for me: ${installationUrl}`,
  zh: `请帮我安装 SaySo 服务：${installationUrl}`,
};

export const switchingGuide =
  "https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex";

export const accessorySetup = {
  en: {
    path: "flash/",
    page: "“Set up the accessory”",
    open: "Open “Set up the accessory”",
    copy: "Copy link",
    copied: "Link copied",
    copyFailed: "Couldn’t copy. Select and copy the link above.",
    url: "https://zhaibin2018.github.io/sayso/flash/",
    note: "Use Chrome or Edge on your computer to install SaySo on the accessory. If you’re on your phone, copy the link and send it to your computer to open it there.",
  },
  zh: {
    path: "flash/?lang=zh",
    page: "“准备配件”页",
    open: "打开“准备配件”页",
    copy: "复制链接",
    copied: "链接已复制",
    copyFailed: "复制失败。请选中上方网址并复制。",
    url: "https://zhaibin2018.github.io/sayso/flash/?lang=zh",
    note: "给配件装 SaySo 要用电脑上的 Chrome 或 Edge。在手机上看的话，复制链接发到电脑上打开。",
  },
};

export const accessorySetupUrl = "https://zhaibin2018.github.io/sayso/flash/";

const sharingConsent = {
  en: "In the SaySo app, tap “Start sharing”. The first time, SaySo shows where your screen goes; tap “Agree and start sharing” if you agree.",
  zh: "在 SaySo App 点“开始共享”。第一次会先告诉你画面发到哪里；同意的话，点“同意并开始共享”。",
};

export const sharingInstructions = {
  en: {
    title: "Start sharing and ask",
    short:
      `${sharingConsent.en} Confirm in the iOS window, then tap “Open ChatGPT”. In ChatGPT, tap the model name, choose **“Chat”**, then choose Instant, and send the prefilled message. Start Voice, then switch to the app you want help with and ask your question.`,
    example: "For example, ask: “What does this switch do?”",
    accessoryPrompt: "Using the accessory? If SaySo shows “Allow tapping”, tap it before you ask ChatGPT to tap.",
    steps: [
      sharingConsent.en,
      "In the iOS window, check that it shows SaySo, tap the start button, and wait for the countdown. If the window doesn’t open, tap “Open sharing window” in SaySo first.",
      "When sharing starts, tap “Open ChatGPT” in SaySo. In ChatGPT, tap the model name, choose **“Chat”**, then choose Instant, and send the prefilled message.",
      "In that conversation, start Voice.",
      "Switch to the app you want help with and ask your question.",
    ],
    end: "When you’re done, tap “End sharing” on the SaySo home screen.",
  },
  zh: {
    title: "开始共享并提问",
    short:
      `${sharingConsent.zh}在 iOS 窗口里确认，再点“打开 ChatGPT”。在 ChatGPT 点模型名称，选**“聊天”**，模型选 Instant，再发送预填消息。开启语音，然后切到你想请 ChatGPT 帮忙的 App 并提问。`,
    example: "比如问：“这个开关是干什么的？”",
    accessoryPrompt: "用配件时：如果 SaySo 显示“允许帮你点”，先点它，再让 ChatGPT 帮你点。",
    steps: [
      sharingConsent.zh,
      "在 iOS 窗口确认显示的是 SaySo，点开始按钮并等倒数完成。如果窗口没打开，先在 SaySo 点“打开系统共享窗口”。",
      "共享开始后，在 SaySo 点“打开 ChatGPT”。在 ChatGPT 点模型名称，选**“聊天”**，模型选 Instant，再发送预填消息。",
      "在这段对话里开启语音。",
      "切到你想请 ChatGPT 帮忙的 App，然后提问。",
    ],
    end: "用完后，在 SaySo 首页点“结束共享”。",
  },
};

export const serviceDefinition = {
  en: "The SaySo service is a private service set up in your own ChatGPT account. ChatGPT uses it to see your shared screen and, with an accessory, tap for you.",
  zh: "SaySo 服务是建在你自己 ChatGPT 账号下的私人服务。ChatGPT 通过它看你共享的屏幕，接上配件后还能帮你点。",
};

export const installation = {
  en: {
    title: "Get started",
    before: "Before you start",
    phone: "Set up on your iPhone",
    optional: "Want ChatGPT to tap for you? (optional)",
    help: "Need help?",
    workChat:
      "Use **Work**’s tools to install and connect your private SaySo service. For everyday help, switch to **Chat**, choose Instant, and start Voice in the conversation where you send the prefilled sharing message in step 3. Instant responds faster, which suits talking while you look at the screen. To switch, tap the model name in ChatGPT and choose **Work** or **Chat**.",
    switchLabel: "How to switch",
    install: {
      title: "Install the SaySo app on your iPhone",
      expected: "The SaySo app appears on your iPhone Home Screen.",
    },
    connection: {
      title: "Connect ChatGPT",
      steps: [
        "On this iPhone, tap “Connect ChatGPT” in SaySo. In ChatGPT, tap the model name, choose **“Work”**, and send the prefilled message. The first time, ChatGPT installs your service, which takes about 5–10 minutes. If it asks whether it may generate an access credential, approve and tap “Send”.",
        "Open the link in the reply on this iPhone. If you’re asked to open a link, tap “Open” or “Open link”. If prompted, sign in with the account that installed the service. In the browser, tap “Confirm connection on this iPhone”. For an existing installation, tap “Generate connection”. Then tap “Return to SaySo to connect”. You’re finished when SaySo’s home screen shows “SaySo service: Connected”.",
      ],
      recovery: "If the reply asks you to use a new **“Work”** conversation, return to SaySo, tap “Continue current request”, and send it in that conversation. If the request has expired, tap “Start again”. If ChatGPT says the skills still need to be installed, go back to that **“Work”** conversation after connecting and send “Install skills”.",
    },
    sharingResult: "ChatGPT answers about the screen you’re on.",
    permissions: {
      title: "In ChatGPT: app permissions (optional)",
      body: "In ChatGPT, open Settings, go to Apps (or Plugins if that’s what your menu shows), select SaySo, and open Permissions. If available, choose “Allow all actions”. Some accounts show “Allow all tools” or “Allow all”. This lets ChatGPT use SaySo for tapping with fewer approval prompts. You can tap “Stop tapping” in the SaySo app at any time while tapping is allowed.",
      injection: "Text on websites, in messages or in notifications can try to trick ChatGPT into tapping or typing something you didn’t ask for. Watch your screen while tapping is allowed. Before you open a banking, payment or shopping app you don’t want ChatGPT to use, tap “Stop tapping” in SaySo. If you don’t want ChatGPT to see it either, tap “End sharing”.",
    },
    assistiveTouch: {
      title: ["The accessory needs AssistiveTouch", " to tap the screen"],
      summary:
        "Open the iPhone Settings app from your Home Screen. Tap the search field (at the bottom of the screen on newer iOS versions, at the top on earlier ones) and type “AssistiveTouch”. Turn it on. To drag, also turn on “Perform Touch Gestures” on the same screen.",
      steps: [
        "Open the iPhone Settings app from your Home Screen.",
        "Tap “Accessibility”.",
        "Tap “Touch” to find the touch and pointer controls.",
        "Tap “AssistiveTouch” to open its settings.",
        "Turn on “AssistiveTouch” so the accessory can tap the screen.",
        "For dragging, scroll down on the same screen and turn on “Perform Touch Gestures”. This lets the accessory drag items like a finger.",
        "Optional: Tap “Pointer Style”, then “Color”, and choose a color you can easily see. You can keep the default size. Labels may vary by iOS version.",
      ],
      confirm: "Back in SaySo, tap “I’ve turned on AssistiveTouch”.",
      details: "AssistiveTouch instructions",
    },
    tapping: {
      title: "In SaySo: how to allow tapping",
      subtitle: "You can change this in Settings.",
      automatic: "Allow automatically",
      automaticBody:
        "Turns on tapping automatically each time you start sharing while your accessory is connected.",
      ask: "Ask me each time",
      askBody:
        "After you start sharing, tap “Allow tapping” in SaySo when you want help.",
      safety:
        "Tap “Stop tapping” in SaySo whenever tapping is on.",
    },
    controlSteps: [
      [
        "Set up the accessory on a computer",
        "Get an M5Stack AtomS3 Lite (C124, not the older ATOM Lite) and a USB-C data cable. Open “Set up the accessory” in Chrome or Edge on your computer and install SaySo on the accessory so it can pair with your iPhone.",
        "The browser shows “All installed!”.",
        "flash",
      ],
      [
        "Connect and pair",
        "Connect the accessory to a compatible iPhone with the USB-C data cable. You can do this while sharing is on. If iPhone asks to find devices on your local network, tap “Allow”. When “SaySo accessory found” appears, tap “Start pairing”. When the light flashes, press the front button once. This confirms you’re pairing the accessory in your hand.",
        "The accessory shows as connected.",
        "pairing",
      ],
    ],
  },
  zh: {
    title: "开始使用",
    before: "开始前",
    phone: "在 iPhone 上设置",
    optional: "想让 ChatGPT 帮你点（可选）",
    help: "遇到问题？",
    workChat:
      "用**“工作”**里的工具安装并连接你的私人 SaySo 服务。平时需要帮忙时，切到**“聊天”**并选 Instant，在第 3 步发送共享消息的对话里开启语音。Instant 回应更快，适合边看屏幕边语音对话。切换时，在 ChatGPT 点模型名称，选**“工作”**或**“聊天”**。",
    switchLabel: "怎么切换",
    install: {
      title: "在 iPhone 上安装 SaySo App",
      expected: "iPhone 主屏幕会出现 SaySo App。",
    },
    connection: {
      title: "连接 ChatGPT",
      steps: [
        "在这台 iPhone 的 SaySo App 点“连接 ChatGPT”。在 ChatGPT 点模型名称，选**“工作”**，发送预填消息。第一次会安装服务，约 5–10 分钟。如果 ChatGPT 问能否生成访问凭证，同意后点“发送”。",
        "在这台 iPhone 上打开回复里的链接。中途问是否打开链接时，点“打开”。如需登录，请用安装服务的账号登录。在浏览器点“确认连接这台 iPhone”；如果服务以前已经装好，点“生成连接”。再点“回到 SaySo 完成连接”。SaySo 首页显示“SaySo 服务：已连接”时就完成了。",
      ],
      recovery: "如果回复提示需要新的**“工作”**对话，请回 SaySo 点“继续当前请求”，按提示在新对话里发送。请求已过期时，点“重新开始”。如果 ChatGPT 说技能还没装好，连好后回到那个**“工作”**对话，发送“装技能”。",
    },
    sharingResult: "ChatGPT 会回答关于你当前屏幕的问题。",
    permissions: {
      title: "在 ChatGPT 里：应用权限（可选）",
      body: "在 ChatGPT 打开“设置”，进入“应用”（如果菜单显示“插件”，就进入“插件”），选择 SaySo，再打开“权限”。如果有“全部允许所有操作”这类选项，选它。不同账号的叫法可能是“允许所有工具”或“全部允许”。这样 ChatGPT 用 SaySo 帮你点时可以减少反复确认。允许帮你点期间，随时可以在 SaySo App 点“停止帮你点”。",
      injection: "网页、消息、通知里的文字可能故意误导 ChatGPT，让它去点或输入你没让它做的事。允许帮你点期间请看着屏幕。打开不想让 ChatGPT 操作的银行、付款或购物 App 前，先在 SaySo 点“停止帮你点”；如果也不想让它看到，就点“结束共享”。",
    },
    assistiveTouch: {
      title: ["配件需要辅助触控", "才能点按屏幕"],
      summary:
        "从主屏幕打开 iPhone 的“设置”App，点搜索栏（新版 iOS 在屏幕底部，较早版本在顶部），输入“辅助触控”并打开。要拖动，还要在同一页打开“执行触控手势”。",
      steps: [
        "从主屏幕打开 iPhone 的“设置”App。",
        "点“无障碍”。有的 iPhone 显示为“辅助功能”。",
        "点“触控”，查找触控和指针设置。",
        "点“辅助触控”，打开该功能的设置。",
        "打开“辅助触控”，配件就可以点按屏幕。",
        "要使用拖动，在同一页往下找并打开“执行触控手势”。这样配件就能像手指一样拖动。",
        "可选：点“指针样式”，再点“颜色”，选一个容易看清的颜色。大小可以保持默认。选项名称可能随 iOS 版本变化。",
      ],
      confirm: "回到 SaySo 后，点“我已打开辅助触控”。",
      details: "辅助触控设置步骤",
    },
    tapping: {
      title: "在 SaySo 里：怎么允许帮你点",
      subtitle: "你可以在设置里更改。",
      automatic: "自动允许",
      automaticBody: "每次开始共享时，只要配件已连接，就自动打开帮你点。",
      ask: "每次先问我",
      askBody: "每次开始共享后，需要帮你点时，在 SaySo 点“允许帮你点”。",
      safety:
        "开启帮你点后，随时可以在 SaySo 点“停止帮你点”。",
    },
    controlSteps: [
      [
        "用电脑准备配件",
        "准备 M5Stack AtomS3 Lite（C124，不是老款 ATOM Lite）及能传数据的 USB-C 线。用电脑的 Chrome 或 Edge 打开“准备配件”页，给配件装上 SaySo，装好后才能和 iPhone 配对。",
        "浏览器显示“安装好了！”。",
        "flash",
      ],
      [
        "连接并配对",
        "把配件用 USB-C 数据线接到兼容的 iPhone。共享中也可以插上配件配对。iPhone 问是否允许查找本地网络设备时，点“允许”。看到“发现 SaySo 配件”后，点“开始配对”，等灯闪烁再按一下配件正面按钮，确认你要配对的是手上的配件。",
        "配件已连接。",
        "pairing",
      ],
    ],
  },
};
