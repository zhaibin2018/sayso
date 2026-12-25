// Line drawings of the phone and the small accessory on its cable, as strings so that the static page and React
// draw the same thing. The colors are the page's variables. `id` keeps gradient and clip names unique on a page.
const plug = `<path d="M47.500 11C47.500 22 55.500 35.500 66.500 35.500" fill="none" stroke-width="2"/>
<g fill="var(--surface)" stroke-linejoin="round"><rect x="66" y="32" width="8" height="7" rx="2" stroke-width="1.500"/>
<rect x="71.900" y="24.900" width="21.200" height="21.200" rx="5.500" stroke-width="1.800"/>
<path d="M78.100 29.800h9a1.800 1.800 0 0 1 1.800 1.800v7.800a1.800 1.800 0 0 1-1.800 1.800h-9" fill="none" stroke-width="1.100" stroke-linecap="round"/><path d="M83.900 25.100v1.100a.800 .800 0 0 0 .800 .800h3.800a.800 .800 0 0 0 .800-.800v-1.100" stroke-width="1"/>
<path d="M82.500 34.300v2.400" stroke-width="1.200" stroke-linecap="round"/>
<g transform="translate(47.500 0)"><path d="M-5.500 .700a.900 .900 0 0 1 .900-.900h9.200a.900 .900 0 0 1 .900 .900v7.300a2.800 2.800 0 0 1-2.800 2.800h-5.400a2.800 2.800 0 0 1-2.800-2.800z" stroke-width="1.500"/></g></g>`;
// Line widths follow the phone's outline. Everything above the phone's lower edge is hidden behind it.
const plugged = (id, width) => `<clipPath id="${id}-plug"><rect y="207.600" width="95" height="48.400"/></clipPath>
<g clip-path="url(#${id}-plug)"><g transform="translate(0 208)" stroke="var(--ink)">${
  plug.replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${(w * width / 2).toFixed(2)}"`)}</g></g>`;
const outline = (width, more) => `<rect x="${width / 2}" y="${width / 2}" width="${95 - width}" height="${208 - width}" rx="19" ${more}/>`;

export const phone = (id, body, width = 2) => `<svg class="phone" viewBox="0 0 95 256" aria-hidden="true"><defs>
<linearGradient id="${id}-screen" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--g1)"/><stop offset=".5" stop-color="var(--g2)"/><stop offset="1" stop-color="var(--g3)"/></linearGradient></defs>
${outline(width, 'fill="var(--phone)"')}
<rect class="screen" x="${width + 3}" y="${width + 3}" width="${89 - 2 * width}" height="${202 - 2 * width}" rx="${17 - width}" fill="url(#${id}-screen)" opacity=".32"/>
${plugged(id, width)}
${outline(width, `fill="none" stroke="var(--ink)" stroke-width="${width}"`)}
<rect x="25" y="11" width="45" height="12" rx="6" fill="var(--island)"/><circle cx="31.500" cy="17" r="3.400" fill="none" stroke="#ff453a"/><circle cx="31.500" cy="17" r="1.800" fill="#ff453a"/>
${body}</svg>`;

const dot = (x, y, r = 8.5) => `<g class="dot" fill="var(--accent)"><circle cx="${x}" cy="${y}" r="${(r * 2.2).toFixed(2)}" opacity=".24"/><circle cx="${x}" cy="${y}" r="${r}"/></g>`;
const bar = (x, y, width, height, opacity = 0.55, color = "var(--ink)") =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${color}" opacity="${opacity}"/>`;
const wave = `<g stroke="var(--ink)" stroke-width="1.300" stroke-linecap="round">${
  [3, 7, 11, 6, 13, 8, 4, 6.5, 3].map((v, i) => `<path d="M${(37.1 + i * 2.6).toFixed(1)} ${39 - v / 2}v${v}"/>`).join("")}</g>`;
const bubbleInk = "#14203d";

