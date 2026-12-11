import { env } from "cloudflare:workers";
import { validSigningSecret } from "../lib/signing-configuration";
import { removalPageToken } from "../lib/device-removal-token";
import { deviceConnectionLabel } from "../lib/device-connection-label";
import { headers } from "next/headers";
import { getChatGPTUser, chatGPTSignInPath } from "./chatgpt-auth";
import { engine } from "../lib/bridge-runtime";
import { diagnosticsEnabled } from "../lib/build-profile";

export const dynamic = "force-dynamic";

const pageStyle = {
  maxWidth: "48rem",
  marginInline: "auto",
  padding: "clamp(2rem, 7vw, 4rem) 1.5rem",
  fontFamily: "system-ui",
  fontSize: "1rem",
  lineHeight: 1.7,
  overflowWrap: "anywhere",
} as const;
const headingStyle = {
  fontSize: "clamp(1.75rem, 5vw, 2.25rem)",
  fontWeight: 700,
  lineHeight: 1.2,
  marginBottom: "1rem",
};
const sectionStyle = {
  borderTop: "1px solid var(--border)",
  marginTop: "1.75rem",
  paddingTop: "1.25rem",
};
const sectionHeadingStyle = {
  fontSize: "1.25rem",
  fontWeight: 650,
  marginBottom: "0.5rem",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ removed?: string }> }) {
  const VoiceBenchmark = diagnosticsEnabled ? (await import("./VoiceBenchmark")).default : null;
  const requestHeaders = await headers();
  const zh = /^zh(?:[-;,\s]|$)/i.test(requestHeaders.get("Accept-Language") ?? "");
  const t = (cn: string, en: string) => zh ? cn : en;
  const lang = zh ? "zh-Hans" : "en";

  const user = await getChatGPTUser();
  if (!user) {
    return (
      <main lang={lang} style={pageStyle}>
        <h1 style={headingStyle}>
          {t("SaySo——你的私人 iPhone 屏幕共享服务。", "SaySo — your private iPhone screen-sharing service.")}
        </h1>
        <a href={chatGPTSignInPath("/")} target="_top" style={{ textDecoration: "underline" }}>
          {t("用 ChatGPT 登录", "Sign in with ChatGPT")}
        </a>
      </main>
    );
  }

  const removed = (await searchParams).removed === "1";
  const now = Date.now();
  let devices: { id: string; name: string; status: string; token: string | null }[] = [];
  const signingKey = env.SAYSO_FRAME_PERMIT_HMAC_KEY_HEX;
  let unavailable = false;
  try {
    const rows = await engine().listDevices({ id: user.userId, label: user.displayName });
    devices = await Promise.all(rows.map(async device => {
      const sharing = device.home_status.screen_sharing;
      return {
        id: device.device_id,
        name: device.name,
        status: deviceConnectionLabel(sharing, device.last_heartbeat_at, now, zh),
        token: sharing === "active" || !validSigningSecret(signingKey) ? null : await removalPageToken(signingKey, user.userId, device.device_id, now),
      };
    }));
  } catch {
    unavailable = true;
  }

  return (
    <main lang={lang} style={pageStyle}>
      <p style={{ color: "var(--muted-foreground)", marginBottom: "0.5rem" }}>
        {t("SaySo · 你的私人服务", "SaySo · Your private service")}
      </p>
      <h1 style={headingStyle}>
        {t("让 ChatGPT 看到你的 iPhone 屏幕", "Let ChatGPT see your iPhone screen")}
      </h1>
      <p>
        {t(
          "这个私人服务把你 iPhone 上的 SaySo App 和你的 ChatGPT 连起来。你在 SaySo 里共享屏幕时，ChatGPT 就能看到。接上可选的 SaySo 配件并允许后，ChatGPT 还能帮你点。画面只发到你自己 ChatGPT 账号里的这个服务和你的 ChatGPT 对话，不会发给其他 AI 服务。",
          "This private service connects the SaySo app on your iPhone to your ChatGPT. While you share your screen in SaySo, ChatGPT can see it. With the optional SaySo accessory, ChatGPT can also tap for you after you allow it. Your screen goes only to this service in your own ChatGPT account and to your ChatGPT conversation. It isn't sent to any other AI service.",
        )}
      </p>
      {VoiceBenchmark && <VoiceBenchmark />}
      <section style={sectionStyle}>
        <h2 style={sectionHeadingStyle}>{t("连接你的 iPhone", "Connect your iPhone")}</h2>
        <ol style={{ listStyleType: "decimal", paddingInlineStart: "1.5rem" }}>
          <li>{t('在 iPhone 上打开 SaySo，点“连接 ChatGPT”。', 'Open SaySo on your iPhone and tap "Connect ChatGPT".')}</li>
          <li>{t('在 ChatGPT 里选“工作”，发送预填的消息。', 'In ChatGPT, choose "Work" and send the prefilled message.')}</li>
          <li>{t('打开 ChatGPT 回复里的链接，确认后点“回到 SaySo 完成连接”。', 'Open the link in ChatGPT\'s reply, confirm, then tap "Return to SaySo to connect".')}</li>
        </ol>
      </section>
      <section id="devices" style={sectionStyle}>
        <h2 style={sectionHeadingStyle}>{t("你的 iPhone", "Your iPhone")}</h2>
        {removed && <p role="status">{t("已移除。", "Removed.")}</p>}
        {unavailable ? (
          <p>{t("页面暂时打不开，请稍后再试。", "This page can't load right now. Try again in a moment.")}</p>
        ) : devices.length ? (
          devices.map(device => (
            <div key={device.id} className="device-row">
              <strong>{device.name}</strong>
              <p>{device.status}</p>
              {device.token && (
                <details className="device-removal">
                  <summary>{t("移除", "Remove")}</summary>
                  <p>{t(
                    "要移除这台 iPhone 吗？移除后它就不能再用这个服务，保存的屏幕画面也会被删除。如果你还在这台手机上用 SaySo，需要重新连接。",
                    "Remove this iPhone? It will no longer be able to use this service, and its saved screen images will be deleted. If you still use SaySo on it, you'll need to connect it again.",
                  )}</p>
                  <div className="device-removal-actions">
                    <form method="post" action="/devices/remove">
                      <input type="hidden" name="device" value={device.id} />
                      <input type="hidden" name="token" value={device.token} />
                      <button type="submit">{t("移除", "Remove")}</button>
                    </form>
                    <form method="get" action="/#devices">
                      <button type="submit">{t("取消", "Cancel")}</button>
                    </form>
                  </div>
                </details>
              )}
            </div>
          ))
        ) : (
          <p>{t("还没有连接 iPhone，请从 SaySo App 开始。", "No iPhone connected yet. Start from the SaySo app.")}</p>
        )}
      </section>
      <aside style={{
        background: "var(--secondary)",
        color: "var(--secondary-foreground)",
        padding: "1.25rem",
        marginTop: "1.75rem",
        borderRadius: "0.75rem",
      }}>
        {t(
          '要让 ChatGPT 停止帮你点，在 SaySo 里点“停止帮你点”；要停止共享屏幕，点“结束共享”。ChatGPT 正在等你批准时也一样有效。',
          'To stop ChatGPT from tapping, tap "Stop tapping" in SaySo. To stop sharing your screen, tap "End sharing". Both work even while ChatGPT is waiting for your approval.',
        )}
      </aside>
    </main>
  );
}
