// Drawings of the start page. The accessory, the cable and the player are the accessory page's own;
// only the phone's screens are new. They are blocks and lines, never a copy of a real interface.
import { GREEN, LENS, LENS_EDGE, MASTER, accessory, cable, clamp, createPageFigures, magnifier, mix, nameLens, round, scenes, set } from "./flash/flash-art.js";

const AMBER = "#ff9f0a";
export const icon = new URL("./assets/sayso-88.png", import.meta.url).href;

/* ---- Parts ---- */

const gradient = (id) => `<linearGradient id="${id}-screen" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--g1)"/><stop offset=".5" stop-color="var(--g2)"/><stop offset="1" stop-color="var(--g3)"/></linearGradient>`;
// The phone is 95 × 208, as everywhere else on this site. "pour" lights up its screen from the island down.
const phone = (id, screen) => `<g transform="translate(123 24) scale(1.2)">
  <defs>${gradient(id)}<clipPath id="${id}-glass"><rect x="6" y="6" width="83" height="196" rx="14"/></clipPath>
  <radialGradient id="${id}-edge"><stop offset=".7" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <mask id="${id}-light" maskUnits="userSpaceOnUse" x="0" y="0" width="95" height="208"><circle data-n="pour" cx="47.5" cy="18" r="0" fill="url(#${id}-edge)"/></mask></defs>
  <rect x="1" y="1" width="93" height="206" rx="19" fill="var(--surface)"/><rect x="6" y="6" width="83" height="196" rx="14" fill="var(--gray)"/>
  <g mask="url(#${id}-light)"><rect x="6" y="6" width="83" height="196" rx="14" fill="var(--surface)"/><rect x="6" y="6" width="83" height="196" rx="14" fill="url(#${id}-screen)" opacity=".4"/></g>
  <g clip-path="url(#${id}-glass)">${screen}</g>
  <rect x="1" y="1" width="93" height="206" rx="19" fill="none" stroke="var(--ink)" stroke-width="2"/>
  <rect data-n="island" x="32" y="12" width="31" height="12" rx="6" fill="var(--island)"/>
  <g data-n="recording" opacity="0" fill="none" stroke="#ff453a"><circle r="3.7" stroke-width="1.1"/><circle r="2" fill="#ff453a" stroke="none"/></g></g>`;
const bar = (x, y, width, height = 4, opacity = 0.2, color = "var(--ink)") =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${color}" opacity="${opacity}"/>`;
const page = (fill = "var(--bg)") => `<rect x="6" y="6" width="83" height="196" fill="${fill}"/>`;
const saysoIcon = (id, x, y, size) => `<clipPath id="${id}-icon${size}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size / 4}"/></clipPath><image href="${icon}" x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#${id}-icon${size})"/>`;
const sayso = (id) => `${page()}${saysoIcon(id, 34.5, 48, 26)}${bar(23, 86, 49)}${bar(29, 95, 37)}
  <rect x="15" y="160" width="65" height="19" rx="9.5" fill="url(#${id}-screen)"/>${bar(34, 168, 27, 3, 1, "var(--button-ink)")}`;
