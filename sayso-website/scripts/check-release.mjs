import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { releaseGaps, normalizeConfig } from "../src/config.mjs";
const contentRoot = fileURLToPath(
  new URL(
    process.argv.includes("--integrated") ? "../dist/pages/" : "../public/",
    import.meta.url,
  ),
);
const raw = JSON.parse(
  await readFile(resolve(contentRoot, "site-config.json"), "utf8"),
);
const formal = process.argv.includes("--channel=release");
const gaps = formal ? [] : releaseGaps(raw),
  c = normalizeConfig(raw);
if (formal) {
  if (!process.argv.includes("--integrated")) {
    gaps.push("formal release checks require the final integrated artifact");
  } else {
    const { formalReleaseGaps } = await import("./formal-release.mjs");
    const { visitFormalPages } = await import("./visit-pages.mjs");
    gaps.push(...await formalReleaseGaps(contentRoot, raw, {
      source: JSON.parse(await readFile(new URL("../public/site-config.json", import.meta.url), "utf8")),
      readme: await readFile(new URL("../../README.md", import.meta.url), "utf8"),
      visit: visitFormalPages,
    }));
  }
}
const assets = [
  c.appStoreBadge,
  c.appStoreBadgeZh,
  ...Object.values(c.videos)
    .filter(Boolean)
    .flatMap((v) => [v.mp4, v.poster]),
].filter(Boolean);
for (const p of assets)
  if (!p.startsWith("https:"))
    try {
      await access(resolve(contentRoot, p));
    } catch {
      gaps.push(`missing local asset: ${p}`);
    }
if (c.installerPath)
  try {
    await access(resolve(contentRoot, "accessory-install/index.html"));
  } catch {
    gaps.push("missing integrated installer build");
  }
if (gaps.length) {
  console.error(
    "Public release is not ready:\n" + gaps.map((x) => `- ${x}`).join("\n"),
  );
  process.exitCode = 1;
} else
  console.log(
    "Configuration and local assets complete. Product acceptance and external destinations still require human verification.",
  );
