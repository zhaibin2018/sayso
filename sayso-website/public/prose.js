const han = /\p{Script=Han}/u;
const startsHan = /^\p{Script=Han}/u;
const canBreakAfter = /[\p{Script=Han}，。！？、；：”）]$/u;
const segmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter("zh-CN", { granularity: "word" })
  : null;
const latinTerms = /\b(?:[A-Za-z0-9]+(?:[-‑][A-Za-z0-9.]+)+|USB JTAG\/serial debug unit|PCI Serial Port|Arduino IDE|GitHub Pages|M5Stack AtomS3 Lite|AtomS3 Lite|ChatGPT Plus|SaySo (?:Pro|App)|iPhone \d+(?: Pro)?|TestFlight)\b/u;
const settingsPath = /(?:“设置 → (?:SaySo 配件|支持与版本)”|设置\s*→\s*(?:数据管理|SaySo 配件|“断开 SaySo 服务”))[，；。]?/u;
const englishSettingsPath = /“?Settings\s*→\s*(?:Manage data|“?SaySo accessory”?|“Disconnect SaySo service”|Support & version”)/u;
const example = /：?“这个开关是干什么的？”/u;
const closingPair = /[，、；：。！？][“”‘’（）)】》」』]+/u;
const punctuationStart = /^[，、；：。！？…·”’）)】》」』→↗←↓↑]/u;
const chineseTerms = /“\p{Script=Han}{1,9}”|（[^（）！？。；，]{1,24}）|第\s*\d+(?:[、，]\d+)*\s*[步骤节项]|\d+(?:[–—-]\d+)?\s*(?:分钟|秒钟|小时|秒|天|年|月|日|次|张)|iPhone\s+上(?=。)|隐私政策|犯难|干什么|包装|额度|机型|重试|截图|滑动|自带|第三方|清空|内置|示意图|端口号|一键|截屏|权限|开放|小配件|通常需要|安装工具|服务器|删除数据|连接链接|连接|装上|接上|配对码|配对|账号|诊断|设置|串口|数据线|复位键|本页|测试版|帮你点|开始共享|看屏幕|辅助触控|执行触控手势/u;
const englishExample = /“What does this switch do\?”/u;
const latinBindings = new RegExp(`(${englishSettingsPath.source}|${englishExample.source}|${latinTerms.source})`, "gu");
const mixedTerms = /“发现 SaySo 配件”(?:后，?)?|“准备配件”页[，。]?|“配件已和另一台 iPhone 配对”时，?|(?:App|SaySo) 里[，。；]?|地区 · DigiKey|SaySo 配件|App 切换器|USB(?:[-‑]C)? [口线]/u;
const chineseBindings = new RegExp(`(${settingsPath.source}|${example.source}|${mixedTerms.source}|${latinTerms.source}|${chineseTerms.source}|${closingPair.source})`, "gu");

function compactPair(text) {
  const [mark, next, ...rest] = text;
  const markClass = mark === "？" ? "punctuation-mark question-mark" : "punctuation-mark";
  const openClass = { "“": "opening-double", "‘": "opening-single", "（": "opening-parenthesis" }[next];
  return {
    text, className: "closing-punctuation",
    parts: [{ text: mark, className: markClass },
      openClass ? { text: next, className: openClass } : next, rest.join("")],
  };
}

function unbroken(text) {
  const pairs = new RegExp(`(${closingPair.source})`, "gu");
  const parts = text.split(pairs);
  if (parts.length === 1) return { text, className: "unbroken" };
  const compact = parts.map((part, index) => index % 2 ? compactPair(part) : part).filter(Boolean);
  return { text, className: "unbroken", parts: compact };
}

export function proseParts(value) {
  const chinese = han.test(value);
  if (!chinese && !latinTerms.test(value) && !englishSettingsPath.test(value) && !englishExample.test(value)) return [value];
  const bindings = chinese ? chineseBindings : latinBindings;
  const parts = value.split(bindings).flatMap((part, index, parts) => {
    if (index % 2) {
      if (closingPair.exec(part)?.[0] === part) {
        const pair = compactPair(part);
        return startsHan.test(parts[index + 1]) ? [pair, null] : [pair];
      }
      const token = unbroken(part);
      const previous = parts[index - 1] || parts[index - 2] || "";
      const breakBefore = (canBreakAfter.test(previous) && /^[\p{Script=Han}“（]/u.test(part))
        || (part.startsWith("（") && /[A-Za-z0-9]$/.test(previous));
      return [
        ...(breakBefore ? [null] : []),
        token,
        ...(canBreakAfter.test(part) && startsHan.test(parts[index + 1]) ? [null] : []),
      ];
    }
    if (!segmenter || !han.test(part)) return [part];
    const words = [...segmenter.segment(part)];
    return words.flatMap(({ segment }, position) => {
      const previous = words[position - 1]?.segment ?? "";
      const boundary = canBreakAfter.test(previous) && startsHan.test(segment);
      const word = /^\p{Script=Han}{2,}$/u.test(segment)
        ? { text: segment, className: "unbroken" }
        : segment;
      return boundary ? [null, word] : [word];
    });
  });
  const rendered = parts.filter(part => part !== "");
  return rendered.filter((part, index) => {
    if (part !== null) return true;
    const next = rendered[index + 1]?.text ?? rendered[index + 1] ?? "";
    const after = rendered[index + 2]?.text ?? rendered[index + 2] ?? "";
    return !punctuationStart.test(next) &&
      !(/^\p{Script=Han}$/u.test(next) && punctuationStart.test(after));
  });
}

const escapeHTML = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function proseHTML(value) {
  const render = part => {
    if (part === null) return "<wbr>";
    if (typeof part === "string") return escapeHTML(part);
    return `<span class="${part.className}">${part.parts ? part.parts.map(render).join("") : escapeHTML(part.text)}</span>`;
  };
  return proseParts(value).map(render).join("");
}

export function setProse(element, value) {
  const render = part => {
    if (part === null) return document.createElement("wbr");
    if (typeof part === "string") return part;
    const span = document.createElement("span");
    span.className = part.className;
    if (part.parts) span.append(...part.parts.map(render));
    else span.textContent = part.text;
    return span;
  };
  element.replaceChildren(...proseParts(value).map(render));
}
