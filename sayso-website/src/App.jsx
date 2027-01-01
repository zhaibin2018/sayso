import { Fragment, createContext, useContext, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  Pause,
  DeviceMobile,
  UserCircle,
  WifiHigh,
  Cpu,
  Laptop,
  HandTap,
  Info,
} from "@phosphor-icons/react";
import { copy } from "./copy";
import { prose } from "./Prose.jsx";
import { pageHref, pagePrefix } from "./pages.js";
import { documentParts, guidesText, privacyText, supportText, termsText } from "./document-text.js";
import { installation, openAccessoryPage, stepLabel } from "./installation.js";
import { accessoryArt, chargeArt, heroArt, sceneArt } from "./home-art.js";

const external = { target: "_blank", rel: "noopener noreferrer" };
// Which page is being drawn: its language, the way back to the site root, and the public configuration.
const Site = createContext(null);
const useSite = () => {
  const { lang, prefix, config, pictures } = useContext(Site);
  return {
    config,
    picture: (name) => pictures[name],
    href: (page, hash) => pageHref(page, lang, prefix) + (hash ? `#${hash}` : ""),
    asset: (path) => path?.startsWith("https://") ? path : prefix + path,
  };
};
function Link({ to, hash, children, className = "", arrow = true }) {
  const { href } = useSite();
  if (!to) return <span className={className}>{children}</span>;
  const outside = to.startsWith("https://");
  return (
    <a
      href={outside ? to : href(to, hash)}
      className={`text-link ${className}`}
      {...(outside ? external : {})}
    >
      <span className="link-label">{prose(typeof children === "string" ? children.trim() : children)}</span>
      {arrow &&
        (outside ? <ArrowUpRight aria-hidden /> : <ArrowRight aria-hidden />)}
    </a>
  );
}
const storeBadge = (config, lang) => lang === "zh" ? config.appStoreBadgeZh : config.appStoreBadge;
function QrCode({ url, label }) {
  const { size, data } = QRCode.create(url, { errorCorrectionLevel: "M" }).modules;
  const dark = Array.from(data, (on, i) => on ? `M${i % size} ${Math.floor(i / size)}h1v1h-1z` : "").join("");
  return (
    <svg role="img" aria-label={label} viewBox={`-2 -2 ${size + 4} ${size + 4}`} width="96" height="96" shapeRendering="crispEdges">
      <path fill="#fff" d={`M-2-2h${size + 4}v${size + 4}h-${size + 4}z`} />
      <path fill="#000" d={dark} />
    </svg>
  );
}
/** The App Store button, plus a code to scan from a computer. Nothing until the app has a store link. */
function Download({ t, lang, config }) {
  const { asset } = useSite();
  if (!config.appStoreUrl) return null;
  const badge = storeBadge(config, lang);
  return (
    <div className="download-row">
      <a className={badge ? "store-badge" : "button-primary"} href={config.appStoreUrl} {...external} data-goatcounter-click="app-store" data-goatcounter-title="App Store">
        {badge ? <img src={asset(badge)} alt={t.download} /> : prose(t.download)}
      </a>
      <div className="qr-slot">
        <QrCode url={config.appStoreUrl} label={t.qrLabel} />
      </div>
    </div>
  );
}
const drawing = (html) => ({ dangerouslySetInnerHTML: { __html: html } });
/** A silent recording. The drawing in its place stays until there is one, and returns if it cannot be played. */
function Clip({ video, play, loop, t, frame, children }) {
  const { asset } = useSite();
  const ref = useRef(null);
  const [paused, setPaused] = useState(true);
  const [failed, setFailed] = useState(false);
  const start = () => {
    ref.current.muted = true;
    ref.current.play().catch(() => {});
  };
  useEffect(() => {
    // The recording may have failed before React took over the page and could hear about it.
    if (ref.current?.error) return setFailed(true);
    if (video && play && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) start();
  }, []);
  if (!video || failed) return children;
  const film = (
    <>
      <video ref={ref} src={asset(video.mp4)} poster={asset(video.poster)} preload={play ? "auto" : "none"}
        muted playsInline loop={loop} onPlay={() => setPaused(false)} onPause={() => setPaused(true)} onError={() => setFailed(true)} />
      <button type="button" className="clip-button" aria-label={paused ? t.play : t.pause} onClick={() => paused ? start() : ref.current.pause()}>
        {paused ? <Play weight="fill" aria-hidden /> : <Pause weight="fill" aria-hidden />}
      </button>
    </>
  );
  return frame ? <div className={frame}>{film}</div> : film;
}
function Home({ t, lang, config }) {
  const h = t.homePage;
  const [scene, setScene] = useState(h.scenes[0][0]);
  const [chosen, setChosen] = useState(false);
  const page = useRef(null);
  useEffect(() => {
    // Wide screens have room for the first answer. Phones start with the plain list of questions.
    if (window.innerWidth > 600) page.current.querySelector(".faq details").open = true;
    const seen = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) if (isIntersecting) {
        target.classList.add("seen");
        seen.unobserve(target);
      }
    }, { threshold: 0.4 });
    for (const picture of page.current.querySelectorAll(".clip, .charge-list li")) seen.observe(picture);
    // The first picture waits until all of it is on the screen, or as much as a short window can hold (4 px for rounding).
    // One turn of a mouse wheel jumps 100 px and can skip that moment, so on wide screens the top may be that far past the edge.
    const stage = page.current.querySelector(".stage");
    const whole = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.intersectionRect.height >= Math.min(e.boundingClientRect.height, window.innerHeight) - 4)) return;
      stage.classList.add("seen");
      whole.disconnect();
    }, { rootMargin: window.innerWidth > 600 ? "100px 0px 0px" : "0px", threshold: Array.from({ length: 201 }, (_, i) => i / 200) });
    whole.observe(stage);
    return () => { seen.disconnect(); whole.disconnect(); };
  }, []);
  const space = lang === "en" ? " " : "";
  const hero = config.videos.hero;
  const note = hero?.[lang === "zh" ? "noteZh" : "noteEn"];
  return (
    <div ref={page}>
      <section className="hero shell" aria-labelledby="home-title">
        <div>
          <h1 id="home-title"><span>{h.headline[0]}</span> <span>{h.headline[1]}</span></h1>
          <p className="hero-subtitle">{prose(h.subtitle)}</p>
          <p className="hero-key">{h.key.map((line, i) => <Fragment key={line}>{i > 0 && space}<span>{prose(line)}</span></Fragment>)}</p>
          <div className="hero-actions">
            <Download t={t} lang={lang} config={config} />
            <a className="text-link" href="#ready"><span className="link-label">{prose(h.checkReady)}</span><ArrowRight aria-hidden /></a>
          </div>
          <p className="fine">{prose(h.fine)}</p>
        </div>
        <figure className="stage">
          <Clip video={hero} play loop t={t} frame="film">
            <div className="hero-phone">
              <div {...drawing(heroArt)} />
              <p className="hero-quote">{prose(h.heroQuote)}</p>
            </div>
          </Clip>
          {hero && <figcaption>{prose(h.youSay)}{space}{prose(h.heroQuote)}{note && <small>{prose(note)}</small>}</figcaption>}
        </figure>
      </section>
      <section className="band scenes" aria-labelledby="scenes-title">
        <div className="shell">
          <div className="scenes-talk">
            <h2 id="scenes-title">{prose(h.scenesTitle)}</h2>
            <div className="quotes">
              {h.scenes.map(([id, quote, answer]) => (
                <button key={id} type="button" className="quote" aria-pressed={scene === id} onClick={() => { setScene(id); setChosen(true); }}>
                  <q>{prose(quote)}</q><span>{prose(answer)}</span>
                </button>
              ))}
            </div>
          </div>
          <figure className="film clip">
            <Clip key={scene} video={config.videos[scene]} play={chosen} t={t}><div {...drawing(sceneArt[scene])} /></Clip>
          </figure>
        </div>
      </section>
      <section className="charge" aria-labelledby="charge-title">
        <div className="shell">
          <h2 id="charge-title">{prose(h.chargeTitle)}</h2>
          <p className="home-lead">{prose(h.chargeLead)}</p>
          <ul className="charge-list">
            {h.charge.map(([title, text, warning], i) => (
              <li key={title}>
                <div {...drawing(chargeArt[i])} />
                <div>
                  <h3>{prose(title)}</h3>
                  <p>{prose(text)}{warning && <>{space}<strong>{prose(warning)}</strong></>}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="ready shell" id="ready" aria-labelledby="ready-title">
        <div>
          <h2 id="ready-title">{prose(h.readyTitle)}</h2>
          <p className="home-lead">{prose(h.readyLead)}</p>
          <div className="film board" {...drawing(accessoryArt)} />
        </div>
        <ol className="road">
          {h.ready.map(([title, paragraphs, to, label], i) => (
            <li key={title}>
              <StepTitle number={i + 1} lang={lang}>{prose(title)}</StepTitle>
              {paragraphs.map(text => <p key={text}>{prose(text)}</p>)}
              <Link to={to}>{label}</Link>
            </li>
          ))}
        </ol>
      </section>
      <section className="band last">
        <div className="shell">
          <div>
            <h2>{prose(h.costsTitle)}</h2>
            <dl className="plans">
              {h.plans.map(([name, price]) => <div key={name}><dt>{prose(name)}</dt><dd>{prose(price)}</dd></div>)}
            </dl>
            {h.costs.map(text => <p className="fine" key={text}>{prose(text)}</p>)}
          </div>
          <div>
            <h2>{prose(h.questionsTitle)}</h2>
            <div className="faq">
              {h.questions.map(([question, answer, to, label, hash]) => (
                <details key={question}>
                  <summary>{prose(question)}</summary>
                  <p>{prose(answer)}</p>
                  {to && <Link to={to} hash={hash}>{label}</Link>}
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
const requirementIcons = {
  screen: [DeviceMobile, UserCircle, WifiHigh],
  tapping: [DeviceMobile, Cpu, Laptop],
};
const replayIcon = <i aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3" /></svg></i>;
const StepTitle = ({ number, lang, children }) => <h3><span className="step-number">{prose(stepLabel[lang](number))}</span><span>{children}</span></h3>;
const StepList = ({ steps, start }) => <ol className="step-list" start={start}>{steps.map(step => <li key={step}>{prose(step)}</li>)}</ol>;
/** A finished picture with its caption in sight. The caption also speaks for the picture, so the picture itself stays silent. */
function Shots({ picture, words }) {
  const { picture: drawn } = useSite();
  return <figure className="shots"><div className="film" aria-hidden="true" {...drawing(drawn(picture))} /><figcaption>{prose(words)}</figcaption></figure>;
}
/** One step: words on one side, its finished picture on the other. start-art.js plays the picture again when `replay` is given.
    `more` holds further words and pictures of the same step, between its first words and its own picture. */
function Step({ number, lang, title, picture, words, replay, more, className = "", children, ...item }) {
  const { picture: drawn } = useSite();
  return (
    <li className={`step ${className}`.trim()} {...item}>
      <div className="step-words">
        <StepTitle number={number} lang={lang}>{prose(title)}</StepTitle>
        {children}
      </div>
      {more}
      {replay
        ? <button type="button" className="film" data-film={picture} data-alt={words + replay} aria-label={words} disabled><span {...drawing(drawn(picture))} />{replayIcon}</button>
        : <div className="film" role="img" aria-label={words} {...drawing(drawn(picture))} />}
    </li>
  );
}
function Start({ t, lang, config }) {
  const s = installation[lang];
  const { install, connection, sharing, setup, pairing, assistiveTouch, first, permissions } = s;
  const replay = (lang === "en" ? " " : "") + s.replay;
  const help = (texts, faq) => (
    <details>
      <summary>{prose(s.help)}</summary>
      {texts.map(text => <p key={text}>{prose(text)}</p>)}
      <p><Link to="support" hash={`faq-${faq}`}>{s.more}</Link></p>
    </details>
  );
  return (
    <div className="page start-flow">
      <h1>{prose(s.title)}</h1>
      <p className="page-lead">{prose(s.lead)}</p>
      <p className="page-strong">{prose(s.account)}</p>
      <p>{prose(s.cloudflare)}</p>
      <div className="route-map">
        {s.map.map(([steps, title, text], i) => (
          <div key={steps}>
            <p className="map-steps">{prose(steps)}</p>
            <h2>{prose(title)}</h2>
            <p>{prose(text)}</p>
            {i === 1 && <Link to="buy">{s.buy}</Link>}
          </div>
        ))}
      </div>
      <h2 className="part">{prose(s.phone)}</h2>
      <ol className="steps">
        <Step number={1} lang={lang} title={install.title} picture="app" words={install.picture}>
          <p className="how">{prose(install.how)}</p>
          <Download t={t} lang={lang} config={config} />
          <p className="step-result">{prose(install.expected)}</p>
        </Step>
        <Step number={2} lang={lang} className="has-taps" title={connection.title} picture="taps" words={connection.picture} more={<>
          <Shots picture="claim" words={connection.claimPicture} />
          <div className="step-words">
            <StepList steps={connection.claudeSteps.slice(3)} start={4} />
          </div>
          <Shots picture="allow" words={connection.allowPicture} />
          <div className="step-words">
            <h4>{prose(connection.chatgpt)}</h4>
            <StepList steps={connection.steps} />
            <p className="fine">{prose(connection.chatgptCost)}</p>
            <p className="step-result">{prose(connection.expected)}</p>
            {help([connection.claudeRecovery, connection.recovery], "connect")}
          </div>
        </>}>
          <h4>{prose(connection.claude)}</h4>
          <StepList steps={connection.claudeSteps.slice(0, 3)} />
        </Step>
        <Step number={3} lang={lang} title={sharing.title} picture="share" words={sharing.picture} replay={replay}>
          <StepList steps={sharing.steps} />
          <p className="step-result">{prose(sharing.expected)}</p>
          <p>{prose(sharing.end)}</p>
          {help([sharing.recovery], "see-screen")}
        </Step>
      </ol>
      <section aria-labelledby="control-title">
        <h2 className="part" id="control-title">{prose(s.optional)}</h2>
        <p className="page-lead">{prose(s.notYet)}</p>
        <p className="page-strong">{prose(s.needs)}</p>
        <Link to="buy">{s.buy}</Link>
        <ol className="steps" start={4}>
          <Step number={4} lang={lang} title={setup.title} picture="setup" words={setup.picture} replay={replay}>
            <p className="step-main">{prose(setup.use)}</p>
            <p className="step-result">{prose(setup.expected)}</p>
            <Link to="flash" className="button-primary" arrow={false}>{openAccessoryPage[lang]}</Link>
            <Link to="flash" hash="trouble-installing">{s.help}</Link>
          </Step>
          <Step number={5} lang={lang} title={pairing.title} picture="pair" words={pairing.picture} replay={replay}>
            <StepList steps={pairing.steps} />
            <p className="step-result">{prose(pairing.expected)}</p>
            <Link to="support" hash="faq-accessory">{s.help}</Link>
          </Step>
          <Step number={6} lang={lang} id="assistive-touch" tabIndex={-1} title={assistiveTouch.title} picture="assist" words={assistiveTouch.picture} replay={replay}>
            <StepList steps={assistiveTouch.steps} />
            <p className="fine">{prose(assistiveTouch.search)}</p>
          </Step>
        </ol>
      </section>
      <div className="then">
        <section aria-labelledby="first-title">
          <h2 id="first-title">{prose(first.title)}</h2>
          <StepList steps={first.steps} />
          <p className="step-result">{prose(first.expected)}</p>
          <p>{prose(first.everyday)}</p>
          <p className="guard">{prose(first.guard)}</p>
        </section>
        <section className="costs" aria-labelledby="costs-title">
          <h2 id="costs-title">{prose(s.costsTitle)}</h2>
          <p>{prose(s.costs)}</p>
        </section>
      </div>
      <section className="start-details" aria-labelledby="details-title">
        <h2 id="details-title">{prose(s.moreTitle)}</h2>
        <details>
          <summary>{prose(permissions.title)}</summary>
          <p>{prose(permissions.body)}</p>
          <p>{prose(permissions.injection)}</p>
        </details>
        {["requirements", "guides", "support"].map(page => <Link key={page} to={page} className="row" arrow={false}>{t[page]}</Link>)}
      </section>
    </div>
  );
}
function RequirementList({ rows, group, lang }) {
  return rows.map((row, i) => {
    const Icon = requirementIcons[group][i];
    return <Requirement key={row[0]} row={row} Icon={Icon}>
      {Icon === Laptop && <Link to="flash">{openAccessoryPage[lang]}</Link>}
    </Requirement>;
  });
}
function Requirement({ row, Icon, children }) {
  return (
    <div className="requirement">
      <Icon aria-hidden />
      <div>
        <h4>{prose(row[0])}</h4>
        {row.slice(1).map(text => <p key={text}>{prose(text)}</p>)}
        {children}
      </div>
    </div>
  );
}
function PageHeading({ title, subtitle }) {
  return (
    <div className="page-heading">
      <h1>{prose(title)}</h1>
      {subtitle && <p>{prose(subtitle)}</p>}
    </div>
  );
}
function Requirements({ t, lang }) {
  return (
    <div className="document">
      <PageHeading title={t.requirements} subtitle={t.account} />
      <section className="document-sections requirements-detail">
        <h2>{prose(t.screenGroup)}</h2>
        <RequirementList rows={t.requirementGroups.screen} group="screen" />
        <h2>{prose(t.controlGroup)}</h2>
        <RequirementList rows={t.requirementGroups.tapping} group="tapping" lang={lang} />
      </section>
      <div className="link-row">
        <Link className="button-primary" to="buy">{t.buy}</Link>
        <Link to="start">{t.start}</Link>
      </div>
    </div>
  );
}
/** One paragraph or list item: **bold**, the support address, [label](page#place) and [label](https://...). */
function DocumentText({ text }) {
  const { href } = useSite();
  return text.split(/(\*\*.*?\*\*|saysoapp\.help@gmail\.com|\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i}><DocumentText text={part.slice(2, -2)} /></strong>;
    if (part === "saysoapp.help@gmail.com") {
      return <a className="contact-email" key={i} href={`mailto:${part}`}>{part}</a>;
    }
    const [, label, target] = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/) ?? [];
    if (!target) return <Fragment key={i}>{prose(part)}</Fragment>;
    const outside = target.startsWith("https://");
    return <a className="document-link" key={i} href={outside ? target : href(...target.split("#"))} {...(outside ? external : {})}>{prose(label)}</a>;
  });
}
const spoken = /^[“"]/;
function DocumentBlocks({ blocks, steps }) {
  return blocks.map((block, i) => {
    if (block.type === "p") return <p key={i} className={block.leads ? "say-lead" : undefined}><DocumentText text={block.text} /></p>;
    const Tag = block.type;
    return (
      <Tag key={i} className={steps && Tag === "ol" ? "step-list" : spoken.test(block.items[0]) ? "say" : undefined}>
        {block.items.map(item => <li key={item}><DocumentText text={item} /></li>)}
      </Tag>
    );
  });
}
function DocumentSections({ sections }) {
  // A section with its own id sits outside the numbering, so section-N anchors keep their numbers.
  let number = 0;
  return (
    <div className="document-sections">
      {sections.map(({ title, id, blocks }) => (
        <section key={title} id={id ?? (/^\d/.test(title) ? `section-${++number}` : undefined)}>
          <h2>{prose(title)}</h2>
          <DocumentBlocks blocks={blocks} steps />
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
function Guides({ t, lang }) {
  return (
    <div className="document">
      <PageHeading title={t.guides} />
      <DocumentSections sections={documentParts(guidesText[lang]).sections} />
      <p className="guides-end"><DocumentText text={t.guidesEnd} /></p>
      <Link to="support">{t.support}</Link>
    </div>
  );
}
function Buy({ t }) {
  const { picture } = useSite();
  const b = t.buyPage;
  return (
    <div className="page">
      <h1>{prose(b.title)}</h1>
      <p className="page-lead">{prose(b.lead)}</p>
      <h2 className="checks-title">{prose(b.checksTitle)}</h2>
      <StepList steps={b.checks} />
      <div className="buy">
        <div className="model">
          <div className="film" {...drawing(picture("accessory"))} />
          <h2>{prose(b.model)}</h2>
          {b.about.map(text => <p key={text}>{prose(text)}</p>)}
        </div>
        <div className="shops">
          <h2>{prose(b.where)}</h2>
          {b.shops.map(([region, shops]) => (
            <Fragment key={region}>
              <h3>{prose(region)}</h3>
              {shops.map(([name, description, url]) => (
                <a className="shop" key={url} href={url} {...external}>
                  <span><strong>{prose(name)}</strong><small>{prose(description)}</small></span>
                  <ArrowUpRight aria-hidden />
                </a>
              ))}
            </Fragment>
          ))}
          <p className="fine">{prose(b.price)}</p>
        </div>
      </div>
      <section className="next-step" aria-labelledby="next-title">
        <div>
          <h2 id="next-title">{prose(b.next)}</h2>
          <p>{prose(b.nextBody)}</p>
        </div>
        <div>
          <Link className="button-primary" to="start" arrow={false}>{t.start}</Link>
          <Link to="flash">{b.arrived}</Link>
        </div>
      </section>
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
function Privacy({ t, lang, config }) {
  const { intro, sections } = documentParts(privacyText[lang], config.statisticsUrl ? ["visits"] : []);
  return (
    <div className="document">
      <PageHeading title={t.privacyTitle} subtitle={t.privacySub} />
      {!config.privacyApproved && (
        <p className="notice">
          <Info aria-hidden />
          <span>{prose(t.draft)}</span>
        </p>
      )}
      <PublisherInfo t={t} config={config} />
      <p className="lead"><DocumentText text={intro[0].text} /></p>
      <DocumentSections sections={sections} />
      <section className="document-sections">
        <h2>{prose(t.privacyResources)}</h2>
        <ul>
          <li><Link arrow={false} to="https://openai.com/policies/privacy-policy/">{t.openaiPrivacy}</Link></li>
          <li><Link arrow={false} to="https://www.anthropic.com/legal/privacy">{t.anthropicPrivacy}</Link></li>
          <li><Link arrow={false} to="https://www.cloudflare.com/privacypolicy/">{t.cloudflarePrivacy}</Link></li>
          <li><Link arrow={false} to="https://policies.google.com/privacy">{t.googlePrivacy}</Link></li>
          <li><Link arrow={false} to="https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt">{t.openaiDataControls}</Link></li>
          <li><Link arrow={false} to="https://support.claude.com/en/articles/8230524-delete-or-rename-a-conversation">{t.claudeDeletion}</Link></li>
          <li><Link arrow={false} to="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection">{t.githubPagesData}</Link></li>
          {config.statisticsUrl && <li><Link arrow={false} to="https://www.goatcounter.com/help/privacy">{t.goatCounterPrivacy}</Link></li>}
        </ul>
      </section>
      <Link to="support">{t.support}</Link>
    </div>
  );
}
function Terms({ t, lang, config }) {
  const { intro, sections } = documentParts(termsText[lang]);
  return (
    <div className="document">
      <PageHeading title={t.termsTitle} subtitle={t.termsDate} />
      <PublisherInfo t={t} config={config} />
      <p className="lead"><DocumentText text={intro[0].text} /></p>
      <DocumentSections sections={sections} />
      <section className="document-sections">
        <h2>{prose(t.termsResources)}</h2>
        <ul>
          <li><Link arrow={false} to="privacy">{t.privacyTitle}</Link></li>
          <li><Link arrow={false} to="https://openai.com/policies/terms-of-use/">{t.openaiTerms}</Link></li>
          <li><Link arrow={false} to="https://www.anthropic.com/legal/consumer-terms">{t.anthropicTerms}</Link></li>
          <li><Link arrow={false} to="https://www.cloudflare.com/terms/">{t.cloudflareTerms}</Link></li>
        </ul>
      </section>
      <Link to="support">{t.support}</Link>
    </div>
  );
}
function Support({ t, lang }) {
  const sections = documentParts(supportText[lang]).sections;
  const contact = sections.pop();
  return (
    <div className="document">
      <PageHeading title={t.support} />
      <div className="faq-list">
        {sections.map(({ title, id, blocks }) => (
          <details key={id} id={id}>
            <summary>{prose(title)}</summary>
            <DocumentBlocks blocks={blocks} />
          </details>
        ))}
      </div>
      <section className="document-sections" id={contact.id}>
        <h2>{prose(contact.title)}</h2>
        <DocumentBlocks blocks={contact.blocks} />
      </section>
    </div>
  );
}
function Licenses({ t, lang, config }) {
  const { asset } = useSite();
  return (
    <div className="document">
      <PageHeading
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
          href={asset(lang === "en" ? "THIRD_PARTY_NOTICES.txt" : "THIRD_PARTY_NOTICES.zh.txt")}
          className="text-link"
          {...external}
        >
          <span className="link-label">{prose(t.thirdPartyNotices)}</span><ArrowUpRight aria-hidden />
        </a>
      </section>
    </div>
  );
}

const views = {
  home: Home, start: Start, requirements: Requirements, buy: Buy, guides: Guides,
  support: Support, privacy: Privacy, terms: Terms, licenses: Licenses,
};
/** `pictures` holds the finished drawings of the pages that never run React, as SVG text by name. */
export function Page({ page, lang, config, pictures }) {
  const View = views[page];
  return (
    <Site.Provider value={{ lang, config, pictures, prefix: pagePrefix(page, lang) }}>
      <View t={copy[lang]} lang={lang} config={config} />
    </Site.Provider>
  );
}