const wallpaper = [0, 1, 2, 3].flatMap(row => [0, 1, 2].map(column => {
  const black = row === 3 && column === 2;
  return `<rect x="${16.5 + column * 22}" y="${62 + row * 24}" width="18" height="18" rx="9" fill="${
    black ? bubbleInk : ["#fff", "var(--g1)", "var(--g2)", "var(--g3)"][(row + column) % 4]}" opacity="${black ? 1 : 0.5}"/>`;
})).join("") + dot(69.5, 143, 4.5);
const message = `<rect x="14" y="62" width="46" height="22" rx="9" fill="#fff" opacity=".7"/>${bar(21, 69, 31, 3, 0.55, bubbleInk)}${bar(21, 75, 20, 3, 0.55, bubbleInk)}
<rect x="13" y="152" width="50" height="24" rx="10" fill="#fff" opacity=".9"/>${bar(20, 159, 35, 3, 0.8, bubbleInk)}${bar(20, 166, 24, 3, 0.8, bubbleInk)}
<rect x="46.500" y="164" width="1.600" height="7" fill="#5d47c1"/><circle cx="74.500" cy="164" r="8.500" fill="none" stroke="var(--ink)" stroke-width="1.600"/>
<path d="M74.500 168.500v-9m-3.600 3.600l3.600-3.600 3.600 3.600" fill="none" stroke="var(--ink)" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/>`;
const reviews = [48, 88, 128].map((y, i) => [0, 1, 2, 3, 4].map(k =>
  `<circle cx="${17 + k * 7}" cy="${y + 4}" r="2.200" fill="var(--accent)" opacity="${k < [5, 4, 5][i] ? 0.9 : 0.25}"/>`).join("")
  + bar(14, y + 11, 62 - i * 6, 3) + bar(14, y + 18, 48 + i * 5, 3)).join("")
  + `<path d="M81 160V128" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" opacity=".35"/>` + dot(81, 122, 4.5);

// The hero turns up the text size. This is the last frame; document.css plays the way there once.
const textSize = `<rect x="12" y="80" width="71" height="101" rx="9" fill="#fff" opacity=".88"/>
<g font-family="Inter Variable, system-ui, sans-serif" text-anchor="middle" font-weight="600" fill="${bubbleInk}"><text class="size-before" x="47.500" y="96" font-size="9" opacity=".45">Aa</text>
<text class="size-after" x="47.500" y="133" font-size="34" font-weight="700">Aa</text><text x="21.500" y="164.500" font-size="7">A</text><text x="74" y="166.500" font-size="12.500">A</text></g>
<path d="M19 143.500h57" stroke="${bubbleInk}" stroke-width=".5" opacity=".18"/><rect x="27.500" y="160.800" width="38" height="2.400" rx="1.200" fill="${bubbleInk}" opacity=".22"/>
<g fill="#5d47c1"><rect class="size-fill" x="27.500" y="160.800" width="28" height="2.400" rx="1.200"/><circle class="size-knob" cx="56" cy="162" r="4.200"/>
<g class="size-dot"><circle class="size-halo" cx="56" cy="162" r="8.400" opacity=".26"/><circle cx="56" cy="162" r="4.200"/></g></g>`;
export const heroArt = phone("hero", wave.replace("<g ", '<g class="wave" ') + textSize, 1.1);
export const sceneArt = Object.fromEntries(Object.entries({ wallpaper, message, reviews })
  .map(([id, body]) => [id, phone(id, body, 1.6)]));
/** ChatGPT may tap; stopped; waiting in front of the final button. */
export const chargeArt = [
  dot(47.5, 125),
  `<circle cx="47.500" cy="125" r="18.500" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 5" stroke-linecap="round" opacity=".7"/>`,
  dot(47.5, 122, 6.5) + `<rect x="19" y="158" width="57" height="24" rx="12" fill="var(--ink)"/>`,
].map((body, i) => phone(`charge-${i}`, body));
/** The accessory hanging from the lower edge of a phone. */
export const accessoryArt = `<svg viewBox="27 199 84 63" aria-hidden="true">${outline(0.8, 'fill="var(--surface)"')}${
  plugged("ready", 0.8)}${outline(0.8, 'fill="none" stroke="var(--ink)" stroke-width="0.800"')}</svg>`;