const check = (around) => `<circle r="16" fill="${around}"/><circle r="13" fill="var(--ok)"/><path d="M-5.5 .4l3.9 3.9 7.3-8.2" fill="none" stroke="var(--on-ok)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
const badge = (name, size) => `<g data-n="${name}" opacity="0"><g transform="scale(${size})">${check("var(--soft)")}</g></g>`;
// ChatGPT after the message is sent, listening: the message, a voice wave and the voice button.
const conversation = `<rect x="6" y="6" width="83" height="196" fill="var(--bg)" opacity=".78"/>
  <g transform="translate(36 48)"><rect x="-7" y="-7" width="54" height="31" rx="9" fill="var(--accent)"/>${[34, 40, 26].map((width, i) => bar(0, i * 7, width, 3.2, 1, "var(--surface)")).join("")}</g>
  <g stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round">${[6, 14, 24, 12, 30, 18, 8, 14, 6].map((height, i) => `<path d="M${round(26.7 + i * 5.2)} ${118 - height / 2}v${height}"/>`).join("")}</g>
  <rect x="12" y="160" width="71" height="24" rx="12" fill="var(--surface)" stroke="var(--line)"/>${bar(20, 170.5, 30, 3.2, 0.14)}<circle cx="71" cy="172" r="8" fill="var(--ink)"/><path d="M67.5 170.5v3m3.500 -5v7m3.500 -5v3" stroke="var(--surface)" stroke-width="1.5" stroke-linecap="round"/>`;
// A person's finger is a gray ring. The purple dot is kept for ChatGPT.
const touch = (name) => `<g data-n="${name}" opacity="0"><circle r="10" fill="var(--ink)" opacity=".2"/><circle r="10" fill="none" stroke="var(--ink)" stroke-width="1.3"/></g>`;

const tap = (node, value, x, y) => set(node, { opacity: clamp(value), transform: `translate(${x} ${y}) scale(${round(1.5 - 0.5 * value)})` });
const pop = (node, value, x, y) => set(node, { opacity: clamp(value), transform: `translate(${x} ${y}) scale(${round(0.6 + 0.4 * value)})` });
const press = (at, name) => [[at, name, 1, 0.3], [at + 0.4, name, 0, 0.25]];

/* ---- Scenes: from = first picture; play = [second, number, target, duration, bounce, linear] ---- */

const homeScreen = page() + [0, 1, 2, 3].flatMap((row) => [0, 1, 2].filter((column) => row < 3 || !column).map((column) =>
  `<rect x="${15 + column * 24}" y="${52 + row * 28}" width="17" height="17" rx="5" fill="var(--ink)" opacity=".12"/>`)).join("");

// Step 5: the phone is 100 wide at 20,22; the accessory sits at 254,260 and is a third as wide as the phone.
const board = { boardX: 254, boardY: 260, side: 32 };
const frontKey = "M-24 -31H25a10 10 0 0 1 10 10V21a10 10 0 0 1-10 10H-24";
// Only the front key and its light are used here, so they are laid over the shared accessory.
const frontLight = (id) => `<linearGradient id="${id}-fade"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff"/></linearGradient>
  <mask id="${id}-key" maskUnits="userSpaceOnUse" x="-24" y="-32" width="60" height="64"><rect x="-24" y="-32" width="60" height="64" fill="url(#${id}-fade)"/></mask>
  <path data-n="keyFill" mask="url(#${id}-key)" d="${frontKey}"/><path data-n="keyLine" d="${frontKey}" fill="none" stroke-width="2.2" stroke-linecap="round"/>
  <circle data-n="halo" r="44" fill="url(#${id}-lamp)" opacity="0"/><path data-n="lamp" d="M0 -7v14" stroke-linecap="round"/>`;

// Four small screens in a two by two grid, for the still pictures of step 2.
const strip = (x, y, width, opacity = 0.22, height = 4) => bar(x, y, width, height, opacity);
const sheet = `<rect width="158" height="130" fill="var(--ink)" opacity=".16"/><rect x="8" y="26" width="142" height="130" rx="18" fill="var(--surface)"/>`;
const panels = (id, screens) => `<defs>${gradient(id)}<clipPath id="${id}-panel"><rect width="158" height="130" rx="18"/></clipPath></defs>${screens
  .map((panel, i) => `<g transform="translate(${16 + i % 2 * 170} ${14 + (i >> 1) * 142})"><g clip-path="url(#${id}-panel)"><rect width="158" height="130" fill="var(--bg)"/>${panel}</g><text data-n="count${i + 1}" x="12" y="18" font-size="11" font-weight="600" fill="var(--muted)"></text></g>`).join("")}`;
const count = (node, lang) => { for (let i = 1; i < 5; i++) node[`count${i}`].textContent = lang === "zh" ? `第 ${i} 下` : `Tap ${i}`; };

// Cloudflare and Claude show English names in every language. What to tap is blue: filled if it is a button, ringed if not.
const BLUE = "#1a6fe0";
const label = (text, x, y, size = 10, look = 'fill="var(--muted)"') => `<text x="${x}" y="${y}" font-size="${size}" ${look}>${text}</text>`;
const bold = 'text-anchor="middle" font-weight="650" fill="var(--ink)"';
const blueButton = (text, x, y, width, height = 27) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${BLUE}"/>${label(text, x + width / 2, y + height / 2 + 4, 11.5, 'text-anchor="middle" font-weight="600" fill="#fff"')}`;
const ring = (x, y, width, height) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${BLUE}" fill-opacity=".14" stroke="${BLUE}" stroke-width="2"/>`;
const outline = (x, y, width, height, radius) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="none" stroke="var(--line)"/>`;
// One row of Claude's permissions page: the name on the left, what to tap on the right. The button can also say “Ask”.
const permission = (name, n) => `${strip(8, 34, 52, 0.4, 5)}<path d="M8 48h142M8 101h142" stroke="var(--line)" opacity=".7"/>${label(name, 8, 65, 9)}${label("tools", 8, 77, 9)}${ring(67, 56, 86, 24)}${label("Needs approval ›", 110, 71.5, 9.5, bold)}<text data-n="ask${n}" x="110" y="93" font-size="9" text-anchor="middle" fill="var(--muted)"></text>`;

Object.assign(scenes, {
  // Step 1 is a still picture: installing an app needs no lesson.
  app: {
    from: {}, play: [],
    svg: (id) => phone(id, homeScreen + saysoIcon(id, 36.5, 133.5, 22)),
    draw() {},
  },

  // Step 2 with Claude, on Cloudflare: sign up, claim, enter the code, done.
  claim: {
    from: {}, play: [],
    svg: (id) => panels(id, [
      `${sheet}${ring(80, 33, 62, 24)}${label("Sign up", 111, 49, 11.5, bold)}${outline(16, 65, 126, 15, 5)}${outline(16, 85, 126, 15, 5)}<rect x="16" y="106" width="126" height="18" rx="6" fill="var(--ink)" opacity=".08"/>${label("Sign in", 79, 118.5, 10, 'text-anchor="middle" fill="var(--muted)"')}`,
      `${sheet}<rect x="16" y="33" width="126" height="13" rx="6.5" fill="var(--ink)" opacity=".1"/><g fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-linecap="round"><circle cx="26" cy="39.500" r="3.800"/><path d="M26 37.500v2l1.400 .900"/></g>${strip(35, 38, 62, 0.3, 3)}
        ${outline(16, 51, 126, 52, 9)}${strip(24, 58, 60, 0.5, 5)}${strip(24, 67, 104, 0.22, 3)}${blueButton("Claim", 24, 75, 56, 23)}${outline(16, 108, 126, 40, 9)}${label("sayso", 24, 122, 10)}`,
      `${sheet}${strip(44, 40, 70, 0.5, 5)}${outline(18, 54, 122, 26, 8)}<path d="M28 61v12" stroke="var(--muted)" stroke-width="1.5" stroke-linecap="round"/>${blueButton("Verify and claim", 18, 90, 122)}`,
      `${sheet}${label("Setting up your account", 79, 53, 11, 'text-anchor="middle" font-weight="600" fill="var(--muted)"')}${ring(17, 64, 124, 24)}${label("Your site is claimed.", 79, 79.7, 10.5, bold)}${strip(24, 98, 110)}${strip(39, 107, 80)}`,
    ]),
    // The fourth screen is the result: there is nothing to tap.
    draw(v, node, id, lang) { count(node, lang); node.count4.textContent = lang === "zh" ? "看到这句" : "You’ll see this"; },
  },

  // Step 2 with Claude, on its permissions page: the same choice for both groups of tools.
  allow: {
    from: {}, play: [],
    svg: (id) => panels(id, [
      `${permission("Read-only", 1)}${strip(8, 110, 46)}${strip(102, 110, 48)}${strip(8, 120, 60)}`,
      `${sheet}${["Blocked", "Always ask", "Needs approval"].map((name, i) => label(name, 24, 44 + i * 18, 10.5)).join("")}${ring(15, 90, 128, 26)}${label("Always allow", 24, 107, 11.5, 'font-weight="650" fill="var(--ink)"')}`,
      `${sheet}<path d="M18 40l6 -3.500v7z" fill="var(--muted)"/>${label("SaySo", 27, 43, 9)}${ring(17, 53, 30, 30)}<path d="M34.500 62l-6 6 6 6" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>${strip(62, 65.500, 50, 0.4, 5)}${strip(20, 98, 116)}${strip(20, 109, 92)}`,
      `${permission("Write/delete", 4)}${label("→ Always allow", 110, 116, 9.5, 'text-anchor="middle" fill="var(--muted)"')}`,
    ]),
    draw(v, node, id, lang) { count(node, lang); node.ask1.textContent = node.ask4.textContent = lang === "zh" ? "或“Ask ›”" : "or “Ask ›”"; },
  },

  // Step 2 with ChatGPT is a still picture too: the four buttons to tap, one after another.
  taps: {
    from: {}, play: [],
    svg: (id) => {
      const button = (n, x, y, width, look, color) => `<rect x="${x}" y="${y}" width="${width}" height="27" rx="13.5" ${look}/><text data-n="button${n}" x="${x + width / 2}" y="${y + 17.6}" text-anchor="middle" font-weight="600" font-size="11.5" fill="${color}"></text>`;
      const lit = `fill="url(#${id}-screen)"`, quiet = `fill="var(--ink)" opacity=".12"`;
      const pair = (joined) => `<g transform="translate(79 53)" fill="none" stroke="var(--ink)" stroke-width="2"><rect x="-41" y="-23" width="25" height="46" rx="6" fill="var(--surface)"/><path d="M-32 -17h7" stroke-linecap="round" stroke-width="2.4"/>
        ${joined ? '<path d="M-16 0h22"/>' : '<path d="M-10 0h12" stroke-dasharray=".1 5.5" stroke-linecap="round" opacity=".6"/>'}
        <rect x="6" y="-15" width="30" height="30" rx="8.5" fill="var(--surface)"/><rect x="10" y="-11" width="22" height="22" rx="5" ${lit} stroke="none" opacity=".32"/><path d="M15 -3h12m-12 6h7" stroke-width="2.2" stroke-linecap="round" opacity=".6"/>
        ${joined ? `<g transform="translate(35 14) scale(.5)" stroke="none">${check("var(--bg)")}</g>` : ""}</g>`;
      return panels(id, [
        `${sheet}${strip(44, 38, 70, 0.75, 5)}${strip(30, 50, 98)}${strip(42, 58, 74)}${button(1, 20, 70, 118, 'fill="#000"', "#fff")}<rect x="20" y="103" width="118" height="24" rx="12" fill="none" stroke="var(--line)"/>${strip(58, 113, 42)}`,
        pair(false) + button(2, 14, 90, 130, lit, "var(--button-ink)"),
        pair(true) + button(3, 8, 90, 142, lit, "var(--button-ink)"),
        `${sheet}${[56, 112, 106, 113, 104, 110, 98].map((width, i) => strip(22, 38 + i * 7, width, 0.2, 3.4)).join("")}${button("Cancel", 18, 93, 59, quiet, "var(--ink)")}${button(4, 81, 93, 59, quiet, "var(--ink)")}`,
      ]);
    },
    draw(v, node, id, lang) {
      const zh = lang === "zh";
      const labels = zh ? ["打开链接", "连接这台 iPhone", "回到 SaySo 完成连接", "打开链接"] : ["Open link", "Connect this iPhone", "Return to SaySo to connect", "Open link"];
      if (!zh) set(node.button3, { "font-size": 10 });
      count(node, lang);
      labels.forEach((label, i) => { node[`button${i + 1}`].textContent = label; });
      node.buttonCancel.textContent = zh ? "取消" : "Cancel";
    },
  },

  // Sharing starts: the red mark appears, the screen lights up, and ChatGPT listens.
  share: {
    from: { touch: 0, app: 1, island: 0, recording: 0, light: 0, talk: 0 },
    play: [...press(0.6, "touch"), [1.1, "app", 0, 0.35], [1.4, "island", 1, 0.35], [1.5, "recording", 1, 0.35], [1.55, "light", 1, 0.7], [2.2, "talk", 1, 0.45]],
    svg: (id) => phone(id, `<g data-n="app">${sayso(id)}</g><g data-n="talk" opacity="0">${conversation}</g>${touch("touch")}`),
    draw(v, node) {
      const width = 31 + 14 * v.island;
      tap(node.touch, v.touch, 47.5, 170);
      set(node.app, { opacity: clamp(v.app) });
      set(node.talk, { opacity: clamp(v.talk) });
      set(node.pour, { r: Math.max(0, v.light) * 320 });
      set(node.island, { x: 47.5 - width / 2, width });
      set(node.recording, { opacity: clamp(v.recording), transform: `translate(${round(54 - width / 2)} 18) scale(${round(0.5 + 0.5 * v.recording)})` });
    },
  },

  // Step 4 in one picture: the computer installs SaySo on the accessory. No percentage, because none is real here.
  setup: {
    ...scenes.install,
    box: undefined,
    from: { gap: 1, fill: 0, done: 0 },
    play: [[0.5, "gap", 0, 0.5], [1.3, "fill", 100, 1.8, 0, true], [3.3, "done", 1, 0.35]],
    draw: (v, node, id, lang) => scenes.install.draw(v, node, id, lang, { label: "", limit: 100 }),
  },

  // Plug in, wait for the flashing light, press the front key once: green, paired.
  pair: {
    from: { gap: 1, flash: 0, aim: 0, near: 0, press: 0, green: 0, done: 0 },
    play: [[0.5, "gap", 0, 0.35], [1.2, "flash", 2.2, 2.2, 0, true], [1.3, "aim", 1, 0.3], [1.9, "near", 1, 0.5], [3.35, "press", 1, 0.18],
      [3.4, "green", 1, 0.06], [3.75, "press", 0, 0.25], [4.5, "green", 0, 0.2], [4.6, "done", 1, 0.4, 0.2]],
    svg: (id) => `<g data-n="light"><radialGradient id="${id}-lamp"><stop stop-color="currentColor"/><stop offset=".35" stop-color="currentColor" stop-opacity=".55"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></g>
      ${cable(id, `y="239.9"`)}
      <g transform="translate(20 22) scale(1.0526)"><rect x="1" y="1" width="93" height="206" rx="19" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/><rect x="6" y="6" width="83" height="196" rx="14" fill="var(--gray)"/><rect x="32" y="12" width="31" height="12" rx="6" fill="var(--island)"/></g>
      ${magnifier(id, board).replace('<g data-n="finger"', () => frontLight(id) + '<g data-n="finger"')}${accessory(board.boardX, board.boardY, board.side, 1.5)}
      <g transform="translate(${board.boardX} ${board.boardY}) scale(${round(board.side / MASTER)})"><circle data-n="small-halo" r="62" fill="url(#${id}-lamp)" opacity="0"/><path data-n="small-lamp" d="M0 -7v14" stroke-width="4.6" stroke-linecap="round"/></g>
      ${badge("done", 1)}`,
    draw(v, node, id, lang) {
      const y = 240.947 + v.gap * 16;
      const bottom = y + 12.884;
      set(node.plug, { transform: `translate(70 ${round(y)}) scale(.716)` });
      set(node.cable, { d: `M70 ${round(bottom)}C70 ${round(bottom + 17 - 3 * v.gap)} 138.36 ${round(260 + 3 * v.gap)} 232.759 260` });
      nameLens(node, lang);
      // Half a second on, half a second off, like the real one, until the key is pressed.
      const amber = v.flash > 0 && v.flash < 2.2 && v.flash % 1 < 0.5 ? 1 : 0;
      const green = clamp(v.green), on = Math.max(amber, green), color = green > 0.05 ? GREEN : AMBER;
      set(node.light, { style: `color:${color}` });
      set(node.halo, { opacity: on * 0.85 });
      set(node["small-halo"], { opacity: on });
      for (const name of ["lamp", "small-lamp"]) set(node[name], { stroke: on > 0.5 ? color : "var(--ink)" });
      set(node.lamp, { "stroke-width": on > 0.5 ? 5 : 3 });
      const down = clamp(v.press);
      set(node.keyFill, { style: `fill:${mix("var(--surface)", "var(--accent)", clamp(v.aim) * 0.16 + down * 0.26)}` });
      set(node.keyLine, { style: `stroke:${mix("var(--ink)", "var(--accent)", v.aim)}` });
      // The finger comes from the lower right and stops on the key's corner, clear of the light.
      const away = (1 - v.near) * 56 + (1 - down) * 10;
      set(node.finger, { opacity: clamp(v.near * 1.4), transform: `translate(${round(18 + away * 0.72)} ${round(14 + away * 0.72)}) rotate(-45)` });
      pop(node.done, v.done, round(LENS.x - LENS_EDGE), round(LENS.y - LENS_EDGE));
    },
  },

  // Both switches of the same settings page, and the round button that the first one brings.
  assist: {
    from: { touch: 0, first: 0, dot: 0, touch2: 0, second: 0 },
    play: [...press(0.6, "touch"), [1.05, "first", 1, 0.3], [1.4, "dot", 1, 0.45, 0.2], ...press(2.2, "touch2"), [2.65, "second", 1, 0.3]],
    svg: (id) => phone(id, `${page()}${bar(28, 34, 39, 4, 0.3)}
      ${[[48, "first"], [115, "second"]].map(([y, name]) => `<rect x="11" y="${y}" width="73" height="25" rx="7" fill="var(--surface)"/><text data-n="${name}Name" y="${y + 12.5}" font-weight="600" fill="var(--ink)"></text><text data-n="${name}Rest" y="${y + 19}" font-weight="600" fill="var(--ink)"></text><rect data-n="${name}" x="61" y="${y + 6.5}" width="19" height="12" rx="6"/><circle data-n="${name}Knob" cy="${y + 12.5}" r="4.7" fill="#fff"/>`).join("")}
      ${[[79, 34], [97, 26], [146, 40]].map(([y, width]) => `<rect x="11" y="${y}" width="73" height="14" rx="6" fill="var(--surface)"/>${bar(17, y + 5, width, 4, 0.16)}`).join("")}
      <g data-n="dot" opacity="0"><rect x="-9" y="-9" width="18" height="18" rx="5.6" fill="var(--faint)"/><circle r="6.300" fill="#fff" opacity=".35"/><circle r="4.300" fill="#fff"/></g>${touch("touch")}${touch("touch2")}`),
    draw(v, node, id, lang) {
      const words = lang === "zh" ? { first: ["辅助触控"], second: ["执行触控手势"] } : { first: ["AssistiveTouch"], second: ["Perform Touch", "Gestures"] };
      const size = lang === "zh" ? 7.2 : 5.7;
      for (const [name, y] of [["first", 60.5], ["second", 127.5]]) {
        const [line, rest = ""] = words[name];
        node[name + "Name"].textContent = line;
        node[name + "Rest"].textContent = rest;
        set(node[name + "Name"], { x: 15, "font-size": size, y: y + (rest ? -1.4 : size * 0.36) });
        set(node[name + "Rest"], { x: 15, "font-size": size, y: y + 5.4 });
        set(node[name], { style: `fill:${mix("var(--gray2)", "var(--ok)", v[name])}` });
        set(node[name + "Knob"], { cx: 67 + 7 * v[name] });
      }
      tap(node.touch, v.touch, 70.5, 60.5);
      tap(node.touch2, v.touch2, 70.5, 127.5);
      pop(node.dot, v.dot, 75.5, 178);
    },
  },
});

/** Finished pictures are already on the page. This lets steps 3–6 play once, when they are reached or selected. */
export function startFigures() {
  const films = [...document.querySelectorAll("[data-film]")];
  const words = Object.fromEntries(films.map(({ dataset }) => [dataset.film, dataset.alt]));
  createPageFigures((name) => words[name])(document.documentElement.lang === "zh-CN" ? "zh" : "en");
  for (const film of films) film.disabled = false;
}
