// The hero and the three scenes on the home page.
export const clipIds = ["hero", "wallpaper", "message", "reviews"];
export function installerPath(value) {
  return ["./flash/", "./accessory-install/", "./accessory-install/index.html"].includes(value)
    ? "./flash/"
    : null;
}
export function httpsUrl(value, host) {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      (!host || u.hostname === host)
      ? u.href
      : null;
  } catch {
    return null;
  }
}
export function assetUrl(value) {
  if (
    typeof value !== "string" ||
    !value ||
    value.startsWith("//") ||
    value.includes("\\") ||
    value.split("/").includes("..")
  )
    return null;
  if (value.startsWith("https://")) return httpsUrl(value);
  return /^[a-zA-Z0-9_./-]+$/.test(value) && !value.startsWith("/")
    ? value
    : null;
}
export function normalizeConfig(raw = {}) {
  const c = raw && typeof raw === "object" ? raw : {};
  const appStoreUrl = httpsUrl(c.appStoreUrl, "apps.apple.com");
  const videos = Object.fromEntries(
    clipIds.map((id) => {
      const v = c.videos?.[id];
      const mp4 = assetUrl(v?.mp4),
        poster = assetUrl(v?.poster);
      if (!mp4 || !poster) return [id, null];
      // What was done to the recording, such as its speed and cuts.
      const text = (value) => (typeof value === "string" ? value : null);
      return [id, { mp4, poster, noteEn: text(v.noteEn), noteZh: text(v.noteZh) }];
    }),
  );
  const compatibility = Array.isArray(c.compatibility)
    ? c.compatibility.filter(
        (row) =>
          row &&
          row.verified === true &&
          typeof row.model === "string" &&
          typeof row.ios === "string" &&
          typeof row.appVersion === "string" &&
          typeof row.testedAt === "string" &&
          ["screen", "control"].includes(row.mode) &&
          (row.mode !== "control" ||
            (typeof row.firmware === "string" &&
              typeof row.accessory === "string")),
      )
    : [];
  return {
    releaseReady: c.releaseReady === true,
    appStoreUrl:
      appStoreUrl && /\/id\d+\/?$/.test(new URL(appStoreUrl).pathname)
        ? appStoreUrl
        : null,
    appStoreBadge: assetUrl(c.appStoreBadge),
    appStoreBadgeZh: assetUrl(c.appStoreBadgeZh),
    installerUrl: httpsUrl(c.installerUrl),
    installerPath: installerPath(c.installerPath),
    repositoryUrl: httpsUrl(c.repositoryUrl, "github.com"),
    supportEmail:
      typeof c.supportEmail === "string" &&
      /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(c.supportEmail)
        ? c.supportEmail
        : null,
    // The address visits are counted at. Until there is one, the privacy policy says nothing about counting.
    statisticsUrl: httpsUrl(c.statisticsUrl),
    publisherName: typeof c.publisherName === "string" ? c.publisherName : null,
    privacyApproved: c.privacyApproved === true,
    quotaVerified: c.quotaVerified === true,
    compatibility,
    videos,
  };
}
/** Counts visits and the clicks on elements with data-goatcounter-click. Nothing until there is an address to count at. */
export const visitScript = (config, prefix) => config.statisticsUrl
  ? `<script defer data-goatcounter="${config.statisticsUrl}" src="${prefix}count.js"></script>`
  : "";
export function releaseGaps(raw) {
  const c = normalizeConfig(raw),
    gaps = [];
  for (const key of [
    "appStoreUrl",
    "appStoreBadge",
    "appStoreBadgeZh",
    "repositoryUrl",
    "supportEmail",
    "publisherName",
    "privacyApproved",
    "quotaVerified",
  ])
    if (!c[key]) gaps.push(key);
  if (!c.installerPath && !c.installerUrl) gaps.push("installer destination");
  if (!c.compatibility.some((r) => r.mode === "screen"))
    gaps.push("verified screen compatibility");
  if (!c.compatibility.some((r) => r.mode === "control"))
    gaps.push("verified control compatibility");
  for (const id of clipIds)
    if (!c.videos[id]) gaps.push(`video ${id}: MP4 and poster`);
  if (!c.releaseReady) gaps.push("releaseReady approval");
  return gaps;
}
