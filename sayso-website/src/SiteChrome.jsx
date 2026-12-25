import { ArrowRight, List, Moon, Sun, X } from "@phosphor-icons/react";
import { copy } from "./copy.js";
import { pageHref } from "./pages.js";
import { prose } from "./Prose.jsx";

const labels = {
  en: {
    home: "Home",
    support: "Troubleshooting",
    buy: "Where to buy",
    main: "Main navigation",
    mobile: "Mobile navigation",
    footer: "Footer navigation",
  },
  zh: {
    home: "首页",
    support: "遇到问题",
    buy: "去哪里买配件",
    main: "主导航",
    mobile: "手机导航",
    footer: "页脚导航",
  },
};

// `prefix` leads from the current page to the site root. site-chrome.js adds the menu and appearance switch.
export function SiteHeader({ lang, page, prefix, languageLinks }) {
  const t = copy[lang];
  const names = labels[lang];
  const navId = `mobile-navigation-${lang}`;
  const nav = ["start", "buy", "guides", "support"].map((key) => (
    <a
      key={key}
      href={pageHref(key, lang, prefix)}
      aria-current={page === key ? "page" : undefined}
    >
      {names[key] || t[key]}
    </a>
  ));
  const language = (locale, text) => (
    <a
      className={lang === locale ? "current-language" : undefined}
      lang={locale === "zh" ? "zh-CN" : "en"}
      href={languageLinks[locale]}
      data-site-language={locale}
      aria-current={lang === locale ? "true" : undefined}
    >
      {text}
    </a>
  );
  return (
    <div data-site-header data-header-locale={lang}>
      <header className="site-header shell">
        <a
          className="brand"
          href={pageHref("home", lang, prefix)}
          aria-label={`SaySo · ${names.home}`}
        >
          <img src={`${prefix}assets/sayso-88.png`} alt="" width="44" height="44" />
          <span>SaySo</span>
        </a>
        <nav className="desktop-nav" aria-label={names.main}>
          {nav}
        </nav>
        <div className="header-tools">
          <div className="language-button" role="group" aria-label={t.language}>
            {language("en", "EN")}
            <span aria-hidden>/</span>
            {language("zh", "中文")}
          </div>
          <button
            type="button"
            className="icon-button theme-button"
            aria-label={t.theme}
            title={t.theme}
          >
            <Moon aria-hidden data-icon="dark" />
            <Sun aria-hidden data-icon="light" />
          </button>
          <button
            type="button"
            className="icon-button menu-button"
            aria-label={t.menu}
            aria-expanded={false}
            aria-controls={navId}
            data-open-label={t.menu}
            data-close-label={t.closeMenu}
          >
            <List aria-hidden data-icon="open" />
            <X aria-hidden data-icon="close" />
          </button>
        </div>
      </header>
      <nav id={navId} className="mobile-nav shell" aria-label={names.mobile} hidden>
        {nav}
      </nav>
      <noscript>
        <nav className="static-links shell" aria-label={names.main}>
          {nav}
        </nav>
      </noscript>
    </div>
  );
}

export function SiteFooter({ lang, prefix }) {
  const t = copy[lang];
  return (
    <footer className="site-footer shell" data-footer-locale={lang}>
      <div className="footer-row">
        <p>{prose(t.disclaimer)}</p>
        <nav aria-label={labels[lang].footer}>
          {["guides", "support", "privacy", "terms", "licenses"].map(key => (
            <a key={key} href={pageHref(key, lang, prefix)}>{t[key]}</a>
          ))}
        </nav>
      </div>
    </footer>
  );
}

export function NotFound({ lang, prefix }) {
  const t = copy[lang];
  const names = labels[lang];
  const links = [["home", names.home], ["start", t.start], ["support", names.support]];
  return (
    <div className="not-found">
      <h1>{prose(t.notFound)}</h1>
      <p>{prose(t.notFoundDetail)}</p>
      <nav aria-label={names.main}>
        {links.map(([key, name]) => (
          <a key={key} href={pageHref(key, lang, prefix)}>
            {name}
            <ArrowRight aria-hidden />
          </a>
        ))}
      </nav>
    </div>
  );
}
