import { flashCopy, installHelp } from "./flash-copy.js";
import { createInstallFigure } from "./flash-art.js";
import { setProse } from "../prose.js";

export const dialogCopy = {
  zh: {
    confirm: "确认安装",
    confirmBody: flashCopy.zh.confirmCaption,
    install: "确认安装",
    back: "返回",
    close: "关闭",
    ok: "知道了",
    finished: "安装好了！",
    finishedBody: "从电脑上拔下，插到 iPhone，打开 SaySo，点“配对配件”。",
    preparing: "正在准备…",
    erasing: "正在清空旧数据…",
    writing: "正在安装…",
    verifying: "正在核对安装结果…",
    restarting: "正在完成安装…",
    keep: "预计 1–2 分钟。保持数据线连接和网页打开，让安装能够完成。",
    slow: "准备已超过 1 分钟。先刷新这一页。" + installHelp.zh.downloadMode,
    error: "这次没装好",
    noPort:
      "刚才没选配件？请再点“开始安装”，选刚接入配件后出现的那一项（通常叫 USB JTAG/serial debug unit），再点“连接”。",
    connectionFailed: "没能连上配件。" + installHelp.zh.serialPort,
    wrongDevice:
      "选中的设备不是支持的 AtomS3 Lite。请重新点“开始安装”，选刚接入配件后出现的那一项（通常叫 USB JTAG/serial debug unit）。",
    safetyFailed: [
      "无法确认这是 AtomS3 Lite（C124），安装已停止。请核对包装上的型号：如果不是，请看“",
      "去哪里买配件",
      "”；如果是 C124，请重做第 2 步。",
    ],
    checkFailed: installHelp.zh.fileCheck,
    toolFailed:
      "安装工具未能加载，已停止安装。请检查网络并刷新页面，重新加载工具，再点“开始安装”。",
    writeFailed:
      "安装中断了。请换一根能传数据的线，或换一个 USB 口，重做第 2 步，再点“开始安装”。安装完成后即可和 iPhone 配对。",
    verifyFailed:
      "安装结果没能核对通过。请换一根能传数据的线，或换一个 USB 口，重做第 2 步，再点“开始安装”。安装完成后即可和 iPhone 配对。",
    progressLabel: "安装进度",
  },
  en: {
    confirm: "Confirm installation",
    confirmBody: flashCopy.en.confirmCaption,
    install: "Confirm installation",
    back: "Back",
    close: "Close",
    ok: "OK",
    finished: "All installed!",
    finishedBody:
      "Unplug it, connect it to your iPhone, open SaySo, and tap “Pair accessory”.",
    preparing: "Getting ready…",
    erasing: "Clearing old data…",
    writing: "Installing…",
    verifying: "Checking the installation…",
    restarting: "Finishing up…",
    keep: "This usually takes 1–2 minutes. Keep the cable connected and this page open so installation can finish.",
    slow: "This is taking longer than usual. Reload this page. " + installHelp.en.downloadMode,
    error: "Installation didn’t finish",
    noPort:
      "Didn’t select the accessory? Click “Start installation” again, choose the item that appeared when you connected the accessory (usually USB JTAG/serial debug unit), then click “Connect”.",
    connectionFailed: "We couldn’t connect to the accessory. " + installHelp.en.serialPort,
    wrongDevice:
      "The selected device isn’t a supported AtomS3 Lite. Click “Start installation” again and choose the item that appeared when you connected the accessory (usually USB JTAG/serial debug unit).",
    safetyFailed: [
      "We couldn’t confirm this is an AtomS3 Lite (C124), so installation stopped. Check the model on the box. If it’s a different model, see ",
      "Where to buy",
      ". If it is a C124, repeat step 2.",
    ],
    checkFailed: installHelp.en.fileCheck,
    toolFailed:
      "The installation tool couldn’t load, so installation stopped. Check your connection, reload the page, then click “Start installation” again.",
    writeFailed:
      "Installation was interrupted. Try another data cable or USB port, repeat step 2, then click “Start installation”. You can pair the accessory with your iPhone once installation finishes.",
    verifyFailed:
      "The installation check didn’t pass. Try another data cable or USB port, repeat step 2, then click “Start installation”. You can pair the accessory with your iPhone once installation finishes.",
    progressLabel: "Installation progress",
  },
};

