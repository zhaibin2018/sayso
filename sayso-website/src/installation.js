import { requirements } from "./requirements.js";
import { siteUrl } from "./pages.js";

export const installationUrl = siteUrl + "install";

/** The install page says what the service is. */
export const serviceDefinition = {
  en: "Your private SaySo service is hosted by OpenAI in your ChatGPT account. Who can access it depends on the Site’s sharing settings and workspace permissions.",
  zh: "你的私人 SaySo 服务由 OpenAI 托管在你的 ChatGPT 账号中。可见范围由站点的共享设置和工作区权限决定。",
};

export const stepLabel = { en: (number) => `Step ${number}`, zh: (number) => `第 ${number} 步` };
export const openAccessoryPage = { en: "Open “Set up the accessory”", zh: "打开“准备配件”页" };

/** Every word of the setup guide, in reading order. */
export const installation = {
  en: {
    title: "Setup guide",
    lead: "iPhone with iOS 26 or later.",
    account: requirements.en.plans,
    cloudflare: "With Claude, you’ll also need a free Cloudflare account. It hosts your own small service, which Claude uses to see your screen. You can sign up during setup, and there’s no extra app to install.",
    map: [
      ["Steps 1–3 · Start here", "Let the AI see your screen", "No accessory needed."],
      ["Steps 4–6 · When the accessory arrives", "Let it tap for you", "Want this too? Order the accessory now, since it has to ship."],
    ],
    phone: "Set up on your iPhone",
    help: "Need help?",
    more: "More help",
    replay: "Select to replay.",
    install: {
      title: "Install the SaySo app on your iPhone",
      how: "Download SaySo from the App Store.",
      expected: "The SaySo app appears on your iPhone Home Screen.",
      picture: "The SaySo icon appears on the iPhone Home Screen.",
    },
    connection: {
      title: "Connect Claude or ChatGPT",
      claude: "With Claude",
      claudeSteps: [
        "The first time you open SaySo, tap “Get started”, then “Claude”.",
        "Tap “Agree and install” and wait about half a minute. SaySo installs a small service of your own on Cloudflare, a cloud host. Claude needs it to see your screen.",
        "Tap “Claim on Cloudflare”. Sign in or sign up for free, tap “Claim”, enter the code from your email, then tap “Verify and claim”. Finish within 60 minutes. When you see “Your site is claimed”, go back to SaySo.",
        "In SaySo, tap “Open Claude”, then “Continue” and “Confirm and add”. If you’re on Claude Free and already added a custom connector, remove it first. You can have only one.",
        "In Claude, set “Read-only tools” to “Always allow”. If you have a SaySo accessory, do the same for “Write/delete tools” so Claude can tap without stopping to ask. Then go back to SaySo.",
      ],
      chatgpt: "With ChatGPT",
      steps: [
        "The first time you open SaySo, tap “Get started”, then “ChatGPT”, then “Connect ChatGPT”.",
        "ChatGPT opens with a message SaySo wrote for you, asking it to set up your private SaySo service, then connect this iPhone. Just tap Send. The first setup takes about 10 minutes.",
        "If ChatGPT asks you to connect Plugin Creator (by OpenAI), tap “Connect”, then tap it again on the next page. It will continue on its own.",
        "When ChatGPT sends you a link, tap it on this iPhone, then make the 4 taps shown in the pictures. The last window shows a long string of text. That’s normal.",
      ],
      picture: "The 4 taps: “Open link”, “Connect this iPhone”, “Return to SaySo to connect”, then “Open link” again.",
      expected: "SaySo shows “Ready to share”.",
      claudeRecovery: "With Claude: Didn’t see “Your site is claimed”? Stop here. In SaySo, disconnect in Settings > Service connection, then install again.",
      recovery: "With ChatGPT: Still setting up? Go back to ChatGPT and wait for the link. Can’t find it? In SaySo, tap “Continue current request”. A connection request lasts 15 minutes. If yours expires, tap “Start again”.",
    },
    sharing: {
      title: "Start sharing and ask",
      steps: [
        "In SaySo, tap “Start sharing”. The first time, SaySo shows where your screen goes. If you agree, tap “Agree and start sharing”, then “Open sharing window”.",
        "In the iOS window, check that it shows SaySo, tap the start button, and wait for the countdown to finish. It may say “broadcast”, but nothing is shown publicly.",
        "Go back to SaySo and tap “Open Claude” or “Open ChatGPT”.",
        "ChatGPT only: send the message that’s already filled in. The first time, also make sure Background conversations is on under Settings > Voice, so you can keep talking in other apps. Then go back to that conversation.",
        "Start Voice.",
        "Open another app and say: “Use SaySo to look at my screen. What’s on it?”",
      ],
      picture: "After you start sharing, the phone lights up and a red recording indicator appears at the top.",
      expected: "If the AI can tell you what’s on your screen, you’re all set.",
      end: "When you’re done, tap “End sharing” on the SaySo home screen.",
      recovery: "Window didn’t open? Tap “Open sharing window” in SaySo.",
    },
    optional: "Want the AI to tap for you? (optional)",
    notYet: "Accessory not here yet? You can stop here for now. The AI can already see your screen.",
    needs: "You’ll need an iPhone 15 or later, an M5Stack AtomS3 Lite (C124) accessory, sold separately, and a USB-C data cable.",
    buy: "Where to buy",
    setup: {
      title: "Set up the accessory on a computer",
      use: "Use Chrome or Edge on a computer to install the free software on the accessory.",
      expected: "The browser shows “All installed!”.",
      picture: "The accessory is connected to a computer, and its software is installed.",
    },
    pairing: {
      title: "Pair the accessory",
      steps: [
        "If you’re sharing, tap “End sharing” in SaySo first. Then connect the accessory to your iPhone with a USB-C data cable.",
        "In SaySo, tap “Pair accessory”. If iPhone asks to allow local network access, tap “Allow”.",
        "When you see “SaySo accessory found”, tap “Start pairing”.",
        "When the light flashes, press the front button once, not the small one on the side.",
      ],
      expected: "SaySo shows “Paired”.",
      picture: "The accessory is plugged into the phone and its light is flashing. One press of the front button, and it’s paired.",
    },
    assistiveTouch: {
      title: "Turn on AssistiveTouch",
      steps: [
        "In SaySo, tap “Set up AssistiveTouch”.",
        "Open iPhone Settings and tap “Accessibility”, just below “General”.",
        "Tap “Touch”, then “AssistiveTouch”.",
        "Turn on “AssistiveTouch”. A round button appears at the edge of the screen.",
        "Scroll down and turn on “Perform Touch Gestures”.",
        "Back in SaySo, tap “I’ve turned on both”.",
      ],
      search: "Can’t find it? Tap the search bar at the bottom of Settings and type “AssistiveTouch”.",
      picture: "“AssistiveTouch” and “Perform Touch Gestures” are both on, and a round button appears at the edge of the screen.",
    },
    first: {
      title: "Try something small first",
      steps: [
        "Plug in the accessory and tap “Start sharing” in SaySo, then confirm in the iOS window.",
        "Go back to SaySo. The first time, it asks how you want to allow tapping. “Allow automatically” turns it on for you from then on. With “Ask me each time”, tap “Allow tapping” each time you share.",
        "In SaySo, tap “Open Claude” or “Open ChatGPT”. In ChatGPT, first send the message that’s filled in. Then start Voice in that conversation.",
        "Go to the main screen of the iPhone Settings app, then say “Tap General for me.”",
      ],
      expected: "If General opens, you’re all set.",
      everyday: "Do the same each time. To stop tapping, go back to SaySo and tap “Stop tapping”. When you’re done, tap “End sharing”.",
      guard: "The AI can make mistakes, so watch while it taps. For payments, orders, sending and deleting, make the final tap yourself.",
    },
    costsTitle: "Cost and sessions",
    costs: "SaySo’s free plan includes 10 tapping sessions a month. Letting the AI see your screen never uses one. SaySo Pro has no monthly tapping limit. See prices in SaySo under Settings > Subscription plans.",
    moreTitle: "More",
    permissions: {
      title: "Claude or ChatGPT keeps asking for permission?",
      body: "In Claude, open the SaySo connector and set “Read-only tools” to “Always allow”. If you have an accessory, do the same for “Write/delete tools”. In ChatGPT, open Plugins, tap the gear at the top right, then choose SaySo > Permissions > “Allow all actions”.",
      injection: "Text on websites, in messages or in notifications can try to trick the AI into tapping or typing something you didn’t ask for. Watch your screen while tapping is allowed. Before you open a banking, payment or shopping app you don’t want the AI to use, tap “Stop tapping” in SaySo. If you don’t want the AI to see it either, tap “End sharing”.",
    },
  },
  zh: {
    title: "安装指南",
    lead: "iPhone，iOS 26 或更新。",
    account: requirements.zh.plans,
    cloudflare: "用 Claude 还要一个免费的 Cloudflare 账号，用来放你自己的小服务，Claude 靠它看到你的屏幕。安装时当场注册就行，不用另外装 App。",
    map: [
      ["第 1–3 步 · 先做", "让 AI 看你的屏幕", "不用配件。"],
      ["第 4–6 步 · 配件到了再做", "让它帮你点", "配件寄来要时间，想要就先下单。"],
    ],
    phone: "在 iPhone 上设置",
    help: "遇到问题？",
    more: "更多问题",
    replay: "点一下重看。",
    install: {
      title: "在 iPhone 上安装 SaySo App",
      how: "在 App Store 下载 SaySo。",
      expected: "iPhone 主屏幕会出现 SaySo App。",
      picture: "SaySo 的图标出现在 iPhone 主屏幕上。",
    },
    connection: {
      title: "连接 Claude 或 ChatGPT",
      claude: "用 Claude",
      claudeSteps: [
        "第一次打开 SaySo，先点“开始使用”，再点“Claude”。",
        "点“同意并安装”，等约半分钟。SaySo 会在云服务商 Cloudflare 上装一个你自己的小服务，Claude 靠它看到你的屏幕。",
        "点“去 Cloudflare 认领”，登录或当场免费注册，点“Claim”，填邮箱里的验证码，再点“Verify and claim”。要在 60 分钟内做完。看到“Your site is claimed”，就回到 SaySo。",
        "在 SaySo 点“打开 Claude”，再依次点“Continue”和“Confirm and add”。用 Claude 免费版、以前加过自定义连接器的，先删掉旧的，只能有 1 个。",
        "在 Claude 里把“Read-only tools”设成“Always allow”。有配件的，“Write/delete tools”也这样设，Claude 帮你点时就不会每次都问。再回到 SaySo。",
      ],
      chatgpt: "用 ChatGPT",
      steps: [
        "第一次打开 SaySo，先点“开始使用”，再点“ChatGPT”，然后点“连接 ChatGPT”。",
        "ChatGPT 会打开，SaySo 已经替你填好一条消息，请它装好你的私人 SaySo 服务，再连上这台 iPhone。点发送就行。第一次安装约 10 分钟。",
        "ChatGPT 请你连接 Plugin Creator（By OpenAI）时，点“连接”，下一页再点一次。它会自己接着装。",
        "ChatGPT 发来链接后，在这台 iPhone 上点它，再照图点 4 下。最后那个窗口会显示一长串字，是正常的。",
      ],
      picture: "依次点 4 下：“打开链接”“连接这台 iPhone”“回到 SaySo 完成连接”，再点一次“打开链接”。",
      expected: "SaySo 显示“可以开始共享”。",
      claudeRecovery: "用 Claude：没看到“Your site is claimed”？别继续。在 SaySo 的“设置 → 服务连接”断开，再装一次。",
      recovery: "用 ChatGPT：ChatGPT 还在装？回那个对话等链接。找不到了，回 SaySo 点“继续当前请求”。连接请求 15 分钟内有效，过期就点“重新开始”。",
    },
    sharing: {
      title: "开始共享并提问",
      steps: [
        "在 SaySo 点“开始共享”。第一次会先告诉你画面发到哪里；同意的话，点“同意并开始共享”，再点“打开系统共享窗口”。",
        "在 iOS 弹出的窗口里确认显示的是 SaySo，点开始按钮，等倒数完。窗口里可能写着“直播”，但不会公开播出。",
        "回 SaySo 点“打开 Claude”或“打开 ChatGPT”。",
        "只有 ChatGPT 要做：发送已经填好的消息。第一次用，还要在“设置 → 语音”里确认“后台对话”开着，这样去别的 App 也能接着说。再回到刚才的对话。",
        "开启语音。",
        "打开别的 App，说：“用 SaySo 看看我的屏幕，上面有什么？”",
      ],
      picture: "点开始共享后，手机屏幕亮起来，顶上出现红色录屏标记。",
      expected: "AI 说得出屏幕上有什么，就好了。",
      end: "用完后，在 SaySo 首页点“结束共享”。",
      recovery: "窗口没打开？在 SaySo 点“打开系统共享窗口”。",
    },
    optional: "想让 AI 帮你点（可选）",
    notYet: "配件还没到？先到这里就行，AI 已经能看屏幕了。",
    needs: "想让它帮你点，要用 iPhone 15 及以后机型。还要另买一个 M5Stack AtomS3 Lite（C124）配件，准备一根能传数据的 USB-C 线。",
    buy: "去哪里买配件",
    setup: {
      title: "用电脑准备配件",
      use: "在电脑上用 Chrome 或 Edge 给配件装好配件程序。",
      expected: "浏览器显示“安装好了！”。",
      picture: "配件接在电脑上，配件程序装好了。",
    },
    pairing: {
      title: "配对配件",
      steps: [
        "还在共享，就先在 SaySo 点“结束共享”。用能传数据的 USB-C 线，把配件插到 iPhone 上。",
        "在 SaySo 点“配对配件”。iPhone 问能不能访问本地网络时，点“允许”。",
        "看到“发现 SaySo 配件”，点“开始配对”。",
        "灯闪时，按一下正面大键，不要按侧边小键。",
      ],
      expected: "SaySo 显示“配好了”。",
      picture: "配件插到手机上，灯在闪。按一下正面大键，配好了。",
    },
    assistiveTouch: {
      title: "打开辅助触控",
      steps: [
        "在 SaySo 点“设置辅助触控”。",
        "打开 iPhone 的“设置”，点“通用”下面的“无障碍”（有的 iPhone 叫“辅助功能”）。",
        "点“触控”，再点“辅助触控”。",
        "打开“辅助触控”，屏幕边上会出现一个圆按钮。",
        "在同一页往下找，打开“执行触控手势”。",
        "回到 SaySo，点“两项都打开了”。",
      ],
      search: "找不到？点“设置”屏幕下面的搜索框，输入“辅助触控”。",
      picture: "“辅助触控”和“执行触控手势”两项都打开了，屏幕边上出现一个圆按钮。",
    },
    first: {
      title: "先拿一件小事试试",
      steps: [
        "插上配件，在 SaySo 点“开始共享”，再在 iOS 弹出的窗口里确认。",
        "回 SaySo。第一次会问你怎么允许它帮你点：选“自动允许”，以后自动开启；选“每次先问我”，每次共享后再点“允许帮你点”。",
        "在 SaySo 点“打开 Claude”或“打开 ChatGPT”。用 ChatGPT 时，先发送填好的消息。就在这个对话里开启语音。",
        "打开 iPhone 的“设置”，停在设置首页，说：“帮我点一下通用。”",
      ],
      expected: "“通用”打开了，就好了。",
      everyday: "以后每次也这样用。想让它停，回 SaySo 点“停止帮你点”；用完了，点“结束共享”。",
      guard: "AI 可能会点错，它操作时请看着。付款、下单、发送和删除，最后一下请你自己点。",
    },
    costsTitle: "费用和次数",
    costs: "SaySo 免费版每月有 10 次“帮你点”，看屏幕不算次数。SaySo Pro 没有每月次数上限，价格在 SaySo 的“设置 → 订阅方案”里看。",
    moreTitle: "更多",
    permissions: {
      title: "Claude 或 ChatGPT 总弹窗问你？",
      body: "在 Claude 打开 SaySo 连接器，把“Read-only tools”设成“Always allow”；有配件的，“Write/delete tools”也这样设。在 ChatGPT 的“插件”页点右上角齿轮，选 SaySo →“权限”→“全部允许”。",
      injection: "网页、消息、通知里的文字可能故意误导 AI，让它去点或输入你没让它做的事。允许帮你点期间请看着屏幕。打开不想让 AI 操作的银行、付款或购物 App 前，先在 SaySo 点“停止帮你点”；如果也不想让它看到，就点“结束共享”。",
    },
  },
};
