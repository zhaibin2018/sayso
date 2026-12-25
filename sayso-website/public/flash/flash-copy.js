export const installHelp = {
  en: {
    downloadMode: "Try another data cable or USB port, then repeat step 2.",
    fileCheck: "The installation file check failed. Check your internet connection and reload the page.",
    serialPort: "Repeat step 2: hold the small side button until the green light comes on, then let go. If it still won’t connect, close any apps that may be connected to the accessory, such as Arduino IDE.",
  },
  zh: {
    downloadMode: "换一根数据线，或换一个 USB 口，再重做第 2 步。",
    fileCheck: "安装文件校验失败。请检查网络后刷新页面。",
    serialPort: "重做第 2 步：按住侧边小键，绿灯亮了再松手。还不行，就关掉可能连着配件的程序（例如 Arduino IDE）。",
  },
};

import { RELEASE_VERSION } from "./flash-policy.js";

export const flashCopy = {
  en: {
    title: "Set up the accessory",
    documentTitle: "Set up your AtomS3 Lite | SaySo – Talk & Tap",
    reload: "Reload the page",
    intro: "Three steps to install the accessory software on your M5Stack AtomS3 Lite (C124). It usually takes 1–2 minutes. The older ATOM Lite won’t work.",
    erase: "Reinstalling clears the accessory’s pairing. Pair it with your iPhone again afterward.",
    stepLabel1: "Step 1",
    stepLabel2: "Step 2",
    stepLabel3: "Step 3",
    step1: "Connect to the computer",
    step1Body:
      "Connect the accessory to your computer with the data cable. A charge-only cable won’t work: your computer won’t find the accessory.",
    step2: "Hold the small side button until the green light comes on, then let go",
    // No-break space: the number and its unit stay on one line.
    step2Body: "Hold it for at least 2\u00a0seconds. Don’t press the large front button. The green light turns off when you let go, which is normal.",
    step3: "Select the accessory and install",
    choose: "Click “Start installation”. In the small window that opens, select the accessory you just connected, then click “Connect”. Its name won’t be SaySo. It’s usually the one shown in the picture.",
    confirmCaption: "This erases everything on the accessory, including any pairing. Connect it to your iPhone after it finishes.",
    after: "Pair with your iPhone",
    done: "End sharing in SaySo first. Unplug the accessory from the computer, connect it to your unlocked iPhone, open SaySo, and tap “Pair accessory”.",
    assistiveNext: "Next: Turn on AssistiveTouch",
    help: "Trouble installing?",
    portHelp: "On Windows, the accessory is usually listed as USB JTAG/serial debug unit (COM…) or USB Serial Device (COM…). On a Mac, look for USB JTAG/serial debug unit or a name with usbmodem. Don’t choose PCI Serial Port, which is a built-in port on your computer. If you don’t see the accessory, cancel, try another data cable or USB port, then repeat step 2.",
    stuck: "If installation shows no progress for more than a minute, reload this page, try another data cable or USB port, then start again from step 2.",
    helpBody: "Can’t connect to the accessory? Close any apps that may be using it, such as Arduino IDE, then repeat step 2.",
    pairRecovery: "SaySo says “This accessory is already paired”? If you still have the iPhone it was paired with, plug the accessory into it, then tap “Remove accessory” in SaySo under Settings > SaySo accessory.",
    pairWithoutOriginal: "Don’t have that iPhone, or it’s the one you use now? Follow the three steps above to reinstall the accessory software, then pair again.",
    official: "M5Stack download mode guide",
    details: "Version and verification",
    version: "Accessory software version",
    acceptance: `Connect the accessory to your iPhone. In the SaySo app, open Settings > SaySo accessory and look for “Accessory software version”. If it shows ${RELEASE_VERSION}, you can skip reinstalling.`,
    install: "Start installation",
    locked: "Preparing…",
    failed: installHelp.en.fileCheck,
    toolFailed:
      "The installation tool couldn’t load. Check your connection and reload to try again.",
    handoffTitle: "Continue on a computer",
    handoffBody: "Tap “Copy link to open on a computer”, send it to your computer, and open it in Chrome or Edge.",
    noScriptInstall: "Open this page in Chrome or Edge on your computer with JavaScript enabled, then click “Start installation”.",
    copyLink: "Copy link to open on a computer",
    copySuccess: "Link copied",
    copyFallback: "Copy this address and open it on your computer.",
    // On a computer whose browser can’t connect to the accessory.
    otherBrowser: {
      handoffTitle: "Open this page in Chrome or Edge on your computer",
      handoffBody: "This browser can’t connect to the accessory.",
      copyLink: "Copy link",
    },
  },
  zh: {
    title: "准备配件",
    documentTitle: "给 AtomS3 Lite 装好配件程序｜SaySo – Talk & Tap",
    reload: "重新加载页面",
    intro: "三步，给 M5Stack AtomS3 Lite（C124）装好配件程序，通常 1–2 分钟。老款 ATOM Lite 不能用。",
    erase: "以前装过的话，重新安装会清空原来的配对，装好后要重新配对。",
    stepLabel1: "第 1 步",
    stepLabel2: "第 2 步",
    stepLabel3: "第 3 步",
    step1: "接上电脑",
    step1Body: "用数据线把配件接到电脑。只能充电的线不行，电脑会找不到配件。",
    step2: "按住侧边小键，绿灯亮了再松手",
    step2Body: "要按 2 秒以上。别按正面大键。松手后绿灯会自己关掉，这是正常的。",
    step3: "选择配件并安装",
    choose: "点“开始安装”，浏览器会弹出一个小窗口。选刚接上的那一项，再点“连接”。它的名字不是 SaySo，通常像图里这样。",
    confirmCaption: "配件里的旧数据和配对都会清空。装好以后，再接到 iPhone。",
    after: "和 iPhone 配对",
    // No-break space: “上，” must not start a line.
    done: "先在 SaySo 里结束共享。把配件从电脑上拔下，插到解锁的 iPhone\u00a0上，打开 SaySo，点“配对配件”。",
    assistiveNext: "下一步：打开辅助触控",
    help: "安装遇到问题？",
    portHelp: "名字在 Windows 上通常叫 USB JTAG/serial debug unit (COM…) 或 USB 串行设备 (COM…)，Mac 上也可能带 usbmodem。不要选 PCI Serial Port，那是电脑自带的。没看到的话，先取消，换一根数据线或换一个 USB 口，再重做第 2 步。",
    stuck: "超过 1 分钟没有进展，就刷新这一页，换一根数据线，或换一个 USB 口，从第 2 步重来。",
    helpBody: "连不上配件，就关掉可能正连着它的程序（例如 Arduino IDE），再重做第 2 步。",
    pairRecovery: "SaySo 提示“这个配件已被配对”？原来那台 iPhone 还在：把配件插上去，在 SaySo 的“设置 → SaySo 配件”点“移除配件”。",
    pairWithoutOriginal: "不在了，或者就是这台：照上面三步重装配件程序，再回来配对。",
    official: "M5Stack 官方下载模式说明",
    details: "版本和校验",
    version: "配件程序版本",
    acceptance: `把配件接到 iPhone，在 SaySo App 打开“设置 → SaySo 配件”，查看“配件程序版本”。如果显示 ${RELEASE_VERSION}，可以跳过重装。`,
    install: "开始安装",
    locked: "准备中…",
    failed: installHelp.zh.fileCheck,
    toolFailed: "安装工具未能加载。请检查网络，再刷新页面重试。",
    handoffTitle: "在电脑上继续",
    handoffBody: "点“复制链接，在电脑上打开”，发到电脑，用 Chrome 或 Edge 打开。",
    noScriptInstall: "请在电脑上的 Chrome 或 Edge 中启用 JavaScript 并打开本页，再点“开始安装”。",
    copyLink: "复制链接，在电脑上打开",
    copySuccess: "已复制",
    copyFallback: "请复制这个地址，在电脑上打开。",
    otherBrowser: {
      handoffTitle: "请用电脑上的 Chrome 或 Edge 打开",
      handoffBody: "这个浏览器连不上配件。",
      copyLink: "复制链接",
    },
  },
};

// Text for each drawing in flash-art.js.
export const diagramAlts = {
  connect: [
    "One end of the cable is in the accessory and the other goes into the computer.",
    "数据线一头接配件，另一头插进电脑。",
  ],
  hold: [
    "A finger holds the small side button for at least 2 seconds. The green light next to it comes on, then turns off when you let go. The large front button isn’t used.",
    "手指按住侧边小键 2 秒以上，小键旁边的绿灯亮起；松手后，绿灯自己关掉。正面大键不用按。",
  ],
  choose: [
    "The item that just appeared in the list is the accessory. Select it, then click “Connect”.",
    "列表里多出来的那一项就是配件。选中它，再点“连接”。",
  ],
  phone: [
    "The accessory is unplugged from the computer and plugged into the phone.",
    "把配件从电脑上拔下，插到手机上。",
  ],
  replay: ["Select to replay.", "点一下重看。"],
};
