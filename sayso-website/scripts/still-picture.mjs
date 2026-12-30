import { accessory, MASTER, scenes } from "../public/flash/flash-art.js";
import { icon } from "../public/start-art.js";

/** The last picture of a drawing as SVG text, for readers without scripts and before the drawing is reached. */
export function stillPicture(name, lang, prefix) {
  const scene = scenes[name], id = `still-${name}`;
  const values = { ...scene.from };
  for (const [, key, target] of scene.play.toSorted((a, b) => a[0] - b[0])) values[key] = target;
  const changes = {};
  const nodes = new Proxy({}, { get: (_, key) => changes[key] ??= { attributes: {}, setAttribute(attribute, value) { this.attributes[attribute] = value; } } });
  scene.draw(values, nodes, id, lang);
  const drawn = new Set();
  const svg = scene.svg(id).replaceAll(icon, prefix + "assets/sayso-88.png").replace(/<(\w+)([^>]*?)(\/?)>/g, (tag, element, attributes, end) => {
    const key = attributes.match(/ data-n="([^"]+)"/)?.[1];
    if (!key) return tag;
    drawn.add(key);
    const { attributes: values = {}, textContent = "" } = changes[key] ?? {};
    const kept = Object.keys(values).reduce((all, attribute) => all.replace(new RegExp(` ${attribute}="[^"]*"`), ""), attributes).replace(` data-n="${key}"`, "");
    return `<${element}${kept}${Object.entries(values).map(([attribute, value]) => ` ${attribute}="${value}"`).join("")}${end}>${textContent}`;
  });
  const lost = Object.keys(changes).filter((key) => !drawn.has(key));
  if (lost.length) throw new Error(`${name}: no such part ${lost}`);
  return `<svg viewBox="${scene.box ?? "0 0 360 300"}" aria-hidden="true">${svg.replace(/\s*\n\s*/g, "")}</svg>`;
}

// The accessory alone, for the page about buying it.
const accessoryPicture = `<svg viewBox="-96 -62 158 124" aria-hidden="true"><path d="M-96 0h20" stroke="var(--ink)" stroke-width="3"/>${accessory(0, 0, MASTER, 2.6, "").replaceAll(/ data-n="[^"]*"/g, "").replace(/\s*\n\s*/g, "")}</svg>`;

/** The finished pictures of one page, by name. */
export function pagePictures(page, lang, prefix) {
  if (page === "buy") return { accessory: accessoryPicture };
  if (page === "start") return Object.fromEntries(["app", "claim", "allow", "taps", "share", "setup", "pair", "assist"]
    .map((name) => [name, stillPicture(name, lang, prefix)]));
}
