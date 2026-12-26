// Run against npm run preview:integrated. Set SAYSO_HTTP_REPORT to a file name to keep the full report.
import { readFile, writeFile } from "node:fs/promises";
import { siteBase } from "./assemble-pages.mjs";
import { pageProblems, publicPages } from "./page-checks.mjs";
import { siteUrl } from "../src/pages.js";
const prefix = siteBase();
const base = "http://127.0.0.1:"+(process.env.PORT || "4320")+prefix;
const manifest = JSON.parse(
  await readFile(
    new URL("../dist/pages/BUILD_INFO.json", import.meta.url),
    "utf8",
  ),
);
const failures = [],
  records = [];
for (const file of manifest.files) {
  const response = await fetch(new URL(file.path, base));
  const bytes = await response.arrayBuffer();
  records.push({
    path: file.path,
    status: response.status,
    bytes: bytes.byteLength,
  });
  if (!response.ok || bytes.byteLength !== file.bytes) failures.push(file.path);
}
for (const route of ["", "accessory-install/", "accessory-install/index.html"]) {
  const response = await fetch(new URL(route, base));
  if (response.status !== 200) failures.push(route);
}
const slash = await fetch(base + "accessory-install", { redirect: "manual" });
if (slash.status !== 308 || slash.headers.get("location") !== prefix + "accessory-install/")
  failures.push("accessory-install trailing-slash redirect");
const missing = await fetch(base + "accessory-install/assets/does-not-exist.js");
if (missing.status !== 404)
  failures.push("missing assets must not become homepage HTML");
const pages = {};
for (const address of Object.keys(publicPages)) {
  const response = await fetch(base + address);
  if (response.status !== 200) failures.push(`/${address}: status ${response.status}`);
  pages[address] = await response.text();
}
const served = new Set(manifest.files.map(({ path }) => path));
failures.push(...pageProblems(pages, siteUrl, (address) => served.has(address) || served.has(address + "index.html")));
const sitemap = await (await fetch(base + "sitemap.xml")).text();
if ([...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, url]) => url).toSorted().join() !==
    Object.keys(publicPages).map((address) => siteUrl + address).toSorted().join()) failures.push("sitemap");
const legacy = await (await fetch(base+"accessory-install/")).text();
if (!legacy.includes('location.replace("../flash/")')) failures.push("legacy redirect");
const deep = await fetch(base+"unlisted/deep/path");
const deepBody = await deep.text();
if (deep.status !== 404 || !deepBody.includes("Page not found") || !deepBody.includes(`href="${prefix}site-chrome.css"`)) failures.push("deep 404");
const install = await fetch(base+"install?created_at=123");
const canonicalInstall = await fetch(base+"install/");
if (!canonicalInstall.ok) failures.push("install/");
if (install.status !== 200 || !install.url.endsWith("/install/?created_at=123") ||
    await install.text() !== await canonicalInstall.text()) failures.push("App install URL and request query");
const report = {
  checkedAt: new Date().toISOString(),
  base,
  filesChecked: records.length,
  records,
  trailingSlashStatus: slash.status,
  missingAssetStatus: missing.status,

  failures,
};
if (process.env.SAYSO_HTTP_REPORT)
  await writeFile(process.env.SAYSO_HTTP_REPORT, JSON.stringify(report, null, 2) + "\n");
if (failures.length) throw new Error(failures.join(", "));
console.log(
  `Verified ${records.length} static assets, the ${Object.keys(publicPages).length} public pages and their links, both entrypoints, direct index, directory redirect, missing-asset 404 and localized fallbacks.`,
);