export function createFlashDialog({ language, onLanguage, onInstall }) {
  const dialog = document.createElement("dialog");
  dialog.className = "flash-dialog";
  dialog.setAttribute("aria-labelledby", "flash-dialog-title");
  dialog.setAttribute("aria-describedby", "flash-dialog-body");
  // Static DOM only: no error messages, device names or network data are HTML.
  dialog.innerHTML = `<div class="dialog-top"><span>SaySo · AtomS3 Lite</span><nav aria-label="Language"><button type="button" lang="zh-CN" data-lang="zh">中文</button><button type="button" lang="en" data-lang="en">English</button></nav></div><div class="dialog-figure" aria-hidden="true"></div><h2 id="flash-dialog-title"></h2><p id="flash-dialog-body" role="status" aria-live="polite"></p><progress class="visually-hidden" max="100"></progress><p class="dialog-warning" role="status" hidden></p><div class="dialog-actions"><button type="button" class="secondary" data-action="close"></button><button type="button" class="primary" data-action="install"></button></div>`;
  document.body.append(dialog);
  const el = (selector) => dialog.querySelector(selector);
  const drawFigure = createInstallFigure(el(".dialog-figure"));
  let state = { phase: "confirm" },
    lang = language;
  const busy = () => !["confirm", "finished", "error"].includes(state.phase);
  function render(next = state, locale = lang) {
    state = next;
    lang = locale;
    const t = dialogCopy[lang],
      active = busy();
    dialog.closedBy = active ? "none" : "closerequest";
    dialog.dataset.phase = state.phase;
    dialog.lang = lang === "zh" ? "zh-CN" : "en";
    setProse(el("h2"), t[state.phase] || t.preparing);
    const body = el("#flash-dialog-body");
    if (state.phase === "error" && state.error === "safetyFailed") {
      const [before, label, after] = t.safetyFailed;
      const link = document.createElement("a");
      link.href = lang === "zh" ? "../buy/" : "../buy/en/";
      setProse(link, label.trim());
      const start = document.createElement("span");
      const end = document.createElement("span");
      setProse(start, before);
      setProse(end, after);
      body.replaceChildren(start, link, end);
    } else {
      setProse(body,
        state.phase === "confirm"
          ? t.confirmBody
          : state.phase === "finished"
            ? t.finishedBody
            : state.phase === "error"
              ? t[state.error] || t.writeFailed
              : t.keep);
    }
    const progress = el("progress");
    progress.hidden = !active;
    progress.setAttribute("aria-label", t.progressLabel);
    if (Number.isFinite(state.percent)) progress.value = state.percent;
    else progress.removeAttribute("value");
    // A drawing problem must never interrupt an installation.
    try {
      drawFigure(state, lang);
    } catch {}
    el(".dialog-warning").hidden = !state.slow;
    setProse(el(".dialog-warning"), t.slow);
    el('[data-action="install"]').hidden = state.phase !== "confirm";
    el('[data-action="install"]').textContent = t.install;
    el('[data-action="close"]').hidden = active;
    el('[data-action="close"]').textContent =
      state.phase === "confirm" ? t.back : state.phase === "error" ? t.ok : t.close;
    for (const button of dialog.querySelectorAll("[data-lang]"))
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  }
  for (const button of dialog.querySelectorAll("[data-lang]"))
    button.addEventListener("click", () => onLanguage(button.dataset.lang));
  el('[data-action="close"]').addEventListener("click", () => dialog.close());
  el('[data-action="install"]').addEventListener("click", () => {
    if (state.phase === "confirm") onInstall();
  });
  dialog.addEventListener("cancel", (event) => {
    if (busy()) event.preventDefault();
  });
  const previousFocus = document.activeElement;
  dialog.addEventListener(
    "close",
    () => {
      dialog.remove();
      previousFocus?.focus();
    },
    { once: true },
  );
  render();
  return {
    element: dialog,
    render,
    show() {
      dialog.showModal();
      el(
        state.phase === "confirm"
          ? '[data-action="install"]'
          : '[data-action="close"]',
      ).focus();
    },
  };
}
