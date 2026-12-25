import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  access,
  rm,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {
  assertStagingTarget,
  assemblePages,
  siteBase,
  auditStaticTree,
} from "../scripts/assemble-pages.mjs";
import { normalizeConfig, releaseGaps } from "../src/config.mjs";
test("only the integrated accessory page is accepted as the installer", () => {
  for (const app of ["./flash/", "./accessory-install/", "./accessory-install/index.html"])
    assert.equal(normalizeConfig({ installerPath: app }).installerPath, "./flash/");
  for (const bad of [
    "/accessory-install/",
    "//evil.example",
    "../accessory-install/",
    "./accessory-install/../",
    "./accessory-install/%2e%2e/",
    "javascript:alert(1)",
  ])
    assert.equal(normalizeConfig({ installerPath: bad }).installerPath, null);
  assert.equal(
    releaseGaps({ installerPath: "./accessory-install/" }).includes(
      "installer destination",
    ),
    false,
  );
});
test("staging removal refuses any other target", () => {
  const root = path.resolve("test-project");
  assert.equal(
    assertStagingTarget(root, path.join(root, "dist/pages")),
    path.join(root, "dist/pages"),
  );
  for (const wrong of [
    root,
    path.dirname(root),
    path.join(root, "dist/client"),
    path.join(root, "../pages"),
  ])
    assert.throws(() => assertStagingTarget(root, wrong));
});
test("aggregation isolates apps, removes stale output and cannot authorize firmware", async () => {
  const fixture = await mkdtemp(path.join(os.tmpdir(), "sayso-pages-test-"));
  try {
    for (const folder of ["dist/client", "sayso-install/dist/client"]) {
      const full = path.join(fixture, folder);
      await mkdir(path.join(full, "assets"), { recursive: true });
      await writeFile(
        path.join(full, "index.html"),
        '<html><script src="./assets/main.js"></script></html>',
      );
      await writeFile(
        path.join(full, "assets/main.js"),
        `console.log(${JSON.stringify(folder)})`,
      );
    }
    await mkdir(path.join(fixture, "sayso-install/dist/client/releases"));
    const channel = '{"status":"unavailable"}';
    await writeFile(
      path.join(fixture, "sayso-install/dist/client/releases/channel.json"),
      channel,
    );
    await writeFile(
      path.join(fixture, "dist/client/site-config.json"),
      JSON.stringify({
        releaseReady: true,
        compatibility: [{ verified: true }],
      }),
    );
    await mkdir(path.join(fixture, "dist/client/flash"));
    await mkdir(path.join(fixture, "dist/client/install"));
    const installPage = '<html><a href="../">SaySo service installation</a></html>';
    await writeFile(path.join(fixture, "dist/client/install/index.html"), installPage);
    const result = await assemblePages(fixture);
    assert.equal(await readFile(path.join(result.directory, "install/index.html"), "utf8"), installPage);
    assert.equal(
      JSON.parse(
        await readFile(path.join(result.directory, "site-config.json"), "utf8"),
      ).installerPath,
      "./flash/",
    );
    const legacy = await readFile(path.join(result.directory,"accessory-install/index.html"),"utf8");
    assert.match(legacy, /location\.replace\("\.\.\/flash\/"\)/);
    assert.match(legacy, /<noscript><meta http-equiv="refresh" content="0;url=\.\.\/flash\/">/);
    assert.match(legacy, /<a href="\.\.\/flash\/">Set up the accessory · 准备配件/);
    assert.match(legacy, /<meta name="robots" content="noindex">/);
    await assert.rejects(access(path.join(result.directory,"accessory-install/releases/channel.json")));
    await writeFile(path.join(result.directory, "accessory-install/stale.bin"), "stale");
    await assemblePages(fixture);
    await assert.rejects(
      access(path.join(result.directory, "accessory-install/stale.bin")),
    );
    await writeFile(
      path.join(fixture, "sayso-install/dist/client/assets/main.js"),
      "SIMULATED_INSTALL_ONLY",
    );
    await assert.rejects(assemblePages(fixture), /simulation/);
  } finally {
    const absolute = path.resolve(fixture);
    if (
      path.dirname(absolute) !== path.resolve(os.tmpdir()) ||
      !path.basename(absolute).startsWith("sayso-pages-test-")
    )
      throw new Error("Unexpected fixture cleanup target");
    await rm(absolute, { recursive: true, force: true });
  }
});

test("server fallback points to real assets for the selected site base and never escapes it", async () => {
  assert.equal(siteBase("/"), "/");
  assert.equal(siteBase("/sayso/"), "/sayso/");
  for (const bad of ["sayso/", "//other/", "/sayso/../", "/sayso/?q"]) assert.throws(() => siteBase(bad));
  const root = await mkdtemp(path.join(os.tmpdir(), "sayso-404-test-"));
  const css = path.join(root, "site-chrome.css"), fallback = path.join(root, "404.html");
  try {
    await writeFile(css, "body { color: black; }");
    await writeFile(fallback, `<link href="${siteBase()}site-chrome.css">`);
    assert.equal((await auditStaticTree(root)).length, 2);
    await writeFile(fallback, `<link href="${siteBase()}missing.css">`);
    await assert.rejects(auditStaticTree(root), /ENOENT/);
  } finally {
    await rm(css);
    await rm(fallback);
    const { rmdir } = await import("node:fs/promises");
    await rmdir(root);
  }
});
test("a preview may miss the service package and nothing else, and a release may miss nothing", async () => {
  const fixture = await mkdtemp(path.join(os.tmpdir(), "sayso-pages-test-"));
  const saved = process.env.SAYSO_PREVIEW;
  const page = path.join(fixture, "dist/client/install/index.html");
  try {
    await mkdir(path.dirname(page), { recursive: true });
    await mkdir(path.join(fixture, "dist/client/flash"));
    await mkdir(path.join(fixture, "sayso-install/dist/client"), { recursive: true });
    for (const app of ["dist/client", "sayso-install/dist/client"])
      await writeFile(path.join(fixture, app, "index.html"), "<html></html>");
    await writeFile(path.join(fixture, "dist/client/site-config.json"), '{"serviceVersion":"1.0.0"}');
    await writeFile(page, '<a href="./sayso-1.0.0.zip">Download</a>');
    delete process.env.SAYSO_PREVIEW;
    await assert.rejects(assemblePages(fixture), /ENOENT/);
    process.env.SAYSO_PREVIEW = "1";
    await assemblePages(fixture);
    await writeFile(page, '<a href="./sayso-1.0.1.zip">Download</a>');
    await assert.rejects(assemblePages(fixture), /ENOENT/);
  } finally {
    if (saved === undefined) delete process.env.SAYSO_PREVIEW;
    else process.env.SAYSO_PREVIEW = saved;
    if (
      path.dirname(path.resolve(fixture)) === path.resolve(os.tmpdir()) &&
      path.basename(fixture).startsWith("sayso-pages-test-")
    )
      await rm(fixture, { recursive: true, force: true });
  }
});
test("public artifact audit rejects leaked private or debug files", async () => {
  const fixture = await mkdtemp(path.join(os.tmpdir(), "sayso-pages-test-"));
  try {
    await writeFile(path.join(fixture, ".env.local"), "TEST_ONLY=1");
    await assert.rejects(auditStaticTree(fixture), /Private\/development/);
  } finally {
    if (
      path.dirname(path.resolve(fixture)) === path.resolve(os.tmpdir()) &&
      path.basename(fixture).startsWith("sayso-pages-test-")
    )
      await rm(fixture, { recursive: true, force: true });
  }
});
