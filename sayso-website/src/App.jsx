import { Fragment, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowCounterClockwise,
  Play,
  Pause,
  SpeakerSlash,
  SpeakerHigh,
  ClosedCaptioning,
  DeviceMobile,
  UserCircle,
  WifiHigh,
  Cpu,
  Laptop,
  HandTap,
  Info,
  DownloadSimple,
  Warning,
} from "@phosphor-icons/react";
import { copy } from "./copy";
import { SiteHeader, SiteFooter, NotFound } from "./SiteChrome.jsx";
import { prose } from "./Prose.jsx";
import { getLanguage, rememberLanguage } from "../public/language.js";
import { getTheme, toggleTheme, watchTheme } from "../public/site-preferences.js";
import { copyAccessoryLink } from "../public/accessory-setup-copy.js";
import { accessorySetup, installation, serviceDefinition, sharingInstructions, switchingGuide } from "./installation.js";
import {
  normalizeConfig,
  sceneIds,
  linkTarget,
} from "./config.mjs";
import "@fontsource-variable/inter";

const entryLanguage = () => {
  const fragment = location.hash.slice(1);
  return fragment === "zh" || fragment === "en" ? fragment : null;
};
const currentRoute = () =>
  entryLanguage() ? "home" : location.hash.replace(/^#\/?/, "").split("?")[0] || "home";
const privacySectionFromHash = () => location.hash.match(/^#\/privacy\?section=(section-\d+)$/)?.[1] ?? null;
const asset = (path) =>
  path?.startsWith("https://") ? path : `${import.meta.env.BASE_URL}${path}`;
const external = { target: "_blank", rel: "noopener noreferrer" };
function Link({
  to,
  children,
  className = "",
  arrow = true,
  kind = "route",
  ...props
}) {
  const target = linkTarget(to, kind);
  if (!target) return <span className={className}>{children}</span>;
  const outside = target.external;
  return (
    <a
      href={target.href}
      className={`text-link ${className}`}
      {...(outside ? external : {})}
      {...props}
    >
      <span className="link-label">{prose(typeof children === "string" ? children.trim() : children)}</span>
      {arrow &&
        (outside ? <ArrowUpRight aria-hidden /> : <ArrowRight aria-hidden />)}
    </a>
  );
}
export function App() {
  const [lang, setLang] = useState(() => entryLanguage() ?? getLanguage());
  const [theme, setTheme] = useState(getTheme);
  const [route, setRoute] = useState(currentRoute);
  const [privacySection, setPrivacySection] = useState(privacySectionFromHash);
  const [menu, setMenu] = useState(false);
  const [config, setConfig] = useState(() => normalizeConfig());
  const [configError, setConfigError] = useState(false);
  const main = useRef(null);
  const t = copy[lang];
  useEffect(() => {
    const sync = (event) => {
      if (event.key === "sayso-language" || event.key === null) setLang(getLanguage());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => watchTheme(setTheme), []);
  useEffect(() => {
    const abort = new AbortController();
    fetch(`${import.meta.env.BASE_URL}site-config.json`, {
      signal: abort.signal,
    })
      .then((r) => {
        if (!r.ok) throw new Error("configuration unavailable");
        return r.json();
      })
      .then((raw) => {
        setConfig(normalizeConfig(raw));
      })
      .catch((e) => {
        if (e.name !== "AbortError") setConfigError(true);
      });
    return () => abort.abort();
  }, []);
  useEffect(() => {
    const change = () => {
      setRoute(currentRoute());
      const section = privacySectionFromHash();
      setPrivacySection(section);
      const locale = entryLanguage();
      if (locale) setLang(locale);
      setMenu(false);
      if (!section) {
        window.scrollTo(0, 0);
        main.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (!privacySection) return;
    document.getElementById(privacySection)?.scrollIntoView();
  }, [privacySection]);
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  }, [lang]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    document.title = route === "home" ? "SaySo – Talk & Tap" : `${t[route] || t.notFound} · SaySo`;
  }, [route, t, lang]);
  const props = { t, lang, config };
  let page;
  switch (route) {
    case "home":
      page = <Home {...props} />;
      break;
    case "start":
      page = <Start {...props} />;
      break;
    case "requirements":
      page = <Requirements {...props} />;
      break;
    case "guides":
      page = <Guides {...props} />;
      break;
    case "firmware":
      page = <Firmware {...props} />;
      break;
    case "buy":
      page = <Buy {...props} />;
      break;
    case "privacy":
      page = <Privacy {...props} />;
      break;
    case "terms":
      page = <Terms {...props} />;
      break;
    case "support":
      page = <Support {...props} />;
      break;
    case "licenses":
      page = <Licenses {...props} />;
      break;
    default:
      page = <NotFound lang={lang} />;
  }
  const notFound = page.type === NotFound;
  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
      >
        {prose(t.skip)}
      </a>
      <SiteHeader lang={lang} route={route} theme={theme} menu={menu} setMenu={setMenu}
        setLanguage={(locale) => {
          rememberLanguage(locale);
          if (entryLanguage()) history.replaceState(history.state, "", `#${locale}`);
          setLang(locale);
        }}
        onTheme={() => setTheme(toggleTheme(theme))} />
      <main
        id="main-content"
        ref={main}
        tabIndex={-1}
        className={`shell route-${notFound ? "not-found" : route}`}
      >
        {!notFound && configError && (
          <p className="notice" role="status">
            <Info />
            <span>{prose(t.configError)}</span>
          </p>
        )}
        {!notFound && !(route === "home" && config.testFlightUrl) && <div className="preview-banner">
          {config.testFlightUrl ? (
            <Link to={config.testFlightUrl} data-beta-link="banner">{t.betaJoin}</Link>
          ) : (
            <span>{prose(t.betaPending)}</span>
          )}
        </div>}
        {page}
      </main>
      {!notFound && <SiteFooter lang={lang} repositoryUrl={config.repositoryUrl} />}
    </>
  );
}
function Download({ t, config }) {
  const [qr, setQr] = useState(null);
  useEffect(() => {
    let live = true;
    setQr(null);
    QRCode.toDataURL(config.appStoreUrl, {
      width: 140,
      margin: 2,
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (live) setQr(url);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [config.appStoreUrl]);
  return (
    <div className="download-block">
      <div className="download-row">
        <a
          className={`download-button ${config.appStoreBadge ? "official-badge" : ""}`}
          href={config.appStoreUrl}
          {...external}
        >
          {config.appStoreBadge ? (
            <img src={asset(config.appStoreBadge)} alt={t.download} />
          ) : (
            <>
              <DownloadSimple />
              {prose(t.download)}
            </>
          )}
        </a>
        {qr && (
          <div className="qr-slot">
            <img src={qr} alt={t.qrLabel} width="96" height="96" />
          </div>
        )}
      </div>
    </div>
  );
}
function AccessorySetupLink({ lang, prefix, className = "document-link", arrow = false, children }) {
  const setup = accessorySetup[lang];
  const href = prefix ? prefix + setup.path : asset(setup.path);
  return <a className={className} href={href}><span className={arrow ? "link-label" : undefined}>{prose(children ?? setup.open)}</span>{arrow && <ArrowRight aria-hidden />}</a>;
}

function AccessorySetupCopy({ setup, staticDocument }) {
  const url = new URL(setup.url);
  return (
    <div className="accessory-setup-copy">
      <p>{prose(setup.note)}</p>
      <p className="install-prompt">{url.origin}<wbr />{url.pathname + url.search}</p>
      <button
        type="button"
        className="button-primary"
        data-copy-accessory-link=""
        data-copied={setup.copied}
        data-copy-failed={setup.copyFailed}
        hidden={staticDocument}
        onClick={staticDocument ? undefined : copyAccessoryLink}
      >
        <span>{prose(setup.copy)}</span>
      </button>
      <p role="status" />
    </div>
  );
}

export function Home({ t, lang, config }) {
  const [scene, setScene] = useState("food");
  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <h1 id="home-title">{prose(t.headline)}</h1>
        <p className="hero-subtitle">{prose(t.subtitle)}</p>
        <p className="hero-safety-note">{prose(t.finalTapNote)}</p>
        {config.appStoreUrl && <Download t={t} config={config} />}
        <Link className="button-primary" to={config.testFlightUrl || "start"} data-beta-link={config.testFlightUrl ? "hero" : undefined}>{config.testFlightUrl ? t.betaJoin : lang === "zh" ? "查看开始步骤" : "See how to get started"}</Link>
        <div className="hero-requirements">
          <p>{prose(t.hardware)}</p>
          <Link to="requirements">{t.checkAll}</Link>
          <p><AccessorySetupLink lang={lang} className="text-link" arrow /></p>
        </div>
      </section>
      <section className="demo-section" aria-labelledby="demo-title">
        <PortraitVideo
          key={`${scene}-${lang}`}
          scene={scene}
          video={config.videos[scene]}
          t={t}
          lang={lang}
        />
        <div className="demo-copy">
          <h2 id="demo-title">
            <span>{prose(t.everyday[0])}</span>{" "}
            <span>{prose(t.everyday[1])}</span>
          </h2>
          <p>{prose(t.chooseScene)}</p>
          <div className="scene-list" role="group" aria-label={t.chooseScene}>
            {sceneIds.map((id, i) => (
              <button
                key={id}
                className={`scene-button ${scene === id ? "selected" : ""}`}
                aria-pressed={scene === id}
                onClick={() => setScene(id)}
              >
                <span>{prose(t.scenes[i][0])}</span>
                <small>{prose(t.scenes[i][1])}</small>
                <ArrowRight aria-hidden />
              </button>
            ))}
          </div>
          {config.videos[scene] && <p className="playback-note">{prose(t.playback)}</p>}
        </div>
      </section>
      <section className="document-sections home-sharing">
        <h2>{prose(sharingInstructions[lang].title)}</h2>
        <p>{prose(sharingInstructions[lang].short)}</p>
        <p>{prose(sharingInstructions[lang].example)}</p>
        <Link to="start">{t.start}</Link>
      </section>
      <ScreenSharingComparison t={t} />
      <Allowance t={t} paragraphs={t.feeParagraphs} />
      <section className="privacy-strip">
        <Info aria-hidden />
        <div>
          <p>{prose(t.privacyShort)}</p>
          <Link to="privacy">{t.privacyLink}</Link>
        </div>
      </section>
    </>
  );
}
function ScreenSharingComparison({ t }) {
  return (
    <section className="document-sections screen-sharing-comparison">
      <h2>{prose(t.comparisonTitle)}</h2>
      <p>{prose(t.comparisonBody)}</p>
      <p>{prose(t.comparisonDisclaimer)}</p>
      <Link to="https://help.openai.com/en/articles/20001274-chatgpt-voice">{t.officialDocs}</Link>
    </section>
  );
}
function Allowance({ t, paragraphs = [t.free] }) {
  return (
    <section className="pricing-band" aria-label={t.feesTitle}>
      <h2>{prose(t.feesTitle)}</h2>
      {paragraphs.map(paragraph => <p key={paragraph}>{prose(paragraph)}</p>)}
    </section>
  );
}
function PortraitVideo({ scene, video, t, lang }) {
  const ref = useRef(null),
    [error, setError] = useState(false),
    [paused, setPaused] = useState(true),
    [muted, setMuted] = useState(true),
    [captions, setCaptions] = useState(true),
    [time, setTime] = useState(0),
    [duration, setDuration] = useState(0);
  const [reduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [attempt, setAttempt] = useState(0);
  const togglePlay = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => setPaused(true));
    else v.pause();
  };
  const toggleCaption = () => {
    const next = !captions;
    setCaptions(next);
    if (ref.current)
      for (const track of ref.current.textTracks)
        track.mode =
          next &&
          (track.language === lang ||
            (lang === "zh" && !video.captionsZh && track.language === "en"))
            ? "showing"
            : "disabled";
  };
  return (
    <div className="portrait-column">
      <div
        className={`portrait-player ${!video ? "empty" : ""}`}
        aria-label={`${t.scenes[sceneIds.indexOf(scene)][0]} ${t.portrait}`}
      >
        {video && !error ? (
          <video
            key={attempt}
            ref={ref}
            playsInline
            muted={muted}
            poster={asset(video.poster)}
            preload="metadata"
            onError={() => setError(true)}
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(true)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              setDuration(e.currentTarget.duration);
              if (!reduced) e.currentTarget.play().catch(() => setPaused(true));
            }}
            onEnded={() => setPaused(true)}
          >
            {video.webm && <source src={asset(video.webm)} type="video/webm" />}
            <source
              src={asset(video.mp4)}
              type="video/mp4"
              onError={() => setError(true)}
            />
            <track
              kind="captions"
              src={asset(video.captionsEn)}
              srcLang="en"
              label="English"
              default={lang === "en" || !video.captionsZh}
            />
            {video.captionsZh && (
              <track
                kind="captions"
                src={asset(video.captionsZh)}
                srcLang="zh"
                label="中文"
                default={lang === "zh"}
              />
            )}
          </video>
        ) : (
          <div className="media-placeholder" role="status">
            {error ? (
              <>
                <Info size={42} />
                <h3>{prose(t.mediaError)}</h3>
                <button
                  className="button-secondary"
                  onClick={() => {
                    setError(false);
                    setAttempt((a) => a + 1);
                  }}
                >
                  <ArrowCounterClockwise />
                  {prose(t.retry)}
                </button>
              </>
            ) : (
              <>
                <h3>{prose(t.exampleLabel)}</h3>
                <blockquote>{prose(`“${t.sceneExamples[scene][0]}”`)}</blockquote>
                {t.sceneExamples[scene].slice(1).map(line => <p key={line}>{prose(line)}</p>)}
                <small>{prose(t.scenePending)}</small>
                {["food", "message"].includes(scene) && <small className="scene-final-tap">{prose(t.sceneFinalTap)}</small>}
              </>
            )}
          </div>
        )}
        {video && !error ? (
          <div className="video-controls">
            <button
              className="icon-button"
              onClick={togglePlay}
              aria-label={paused ? t.play : t.pause}
            >
              {paused ? <Play weight="fill" /> : <Pause weight="fill" />}
            </button>
            <input
              type="range"
              aria-label={lang === "en" ? "Video position" : "视频进度"}
              min="0"
              max={Number.isFinite(duration) && duration > 0 ? duration : 1}
              step="0.1"
              value={time}
              disabled={!duration}
              onChange={(e) => {
                ref.current.currentTime = Number(e.target.value);
                setTime(Number(e.target.value));
              }}
            />
            <button
              className="icon-button"
              onClick={() => setMuted(!muted)}
              aria-label={muted ? t.unmute : t.mute}
            >
              {muted ? <SpeakerSlash /> : <SpeakerHigh />}
            </button>
            <button
              className={`icon-button ${captions ? "captions-on" : ""}`}
              aria-label={lang === "en" ? "Toggle captions" : "切换字幕"}
              aria-pressed={captions}
              onClick={toggleCaption}
            >
              <ClosedCaptioning />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
const requirementIcons = {
  screen: [DeviceMobile, UserCircle, WifiHigh],
  tapping: [DeviceMobile, Cpu, Laptop],
};
export function Start({ t, lang, config, documentPrefix }) {
  const labels = installation[lang];
  const sharing = sharingInstructions[lang];
  const setup = accessorySetup[lang];
  const { connection, permissions, assistiveTouch, tapping } = labels;
  const supportDirectory = lang === "zh" ? "support/" : "support/en/";
  const resource = path => documentPrefix ? documentPrefix + path : asset(path);
  const support = faq => <a href={resource(`${supportDirectory}#faq-${faq}`)}>{prose(labels.help)}</a>;
  const flashHelp = <a href={resource(`${setup.path}#trouble-installing`)}>{prose(labels.help)}</a>;
  useEffect(() => {
    const focusAssistiveTouch = () => {
      if (location.hash !== "#/start?section=assistive-touch") return;
      const target = document.getElementById("assistive-touch");
      target?.focus({ preventScroll: true });
      target?.scrollIntoView();
    };
    focusAssistiveTouch();
    window.addEventListener("hashchange", focusAssistiveTouch);
    return () => window.removeEventListener("hashchange", focusAssistiveTouch);
  }, []);
  return (
    <div className="start-flow">
      <section className="start-intro" aria-labelledby="start-title">
        <h1 id="start-title">{prose(labels.title)}</h1>
        <div className="start-before">
          <h2>{prose(labels.before)}</h2>
          <p>{prose(t.startPrerequisite)}</p>
          <p>{prose(t.beforeSub)}</p>
        </div>
        <h2>{prose(labels.phone)}</h2>
        <ol className="installation-steps">
          <li>
            <h3>{prose(labels.install.title)}</h3>
            {config.testFlightUrl
              ? <><a href={config.testFlightUrl} data-beta-link="start">{prose(t.betaJoin)}</a>
                <p className="small-note">{prose(labels.install.expected)}</p></>
              : <p>{prose(t.supportBetaPending)}</p>}
          </li>
          <li>
            <h3>{prose(connection.title)}</h3>
            <ol className="setup-actions" type="a">{connection.steps.map(step => <li key={step}><p>{prose(step)}</p></li>)}</ol>
            <p className="small-note">{prose(connection.recovery)}</p>
            <div className="work-chat">
              <p>{prose(serviceDefinition[lang])}</p>
              <p>{prose(labels.workChat)} <Link to={switchingGuide} arrow={false}>{labels.switchLabel}</Link></p>
            </div>
            {support("connect")}
          </li>
          <li>
            <h3>{prose(sharing.title)}</h3>
            <ol className="setup-actions" type="a">{sharing.steps.map(step => <li key={step}><p>{prose(step)}</p></li>)}</ol>
            <p>{prose(sharingInstructions[lang].accessoryPrompt)}</p>
            <p className="small-note">{prose(labels.sharingResult)}</p>
            {support("see-screen")}
          </li>
        </ol>
        {config.appStoreUrl && <a className="button-primary" href={config.appStoreUrl} {...external}>{t.download}</a>}
      </section>
      <section className="optional-control" aria-labelledby="control-title">
        <h2 id="control-title">{prose(installation[lang].optional)}</h2>
        <p>{prose(t.usbRequirement)}</p>
        <ol className="installation-steps">
          {labels.controlSteps.map(([title, body, expected, faq], i) => {
            const [before, after] = i === 0 ? body.split(setup.page) : [body];
            return <li key={title}>
              <h3>{prose(title)}</h3>
              <p>{prose(before)}{i === 0 && <><AccessorySetupLink lang={lang} prefix={documentPrefix}>{setup.page}</AccessorySetupLink>{prose(after)}</>}</p>
              {i === 0 && <>
                <div className="link-row accessory-step-links">
                  <AccessorySetupLink lang={lang} prefix={documentPrefix} className="button-primary text-link" />
                  <a href="#/buy"><span>{prose(lang === "en" ? "Where to buy" : t.buy)}</span></a>
                </div>
                <AccessorySetupCopy setup={setup} staticDocument={Boolean(documentPrefix)} />
              </>}
              <p className="small-note">{prose(expected)}</p>
              {faq === "flash" ? flashHelp : support(faq)}
            </li>;
          })}
          <li id="assistive-touch" tabIndex={-1}>
            <h3>{prose(assistiveTouch.title[0])}<wbr />{prose(assistiveTouch.title[1])}</h3>
            <p>{prose(assistiveTouch.summary)}</p>
            <details className="setup-detail">
              <summary>{prose(assistiveTouch.details)}</summary>
              <ol className="setup-actions" type="a">{assistiveTouch.steps.map(step => <li key={step}><p>{prose(step)}</p></li>)}</ol>
              <p>{prose(assistiveTouch.confirm)}</p>
            </details>
            {support("tapping")}
          </li>
        </ol>
        <details className="setup-detail tapping-permissions">
          <summary>{prose(permissions.title)}</summary>
          <p>{prose(permissions.body)}</p>
          <p>{prose(permissions.injection)}</p>
          <p className="small-note">{prose(t.finalTapNote)}</p>
        </details>
        <section className="tapping-options" aria-labelledby="tapping-options-title">
          <h3 id="tapping-options-title">{prose(tapping.title)}</h3>
          <p>{prose(tapping.subtitle)}</p>
          <dl>
            <dt>{prose(tapping.automatic)}</dt><dd>{prose(tapping.automaticBody)}</dd>
            <dt>{prose(tapping.ask)}</dt><dd>{prose(tapping.askBody)}</dd>
          </dl>
          <p>{prose(tapping.safety)}</p>
        </section>
        {!documentPrefix && <div className="link-row"><Link to="buy">{t.buy}</Link><Link to="firmware">{t.firmware}</Link></div>}
        <p className="small-note">{prose(t.controlCompatibility)}</p>
      </section>
      <Allowance t={t} />
      <section className="start-details" aria-labelledby="details-title">
        <h2 id="details-title">{prose(t.detailsTitle)}</h2>
        <details>
          <summary>{prose(t.need)}</summary>
          <div className="details-content">
            <h3 className="group-label">{prose(t.screenGroup)}</h3>
            <RequirementList rows={t.requirementGroups.screen} group="screen" />
            <h3 className="group-label">{prose(t.controlGroup)}</h3>
            <RequirementList rows={t.requirementGroups.tapping} group="tapping" lang={lang} documentPrefix={documentPrefix} />
          </div>
        </details>
        <details>
          <summary>{prose(t.compatTitle)}</summary>
          <div className="details-content"><Compatibility t={t} config={config} heading={false} supportUrl={documentPrefix && resource(supportDirectory)} /></div>
        </details>
        <details>
          <summary>{prose(t.support)}</summary>
          <div className="details-content start-help">
            <h3>{prose(t.approve)}</h3><p><DocumentText text={t.approveSub} /></p>
            <p>{prose(t.connectedNote)}</p>
            {t.appNameNote && <p>{prose(t.appNameNote)}</p>}
            <p>{prose(t.keyboardNote)}</p>
            {documentPrefix ? <a href={resource(supportDirectory)}>{prose(t.resume)}</a> : <Link to="support">{t.resume}</Link>}
          </div>
        </details>
      </section>
      <ScreenSharingComparison t={t} />
    </div>
  );
}
function RequirementList({ rows, group, lang, documentPrefix }) {
  return rows.map((row, i) => {
    const Icon = requirementIcons[group][i];
    return <Requirement key={row[0]} row={row} Icon={Icon}>
      {Icon === Laptop && <AccessorySetupLink lang={lang} prefix={documentPrefix} className="text-link" arrow />}
    </Requirement>;
  });
}
function Requirement({ row, Icon, children }) {
  return (
    <div className="requirement">
      <Icon aria-hidden />
      <div>
        <h4>{prose(row[0])}</h4>
        <p>{prose(row[1])}</p>
        {children}
      </div>
    </div>
  );
}
function PageHeading({ eyebrow, title, subtitle }) {
  return (
    <div className="page-heading">
      {eyebrow && <p className="eyebrow">{prose(eyebrow)}</p>}
      <h1>{prose(title)}</h1>
      <p>{prose(subtitle)}</p>
    </div>
  );
}
export function Requirements({ t, config, lang }) {
  return (
    <div className="document">
      <PageHeading title={t.requirements} subtitle={t.hardware} />
      <section className="document-sections requirements-detail">
        <h2>{prose(t.screenGroup)}</h2>
        <RequirementList rows={t.requirementGroups.screen} group="screen" />
        <h2>{prose(t.controlGroup)}</h2>
        <RequirementList rows={t.requirementGroups.tapping} group="tapping" lang={lang} />
        <p className="requirements-keyboard">{prose(t.requirementsKeyboard)}</p>
      </section>
      <Compatibility t={t} config={config} />
      <div className="link-row">
        <Link className="button-primary" to="buy">{t.buy}</Link>
        <Link to="start">{t.start}</Link>
      </div>
    </div>
  );
}
function DocumentText({ text, sectionHref }) {
  return text.split(/(\*\*.*?\*\*|saysoapp\.help@gmail\.com|\[[^\]]+\]\(#section-\d+\))/g).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i}>{prose(part.slice(2, -2))}</strong>;
    if (part === "saysoapp.help@gmail.com") {
      return <a className="contact-email" key={i} href={`mailto:${part}`}>{part}</a>;
    }
    const sectionLink = sectionHref && part.match(/^\[([^\]]+)\]\(#(section-\d+)\)$/);
    if (sectionLink) {
      const [, label, section] = sectionLink;
      return <a className="document-link unbroken" key={i} href={sectionHref(section)}>{prose(label)}</a>;
    }
    return prose(part);
  });
}
function DocumentBody({ body, privacyUrl, sectionHref, flashHref }) {
  if (body?.blocks) return body.blocks.map((block, i) => {
    if (block.type === "privacy-reference") return (
      <p key={i}>{block.parts.map((part, index) => typeof part === "string"
        ? <Fragment key={index}>{prose(part)}</Fragment>
        : <a className="document-link" key={part.section} href={`${privacyUrl}#section-${part.section}`}>
          {prose(part.label)}
        </a>)}</p>
    );
    if (block.type === "p") return <p key={i}>{block.link
      ? <>{prose(block.link.before)}{block.link.flashHash && flashHref
        ? <a className="text-link" href={flashHref(block.link.flashHash)}><span className="link-label">{prose(block.link.label)}</span></a>
        : <Link to={block.link.route} arrow={false}>{block.link.label}</Link>}{prose(block.link.after)}</>
      : <DocumentText text={block.text} sectionHref={sectionHref} />}</p>;
    const Tag = block.type === "ol" ? "ol" : "ul";
    return <Tag key={i}>{block.items.map(item => <li key={item}><DocumentText text={item} sectionHref={sectionHref} /></li>)}</Tag>;
  });
  if (!Array.isArray(body)) return <p><DocumentText text={body} /></p>;
  const [lead, ...details] = body;
  return (
    <>
      <p>{prose(lead)}</p>
      {details.length > 0 && (
        <ul>{details.map((item) => <li key={item}>{prose(item)}</li>)}</ul>
      )}
    </>
  );
}
function DocumentSections({ sections, sectionHref, numbered = Boolean(sectionHref) }) {
  return (
    <div className="document-sections">
      {sections.map(([title, body], index) => (
        <section key={title} id={numbered ? `section-${index + 1}` : undefined}>
          <h2>{prose(title)}</h2>
          <DocumentBody body={body} sectionHref={sectionHref} />
        </section>
      ))}
    </div>
  );
}
function Repository({ config, t }) {
  return config.repositoryUrl ? (
    <Link to={config.repositoryUrl}>{t.repoOpen}</Link>
  ) : (
    <p className="notice">
      <Info aria-hidden />
      <span>{prose(t.repoPending)}</span>
    </p>
  );
}
const guideOrder = ["bus", "food", "message", "subscription", "setting"];
export function Guides({ t, config, lang }) {
  return (
    <div className="document">
      <PageHeading
        eyebrow={t.guides}
        title={t.guidesTitle}
        subtitle={t.guidesSub}
      />
      <DocumentSections sections={t.guideSections} />
      <section className="document-sections guide-examples">
        <h2>{prose(t.trySaying)}</h2>
        {guideOrder.map((scene) => {
          const [title, ...examples] = t.guideExamples[scene];
          return (
            <section key={scene}>
              <h3>{prose(title)} <small>{prose(t.scenes[scene === "setting" ? sceneIds.indexOf("setting") : sceneIds.indexOf("food")][1])}</small></h3>
              <ul>
                {examples.map((example) => <li key={example}>{prose(`“${example}”`)}</li>)}
              </ul>
            </section>
          );
        })}
      </section>
      <ScreenSharingComparison t={t} />
      <p>{prose(t.needHelp)} <Link to="support">{t.viewSupport}</Link></p>
      <Link className="button-primary" to="start">
        {prose(t.start)}
      </Link>
    </div>
  );
}
function Compatibility({t,config,heading = true,supportUrl}) {
  const rows=config.compatibility;
  return (      <section className="document-sections" id="compatibility">
        {heading && <h2>{prose(t.compatTitle)}</h2>}
        {rows.length ? (
          <div className="table-scroll" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  {t.compatColumns.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      {prose(r.mode === "screen" ? t.screenMode : t.controlMode)}
                    </td>
                    <td className="compatibility-model">{r.model}</td>
                    <td className="compatibility-version">{r.ios}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        <p>{supportUrl ? <a href={supportUrl}>{prose(t.compatUnverified)}</a> : <Link to="support">{t.compatUnverified}</Link>}</p>
      </section>);
}
export function Firmware({ t, config }) {
  return (
    <div className="document">
      <PageHeading
        title={t.firmwareTitle}
        subtitle={t.firmwareSub}
      />
      <p className="lead">{prose(t.firmwareBody)}</p>
      <section className="accessory-requirements" aria-labelledby="accessory-requirements">
        <h2 id="accessory-requirements">{prose(t.need)}</h2>
        <ul>
          <li>{prose(t.usbRequirement)}</li>
          {t.requirementGroups.tapping.slice(1).map(row => <li key={row[0]}>{prose(row.join(" — "))}</li>)}
        </ul>
      </section>
      <Compatibility t={t} config={config} />
      {config.installerPath || config.installerUrl ? (
        <Link className="button-primary" to={config.installerPath || config.installerUrl}
          kind={config.installerPath ? "app" : "route"}>{t.installer}</Link>
      ) : (
        <a className="button-primary" href={asset("flash/")}>{t.installer}</a>
      )}
      <div className="link-row">
        <Link to="requirements">{t.checkAll}</Link>
        <Link to="buy">{t.buy}</Link>
      </div>
    </div>
  );
}
function Buy({ t }) {
  const groups = [
    {
      title: t.buyGroupOfficial,
      items: [
        [
          t.officialShop,
          t.officialShopDesc,
          "https://shop.m5stack.com/products/atoms3-lite-esp32s3-dev-kit",
        ],
      ],
    },
    {
      title: t.buyGroupUS,
      items: [
        [t.amazonUS, t.amazonUSDesc, "https://www.amazon.com/dp/B0D6S1LD1G"],
      ],
    },
    {
      title: t.buyGroupSG,
      items: [
        [
          t.amicus,
          t.amicusDesc,
          "https://amicus.com.sg/products/atoms3-lite-esp32s3-dev-kit/",
        ],
        [t.amazonSG, t.amazonSGDesc, "https://www.amazon.sg/dp/B0D6S1LD1G"],
      ],
    },
    {
      title: t.buyGroupAll,
      items: [
        [
          t.digikey,
          t.digikeyDesc,
          "https://www.digikey.com/en/products/detail/m5stack-technology-co-ltd/C124/18070571",
        ],
      ],
    },
  ];

  return (
    <div className="document buy-document">
      <PageHeading eyebrow={t.buy} title={t.buyTitle} subtitle={t.buyIntro} />
      <p className="notice">
        <Warning aria-hidden />
        <strong>{t.buyModel}</strong>
      </p>
      <p className="buy-description">{prose(t.buySub)}</p>
      {groups.map(({ title, items }) => (
        <Fragment key={title}>
          <h2>{prose(title)}</h2>
          <div className="vendor-list">
            {items.map(([name, description, url]) => (
              <a key={url} href={url} {...external}>
                <span>
                  <strong>{name}</strong>
                  <small>{description}</small>
                </span>
                <span>
                  <span>{prose(t.vendor)}</span>
                  <ArrowUpRight aria-hidden />
                </span>
              </a>
            ))}
          </div>
        </Fragment>
      ))}
      <p>{prose(t.buyNote)}</p>
      <div className="link-row">
        <Link to="requirements">{t.viewCompat}</Link>
        <Link className="button-primary" to="firmware">{t.firmware}</Link>
      </div>
    </div>
  );
}
function PublisherInfo({ t, config }) {
  return (
    <p className="publisher-info">
      {prose(t.publisherLabel + t.publisherType + (config.publisherName || t.publisherPending))}
      {config.supportEmail && <>
        {prose(t.publisherContact)}<wbr />
        <a className="contact-email" href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a>
      </>}
    </p>
  );
}
export function Privacy({ t, config, staticDocument = false }) {
  const sectionHref = section => staticDocument ? `#${section}` : `#/privacy?section=${section}`;
  return (
    <div className="document">
      <PageHeading
        eyebrow={t.privacy}
        title={t.privacyTitle}
        subtitle={t.privacySub}
      />
      {!config.privacyApproved && (
        <p className="notice">
          <Info aria-hidden />
          <span>{prose(t.draft)}</span>
        </p>
      )}
      <PublisherInfo t={t} config={config} />
      <p className="lead">{prose(t.privacyIntro)}</p>
      <DocumentSections sections={t.privacySections} sectionHref={sectionHref} />
      <section className="document-sections">
        <h2>{prose(t.privacyResources)}</h2>
        <ul>
          <li><Link arrow={false} to="https://openai.com/policies/privacy-policy/">{t.openaiPrivacy}</Link></li>
          <li><Link arrow={false} to="https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt">{t.openaiDataControls}</Link></li>
          <li><Link arrow={false} to="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection">{t.githubPagesData}</Link></li>
        </ul>
      </section>
      <Link to="support">{t.support}</Link>
    </div>
  );
}
export function Terms({ t, config }) {
  const terms = t.termsDocument;
  return (
    <div className="document">
      <PageHeading eyebrow={t.terms} title={terms.title} subtitle={terms.effectiveDate} />
      <PublisherInfo t={t} config={config} />
      <p className="lead">{prose(terms.intro)}</p>
      <DocumentSections sections={terms.sections(config.supportEmail || "")} numbered />
      <section className="document-sections">
        <h2>{prose(terms.resources)}</h2>
        <ul>
          <li><Link arrow={false} to="privacy">{t.privacyTitle}</Link></li>
          <li><Link arrow={false} to="https://openai.com/policies/terms-of-use/">{terms.openaiTerms}</Link></li>
        </ul>
      </section>
      <Link to="support">{t.support}</Link>
    </div>
  );
}
export function Support({ t, lang, config, staticDocument = false, documentPrefix }) {
  const privacyPath = lang === "zh" ? "privacy/" : "privacy/en/";
  const privacyUrl = documentPrefix ? documentPrefix + privacyPath : asset(privacyPath);
  return (
    <div className="document">
      <PageHeading
        eyebrow={t.support}
        title={t.supportTitle}
        subtitle={t.supportSub}
      />
      <div className="faq-list">
        {t.supportItems.map(([q, a, id]) => (
          <details key={q} id={`faq-${id}`} open={staticDocument || undefined}>
            <summary>{prose(q)}</summary>
            {a ? <DocumentBody body={a} privacyUrl={privacyUrl} flashHref={hash => (documentPrefix ? documentPrefix + accessorySetup[lang].path : asset(accessorySetup[lang].path)) + "#" + hash} /> : config.testFlightUrl
              ? <p><Link to={config.testFlightUrl} data-beta-link="support">{t.betaJoin}</Link></p>
              : <p>{prose(t.supportBetaPending)}</p>}
          </details>
        ))}
      </div>
      <section className="document-sections">
        <h2>{prose(t.supportContactTitle)}</h2>
        <DocumentBody body={t.supportContactBody} />
        <div className="link-row">
          <ul className="support-links"><li><Link to="start">{t.start}</Link></li><li><Link to="requirements">{t.requirements}</Link></li><li><Link to="firmware">{t.firmware}</Link></li></ul>
        </div>
        <p><Link to="privacy">{t.supportPrivacyLink}</Link></p>
      </section>
    </div>
  );
}
export function Licenses({ t, config }) {
  return (
    <div className="document">
      <PageHeading
        eyebrow={t.licenses}
        title={t.licensesTitle}
        subtitle={t.licensesIntro}
      />
      <p className="lead">{prose(t.licensesBody)}</p>
      <p>{prose(t.publisherLabel)}{config.publisherName}</p>
      <p>
        <Link to="https://github.com/zhaibin2018/sayso/blob/main/LICENSE.md">FSL-1.1-ALv2</Link>
      </p>
      <p>
        <Link to="https://github.com/zhaibin2018/sayso/blob/main/TRADEMARK.md">{t.trademarkNotice}</Link>
      </p>
      <Repository t={t} config={config} />
      <section className="document-sections">
        <h2>{prose(t.licenseFrontend)}</h2>
        <ul>
          <li>React / React DOM — MIT</li>
          <li>Phosphor Icons — MIT</li>
          <li>Inter — SIL Open Font License 1.1</li>
          <li>QRCode — MIT</li>
        </ul>
        <a
          href={asset(t === copy.en ? "THIRD_PARTY_NOTICES.txt" : "THIRD_PARTY_NOTICES.zh.txt")}
          className="text-link"
          {...external}
        >
          <span className="link-label">{prose(t.thirdPartyNotices)}</span><ArrowUpRight aria-hidden />
        </a>
      </section>
    </div>
  );
}
