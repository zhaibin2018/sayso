// Only the English home page loads this, before anything is drawn. Old #/ links and the first
// language guess move to the page's own address; replace() keeps the Back button working.
(() => {
  let saved;
  try { saved = localStorage.getItem("sayso-language"); } catch {}
  const zh = saved ? saved === "zh" : /^zh(-|$)/i.test(navigator.languages?.[0] || navigator.language || "");
  const old = location.hash.match(/^#(zh\/|\/)?(start|requirements|buy|guides|support|privacy|terms|licenses|firmware)(?:\?section=([\w-]+))?$/);
  let to;
  if (old) {
    const cn = old[1] === "zh/" || zh;
    to = old[2] === "firmware" ? (cn ? "flash/zh.html" : "flash/")
      : old[2] + (cn ? "/" : "/en/") + (old[3] ? "#" + old[3] : "");
  } else if (location.hash === "#zh" || (zh && location.hash !== "#en")) to = "zh/";
  // Keep where the visitor came from (?ref=...): it goes before the # part.
  if (to) location.replace(to.replace(/#|$/, (hash) => (location.search ?? "") + hash));
})();
