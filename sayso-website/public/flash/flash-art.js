// Line drawings for the accessory page. No library, image or network request.
// A scene is a set of numbers. Springs move the numbers; draw() turns them into SVG.
// Every scene plays once and stays on its last picture.

const clamp = (value) => Math.min(1, Math.max(0, value));
const round = (value) => +value.toFixed(3);
const mix = (from, to, amount) =>
  `color-mix(in srgb, ${to} ${round(clamp(amount) * 100)}%, ${from})`;
function set(node, attributes) {
  for (const [name, value] of Object.entries(attributes))
    node.setAttribute(name, typeof value === "number" ? round(value) : value);
}

/* ---- Parts ---- */

const ink = `stroke="var(--ink)" stroke-linejoin="round"`;
const GREEN = "#2dbe58";
const tick = `<path d="M-4.5 .3l3.2 3.2 6-6.7" fill="none" stroke="var(--ok)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;

// The accessory, measured from a photo of the real one: 116 × 116 around 0,0 with the cable on the
// left. The side key is flush with the top edge; the front key is open towards the cable.
// The real one is about 24 mm square: a tenth of a laptop's width, a third of a phone's.
// "small" is the true-size one; without a prefix it is the one in the magnifier.
// Only the side key can light up here. Its glow is behind the case, so it shows above the case only.
const MASTER = 116;
const SIDE_KEY = 22;
const accessory = (x, y, side, line, small = "small-") => {
  const weight = (line / 2.6) * (MASTER / side);
  return `<g transform="translate(${x} ${y}) scale(${round(side / MASTER)})">
    <circle data-n="${small}glow" cx="${SIDE_KEY}" cy="-58" r="${small ? 66 : 46}" opacity="0"/><g ${ink} fill="var(--surface)">
    <rect x="-77" y="-9" width="24" height="18" rx="5" stroke-width="${round(2.2 * weight)}"/>
    <rect x="-58" y="-58" width="116" height="116" rx="14" stroke-width="${round(2.6 * weight)}"/>
    <path data-n="${small}sideKey" d="M${SIDE_KEY - 14.5} -57v6a4 4 0 0 0 4 4h21a4 4 0 0 0 4-4v-6" stroke-width="${round(1.8 * weight)}"/>
    <path d="M-24 -31H25a10 10 0 0 1 10 10V21a10 10 0 0 1-10 10H-24" fill="none" stroke-width="${round(1.8 * weight)}" stroke-linecap="round"/></g>
    <path d="M0 -7v14" stroke="var(--ink)" stroke-width="${small ? round(2.2 * weight) : 3}" stroke-linecap="round"/></g>`;
};
const plugTip = "M-6.5 0v-5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v5z";
const cable = (id, port) => `<clipPath id="${id}-port"><rect ${port} width="360" height="300"/></clipPath>
  <path data-n="cable" fill="none" stroke="var(--ink)" stroke-width="2"/>
  <g clip-path="url(#${id}-port)"><g data-n="plug" ${ink} fill="var(--surface)"><path d="${plugTip}" stroke-width="2.2"/><path d="${plugTip}" fill="var(--ink)" fill-opacity=".28" stroke="none"/>
  <path d="M-9 1a1.5 1.5 0 0 1 1.5-1.5h15a1.5 1.5 0 0 1 1.5 1.5v12.5a4.5 4.5 0 0 1-4.5 4.5h-9a4.5 4.5 0 0 1-4.5-4.5z" stroke-width="2.8"/></g></g>`;

// Magnifier: a thin circle, always in the same place, joined to the small accessory by two dashed lines.
const LENS = { x: 262, y: 124, radius: 84, side: 96, boardX: 267, boardY: 135 };
const LENS_EDGE = LENS.radius * Math.SQRT1_2;
function magnifier(id, { boardX, boardY, side }) {
  const { x, y, radius } = LENS;
  const angle = Math.atan2(boardY - y, boardX - x);
  const ray = (half) => {
    const end = angle - half * 0.37;
    return `M${round(boardX + half * side * 0.5)} ${round(boardY - side * 0.5 - 5)}L${round(x + (radius + 2) * Math.cos(end))} ${round(y + (radius + 2) * Math.sin(end))}`;
  };
  return `<path d="${ray(1)}${ray(-1)}" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 4" stroke-linecap="round" opacity=".75"/>
    <clipPath id="${id}-lens"><circle cx="${x}" cy="${y}" r="${radius}"/></clipPath><circle cx="${x}" cy="${y}" r="${radius}" fill="var(--surface)"/>
    <g clip-path="url(#${id}-lens)"><path d="M${x - radius} ${LENS.boardY}H${round(LENS.boardX - (77 * LENS.side) / MASTER)}" stroke="var(--ink)" stroke-width="3"/>
    ${accessory(LENS.boardX, LENS.boardY, LENS.side, 2.6, "")}
    <g transform="translate(${LENS.boardX} ${LENS.boardY}) scale(${round(LENS.side / MASTER)})"><g data-n="finger" opacity="0" stroke="var(--ink)"><path d="M-15 110V15a15 15 0 0 1 30 0V110z" fill="var(--surface)" stroke-width="2.6"/><path d="M-7.5 18v-4a7.5 7.5 0 0 1 15 0v4a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z" fill="none" stroke-width="1.6"/></g></g></g>
    <circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>
    <text data-n="enlarged" x="346" y="${y + radius + 18}" text-anchor="end" font-size="15" fill="var(--muted)"></text>`;
}

// A laptop with the accessory plugged into its right side. x, y and width are those of its base.
const laptopAt = (x, y, width, boardX, boardY) => ({
  x, y, width, boardX, boardY,
  side: width * 0.1,
  depth: width * 0.045 + 4,
  screen: { x: x + width * 0.1, y: y - 3 - width * 0.56, width: width * 0.8, height: width * 0.56 },
});
function laptop(id, place, { lens = false, content = "" } = {}) {
  const { x, y, width, depth, screen } = place;
  return `${cable(id, `x="${round(x + width + 1.2)}"`)}
    <g ${ink} fill="var(--surface)" stroke-width="2.4"><rect x="${round(screen.x)}" y="${round(screen.y)}" width="${round(screen.width)}" height="${round(screen.height)}" rx="9"/>
    <path d="M${x} ${y}h${width}v${round(depth - 8)}a8 8 0 0 1-8 8H${x + 8}a8 8 0 0 1-8-8z"/></g>
    ${content}${lens ? magnifier(id, place) : ""}${accessory(place.boardX, place.boardY, place.side, 1.5)}`;
}
function drawLaptopCable({ x, y, width, depth, side, boardX, boardY }, gap, node) {
  // Rise to the height of the port first, then slide in.
  const port = { x: x + width + 1.2, y: y + depth / 2 };
  const plugX = port.x + 12 * Math.min(1, gap / 0.3);
  const plugY = port.y + (boardY - port.y - 9) * Math.max(0, (gap - 0.2) / 0.8);
  const start = plugX + 8;
  const end = boardX - (side * 77) / MASTER;
  const along = (part) => round(start + (end - start) * part);
  set(node.plug, { transform: `translate(${round(plugX)} ${round(plugY)}) rotate(-90) scale(.45)` });
  set(node.cable, {
    d: `M${round(start)} ${round(plugY)}C${along(0.62)} ${round(plugY)} ${along(0.24 + 0.16 * gap)} ${boardY} ${round(end)} ${boardY}`,
  });
}

/* ---- Scenes: from = first picture; play = [second, number, target, duration, bounce, linear] ---- */

const nearLens = laptopAt(12, 190, 168, 266, 254);
const withList = laptopAt(10, 198, 256, 324, 250);
const installing = laptopAt(18, 181, 224, 318, 231);
const middle = {
  x: installing.screen.x + installing.screen.width / 2,
  y: round(installing.screen.y + installing.screen.height / 2),
};
const nameLens = (node, lang) => {
  // At the Chinese size the longer English word would run into the dashed lines.
  set(node.enlarged, { "font-size": lang === "zh" ? 15 : 11.5 });
  node.enlarged.textContent = lang === "zh" ? "放大图" : "Enlarged";
};

const scenes = {
  connect: {
    from: { gap: 1 },
    play: [[0.6, "gap", 0, 0.5]],
    svg: (id) => laptop(id, nearLens, { lens: true }),
    draw({ gap }, node, id, lang) {
      drawLaptopCable(nearLens, gap, node);
      nameLens(node, lang);
    },
  },

  // Hold the side key for two seconds: it lights up green. Release: light off, done.
  hold: {
    from: { aim: 0, near: 0, press: 0, ring: 0, green: 0, done: 0 },
    play: [
      [0.3, "aim", 1, 0.3], [0.4, "near", 1, 0.45], [1, "press", 1, 0.2],
      [1.1, "ring", 1, 2, 0, true], [3, "green", 1, 0.15],
      [3.8, "press", 0, 0.25], [3.95, "green", 0, 0.2], [4.1, "done", 1, 0.4, 0.2],
    ],
    svg: (id) => `<radialGradient id="${id}-glow"><stop stop-color="${GREEN}"/><stop offset=".35" stop-color="${GREEN}" stop-opacity=".55"/><stop offset="1" stop-color="${GREEN}" stop-opacity="0"/></radialGradient>
      ${laptop(id, nearLens, { lens: true })}
      <g transform="translate(${round(LENS.x - LENS_EDGE)} ${round(LENS.y - LENS_EDGE)})" fill="none" stroke-width="2.8"><circle r="19" fill="var(--soft)"/><circle r="15.5" fill="var(--surface)"/><circle r="15.5" stroke="var(--ink)" opacity=".14"/>
      <circle data-n="ring" r="15.5" stroke-linecap="round" pathLength="1" transform="rotate(-90)"/>
      <text data-n="seconds" y="4.2" text-anchor="middle" font-size="12" font-weight="650" fill="var(--ink)">2 s</text>
      <g data-n="done" transform="scale(1.5)">${tick}</g></g>`,
    draw(v, node, id, lang) {
      drawLaptopCable(nearLens, 0, node);
      nameLens(node, lang);
      const press = clamp(v.press), green = clamp(v.green);
      // The key to press turns purple, then green with its light. The front key never changes.
      const color = (fill, stroke) => `fill:${mix(fill, GREEN, green)};stroke:${mix(stroke, GREEN, green)}`;
      const purple = (from, amount) => mix(from, "var(--accent)", amount);
      set(node.sideKey, {
        style: color(purple("var(--surface)", v.aim * 0.16 + press * 0.26), purple("var(--ink)", v.aim)),
      });
      set(node["small-sideKey"], { style: color("var(--surface)", "var(--ink)") });
      for (const small of ["", "small-"])
        set(node[small + "glow"], { fill: `url(#${id}-glow)`, opacity: green });
      set(node.finger, {
        opacity: clamp(v.near * 1.5),
        transform: `translate(${SIDE_KEY} ${round(-59 - (1 - v.near) * 50 - (1 - press) * 9)}) rotate(180)`,
      });
      set(node.ring, {
        "stroke-dasharray": `${round(clamp(v.ring))} 1`,
        stroke: v.done > 0.5 ? "var(--ok)" : "var(--accent)",
        opacity: v.ring < 0.01 ? 0 : 1,
      });
      set(node.seconds, { opacity: clamp(1 - v.done * 2) });
      set(node.done, { opacity: clamp(v.done) });
    },
  },

  // The item that appears after plugging in is the accessory. Select it, then Connect.
  choose: {
    from: { row: 0, pointer: 0, selected: 0, click: 0 },
    play: [
      [0.5, "row", 1, 0.45], [1.3, "pointer", 1, 0.5], [1.85, "click", 1, 0.15],
      [1.9, "selected", 1, 0.25], [2.05, "click", 0, 0.2], [2.5, "pointer", 2, 0.5],
      [3.05, "click", 1, 0.15], [3.25, "click", 0, 0.2],
    ],
    svg: (id) => laptop(id, withList, { content: `<g transform="translate(${round(withList.screen.x)} ${round(withList.screen.y)})">
      <g fill="var(--ink)"><rect x="14" y="14" width="78" height="5" rx="2.5" opacity=".3"/><rect x="33" y="34.5" width="74" height="5" rx="2.5" opacity=".16"/><rect x="33" y="54.5" width="98" height="5" rx="2.5" opacity=".16"/></g>
      <g fill="none" stroke="var(--ink)" stroke-width="1.4" opacity=".3"><circle cx="20" cy="37" r="3.8"/><circle cx="20" cy="57" r="3.8"/></g>
      <g data-n="row"><rect data-n="rowFill" x="8" y="66" width="189" height="24" rx="7"/><circle cx="20" cy="78" r="3.8" fill="none" stroke="var(--accent)" stroke-width="1.4"/><circle data-n="dot" cx="20" cy="78" r="4.5" fill="var(--accent)"/>
      <text x="32" y="82" font-size="11.5" font-weight="600" fill="var(--ink)" letter-spacing="-.1">USB JTAG/serial debug unit</text></g>
      <rect data-n="button" x="127" y="106" width="66" height="24" rx="12"/><text data-n="buttonText" x="160" y="122.2" text-anchor="middle" font-size="12" font-weight="650"></text>
      <path data-n="pointer" d="M0 0v17l4.3-4 2.8 6.4 3.4-1.5-2.8-6.2 5.9-.4z" fill="var(--ink)" stroke="var(--surface)" stroke-width="1.6" stroke-linejoin="round"/></g>` }),
    draw(v, node, id, lang) {
      drawLaptopCable(withList, 0, node);
      const selected = clamp(v.selected);
      set(node.row, { opacity: clamp(v.row), transform: `translate(${round((1 - v.row) * 6)} 0)` });
      set(node.rowFill, { style: `fill:${mix("var(--surface)", "var(--accent)", 0.07 + 0.1 * selected)}` });
      set(node.dot, { opacity: selected });
      set(node.button, { style: `fill:${mix("var(--gray2)", "var(--accent)", selected)}` });
      set(node.buttonText, { style: `fill:${mix("var(--muted)", "var(--on-accent)", selected)}` });
      node.buttonText.textContent = lang === "zh" ? "连接" : "Connect";
      const stops = [[96, 118], [150, 84], [180, 121]];
      const from = v.pointer < 1 ? 0 : 1;
      const [x, y] = [0, 1].map((axis) =>
        stops[from][axis] + (stops[from + 1][axis] - stops[from][axis]) * (v.pointer - from));
      set(node.pointer, {
        opacity: clamp(v.row),
        transform: `translate(${round(x)} ${round(y)}) scale(${round(1.15 - 0.2 * clamp(v.click))})`,
      });
    },
  },

  // Out of the computer, into the phone. The phone is 108 wide at 84,18.
  phone: {
    from: { gap: 1 },
    play: [[0.6, "gap", 0, 0.35]],
    svg: (id) => `${cable(id, `y="253.326"`)}
      <g transform="translate(84 18) scale(1.137)"><rect x="1" y="1" width="93" height="206" rx="19" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/><rect x="6" y="6" width="83" height="196" rx="14" fill="var(--gray)"/><rect x="32" y="12" width="31" height="12" rx="6" fill="var(--island)"/></g>
      ${accessory(262, 263, 34.56, 1.5)}`,
    draw({ gap }, node) {
      const y = 254.463 + gap * 16;
      const bottom = y + 13.916;
      set(node.plug, { transform: `translate(138 ${round(y)}) scale(.773)` });
      set(node.cable, {
        d: `M138 ${round(bottom)}C138 ${round(bottom + 17 - 3 * gap)} 180.445 ${round(263 + 3 * gap)} 239.059 263`,
      });
    },
  },

  // Installation window. It has no script of its own: every change comes from installView().
  install: {
    box: "0 40 360 212",
    from: { gap: 0, fill: 0, done: 0 },
    play: [],
    svg: (id) => `<linearGradient id="${id}-bar"><stop stop-color="var(--g1)"/><stop offset=".5" stop-color="var(--g2)"/><stop offset="1" stop-color="var(--g3)"/></linearGradient>
      ${laptop(id, installing, { content: `<g transform="translate(${middle.x} ${middle.y})"><g data-n="run"><rect x="-58" y="11" width="116" height="7" rx="3.5" fill="var(--ink)" opacity=".14"/><rect data-n="bar" x="-58" y="11" height="7" rx="3.5" fill="url(#${id}-bar)"/><text data-n="percent" y="-2" text-anchor="middle" font-size="27" font-weight="650" letter-spacing="-.5" fill="var(--ink)"></text></g>
      <g data-n="done" transform="scale(3)">${tick}</g></g>` })}
      <g data-n="badge"><circle r="9.9" fill="var(--surface)"/><circle r="8" fill="var(--ok)"/><path d="M-3.4 .25l2.4 2.4 4.5-5.1" fill="none" stroke="var(--on-ok)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    draw(v, node, id, lang, view) {
      drawLaptopCable(installing, v.gap, node);
      // The spring may lag behind the real percentage but never runs ahead of it.
      set(node.bar, { width: 116 * clamp(Math.min(v.fill, view.limit) / 100) });
      node.percent.textContent = view.label;
      set(node.run, { opacity: clamp(1 - v.done * 1.6) });
      set(node.done, { opacity: clamp(v.done) });
      const corner = installing.side / 2 + 3;
      set(node.badge, {
        opacity: clamp(v.done),
        transform: `translate(${installing.boardX + corner} ${installing.boardY + corner}) scale(${round(0.6 + 0.4 * v.done)})`,
      });
    },
  },
};

/* ---- Player ---- */

const reducedMotion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
const moving = new Set();
let frame = 0, last;
function onFrame(now) {
  const elapsed = Math.min(0.05, Math.max(0, now - (last ?? now)) / 1000);
  last = now;
  for (const figure of [...moving]) figure.step(elapsed);
  frame = moving.size ? requestAnimationFrame(onFrame) : 0;
  if (!frame) last = undefined;
}
reducedMotion?.addEventListener("change", () => {
  if (reducedMotion.matches) for (const figure of [...moving]) figure.finish();
});

let figureCount = 0;
class Figure {
  constructor(host, name, lang) {
    const scene = scenes[name];
    Object.assign(this, { host, name, lang, scene, id: `figure-${++figureCount}`, view: { label: "", limit: 0 } });
    host.innerHTML = `<svg viewBox="${scene.box || "0 0 360 300"}" aria-hidden="true">${scene.svg(this.id)}</svg>`;
    this.nodes = Object.fromEntries(
      [...host.querySelectorAll("[data-n]")].map((node) => [node.dataset.n, node]));
    this.reset();
    this.draw();
  }
  reset() {
    this.time = 0;
    this.queue = [];
    this.values = {};
    for (const [key, value] of Object.entries(this.scene.from)) this.jump(key, value);
  }
  jump(key, value) {
    this.values[key] = { now: value, target: value, speed: 0, duration: 0.35, bounce: 0 };
  }
  play() {
    this.reset();
    this.move(this.scene.play);
  }
  // Continue from the current picture.
  move(changes) {
    this.queue = changes
      .map(([at, key, target, duration, bounce = 0, linear = false]) =>
        ({ at: this.time + at, key, target, duration, bounce, linear }))
      .sort((a, b) => a.at - b.at);
    if (reducedMotion?.matches) return this.finish();
    this.draw();
    moving.add(this);
    frame ||= requestAnimationFrame(onFrame);
  }
  finish() {
    for (const { key, target } of this.queue) this.jump(key, target);
    for (const [key, value] of Object.entries(this.values)) this.jump(key, value.target);
    this.queue = [];
    moving.delete(this);
    this.draw();
  }
  step(elapsed) {
    const count = Math.ceil(elapsed / 0.002);
    const slice = elapsed / count;
    for (let i = 0; i < count; i++) {
      this.time += slice;
      while (this.queue.length && this.queue[0].at <= this.time) {
        const { key, ...change } = this.queue.shift();
        const value = Object.assign(this.values[key], change);
        if (value.linear) value.speed = (value.target - value.now) / value.duration;
      }
      for (const value of Object.values(this.values)) {
        const distance = value.target - value.now;
        if (value.linear) {
          if (Math.abs(distance) <= Math.abs(value.speed * slice))
            Object.assign(value, { now: value.target, speed: 0, linear: false });
        } else {
          const pull = (2 * Math.PI) / value.duration;
          value.speed += (pull * pull * distance - 2 * (1 - value.bounce) * pull * value.speed) * slice;
        }
        value.now += value.speed * slice;
      }
    }
    const resting = Object.values(this.values).every(({ now, target, speed }) =>
      Math.abs(target - now) < 0.001 && Math.abs(speed) < 0.01);
    if (!this.queue.length && resting) this.finish();
    else this.draw();
  }
  setLanguage(lang) {
    this.lang = lang;
    this.draw();
  }
  draw() {
    const now = Object.fromEntries(Object.entries(this.values).map(([key, value]) => [key, value.now]));
    this.scene.draw(now, this.nodes, this.id, this.lang, this.view);
  }
}

/* ---- Installation window ---- */

// What the picture may show for a real installer state. Only the installer's own percentage is a number.
export function installView({ phase, percent, error }) {
  const measured = Number.isFinite(percent);
  return {
    scene: error === "noPort" ? "choose" : "install",
    label: measured ? `${Math.floor(percent)}%` : "",
    // After an error the bar stays where it stopped.
    fill: measured ? percent : phase === "error" ? null : 0,
    done: phase === "finished" ? 1 : 0,
    gap: error === "writeFailed" ? 0.9 : 0,
  };
}
export function createInstallFigure(host) {
  let figure;
  return function render(state, lang) {
    const view = installView(state);
    if (figure?.name !== view.scene) {
      figure = new Figure(host, view.scene, lang);
      if (view.scene === "choose") {
        host.firstChild.setAttribute("viewBox", "0 40 360 232"); // Less space around it than on the page.
        figure.play();
      }
    }
    figure.setLanguage(lang);
    if (view.scene === "choose") return;
    const fill = view.fill ?? figure.values.fill.target;
    if (fill < figure.values.fill.now) figure.jump("fill", fill);
    figure.view = { label: view.label, limit: fill };
    figure.move([[0, "fill", fill, 0.25], [0, "done", view.done, 0.4, 0.2], [0, "gap", view.gap, 0.3]]);
  };
}

/* ---- Page: select a picture to replay it ---- */

const replayIcon = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3"/></svg>`;
export function createPageFigures(describe) {
  const films = [...document.querySelectorAll("[data-film]")].map((button) => {
    button.innerHTML = `<span></span><i aria-hidden="true">${replayIcon}</i>`;
    const film = { button, seen: false };
    film.figure = new Figure(button.firstChild, button.dataset.film, document.documentElement.lang === "zh-CN" ? "zh" : "en");
    film.play = () => {
      film.seen = true;
      film.figure.play();
    };
    if (reducedMotion?.matches) film.play();
    button.addEventListener("click", film.play);
    return film;
  });
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      const film = films.find(({ button }) => button === target);
      if (isIntersecting && !film.seen) film.play();
    }
  }, { threshold: 0.6 });
  for (const { button } of films) observer.observe(button);

  const label = (film) => film.button.setAttribute("aria-label", describe(film.button.dataset.film));
  return function render(lang) {
    for (const film of films) {
      film.figure.setLanguage(lang);
      label(film);
    }
  };
}

// The start page draws its own scenes with the same parts.
export { GREEN, LENS, LENS_EDGE, MASTER, accessory, cable, clamp, magnifier, mix, nameLens, round, scenes, set };
