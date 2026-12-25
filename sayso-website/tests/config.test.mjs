import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeConfig,
  releaseGaps,
  httpsUrl,
  assetUrl,
} from "../src/config.mjs";

test("empty config keeps release-dependent actions unavailable", () => {
  const c = normalizeConfig(null);
  assert.equal(c.appStoreUrl, null);
  assert.equal(c.installerUrl, null);
  assert.equal(c.statisticsUrl, null);
  assert.deepEqual(c.compatibility, []);
  assert.ok(releaseGaps({ releaseReady: true }).includes("quotaVerified"));
});
test("App Store link requires HTTPS, correct host and an actual product identifier", () => {
  for (const v of [
    "javascript:alert(1)",
    "https://apps.apple.com.evil.example/us/app/id123",
    "https://apps.apple.com/",
    "https://apps.apple.com/app/id123fake",
    "https://user:pass@apps.apple.com/app/id123",
    "http://apps.apple.com/app/id123",
  ])
    assert.equal(normalizeConfig({ appStoreUrl: v }).appStoreUrl, null);
  assert.equal(
    normalizeConfig({
      appStoreUrl: "https://apps.apple.com/us/app/sayso/id123456789",
    }).appStoreUrl,
    "https://apps.apple.com/us/app/sayso/id123456789",
  );
});
test("the visit counting address requires HTTPS", () => {
  for (const value of [undefined, "", "javascript:alert(1)", "http://example.goatcounter.com/count"])
    assert.equal(normalizeConfig({ statisticsUrl: value }).statisticsUrl, null);
  const address = "https://example.goatcounter.com/count";
  assert.equal(normalizeConfig({ statisticsUrl: address }).statisticsUrl, address);
});
test("a clip needs its film and poster, and a missing one keeps the site from being released", () => {
  const { videos } = normalizeConfig({
    videos: {
      hero: { mp4: "media/hero.mp4", poster: "media/hero.jpg", noteEn: "Real recording, 2× speed." },
      message: { mp4: "media/message.mp4" },
      food: { mp4: "media/food.mp4", poster: "media/food.jpg" },
    },
  });
  assert.deepEqual(videos, {
    hero: { mp4: "media/hero.mp4", poster: "media/hero.jpg", noteEn: "Real recording, 2× speed.", noteZh: null },
    wallpaper: null,
    message: null,
    reviews: null,
  });
  const gaps = releaseGaps({ videos }).filter((gap) => /video|screenshot/.test(gap));
  assert.deepEqual(gaps, ["wallpaper", "message", "reviews"].map((id) => `video ${id}: MP4 and poster`));
});
test("asset and outbound URL handling rejects executable and traversal locations", () => {
  for (const p of [
    "../private.png",
    "//evil.example/x",
    "data:image/svg+xml,evil",
    "javascript:foo",
    "a\\b.png",
  ])
    assert.equal(assetUrl(p), null);
  assert.equal(assetUrl("media/food.en.vtt"), "media/food.en.vtt");
  assert.equal(
    httpsUrl("https://github.com/sayso/project", "github.com"),
    "https://github.com/sayso/project",
  );
  assert.equal(
    httpsUrl("https://github.com.evil.example/x", "github.com"),
    null,
  );
});
test("compatibility only lists explicit verified combinations and control requires hardware versions", () => {
  const base = {
    model: "test iPhone",
    ios: "test version",
    appVersion: "test build",
    testedAt: "2026-11-16",
    verified: true,
  };
  const c = normalizeConfig({
    compatibility: [
      { ...base, mode: "screen" },
      { ...base, mode: "control" },
      {
        ...base,
        mode: "control",
        accessory: "AtomS3 Lite",
        firmware: "test firmware",
      },
      { ...base, mode: "screen", verified: false },
    ],
  });
  assert.equal(c.compatibility.length, 2);
});
