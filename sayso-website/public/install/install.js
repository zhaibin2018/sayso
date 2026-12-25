import { getLanguage, rememberLanguage } from "../language.js";
// This page holds both languages. Without scripts, its #en and #zh links switch by CSS.
const render = (locale) => {
  document.title = document.querySelector(`[data-locale="${locale}"] h1`).textContent + " · SaySo";
  document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  for (const section of document.querySelectorAll("[data-locale]"))
    section.hidden = section.dataset.locale !== locale;
  for (const link of document.querySelectorAll("[data-install-language]")) {
    if (link.dataset.installLanguage === locale) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
};
for (const link of document.querySelectorAll("[data-install-language]"))
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const locale = link.dataset.installLanguage;
    rememberLanguage(locale);
    render(locale);
  });
const fragmentLanguage = location.hash.slice(1);
render(["zh", "en"].includes(fragmentLanguage) ? fragmentLanguage : getLanguage());
document.body.dataset.documentReady = "";
