import type { HomeStatus } from "./home-status.ts";

export function deviceConnectionLabel(
  sharing: HomeStatus["screen_sharing"],
  lastSeen: string | null,
  now: number,
  zh: boolean,
) {
  if (sharing === "active") return zh ? "正在共享" : "Sharing now";
  if (!lastSeen) return zh ? "还没连接过" : "Never connected";
  const elapsed = Math.max(0, now - Date.parse(lastSeen));
  if (elapsed > 30 * 86400_000) {
    const date = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-US", {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(new Date(lastSeen));
    return zh ? "上次连接：" + date : "Last connected on " + date;
  }
  if (elapsed < 60_000) return zh ? "上次连接：刚刚" : "Last connected just now";
  const minutes = Math.floor(elapsed / 60_000);
  const [n, en, cn] =
    minutes < 60
      ? ([minutes, "minute", "分钟"] as const)
      : minutes < 1440
        ? ([Math.floor(minutes / 60), "hour", "小时"] as const)
        : ([Math.floor(minutes / 1440), "day", "天"] as const);
  return zh ? `上次连接：${n} ${cn}前` : `Last connected ${n} ${en}${n === 1 ? "" : "s"} ago`;
}
