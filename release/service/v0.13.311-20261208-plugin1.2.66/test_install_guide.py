"""Offline checks for the installation guide and control skills in the bundle."""
from pathlib import Path
import re
import unittest

INSTALL = Path(__file__).with_name("INSTALL.md").read_text(encoding="utf-8")
SECTIONS = dict(re.findall(r"(?ms)^## ([0-7])\. [^\n]+\n(.*?)(?=^## |\Z)", INSTALL))
REPAIR_ZH = "请把 SaySo 的技能装进我的 SaySo 插件。"
REPAIR_EN = "Please install the SaySo skills into my SaySo plugin."
CONTROL = Path(__file__).parent / "plugins/sayso/skills/sayso-control"


class InstallGuideTests(unittest.TestCase):
    def assert_exact_bullets(self, section, *messages):
        for message in messages:
            self.assertIn(f"\n- {message}\n", SECTIONS[section])

    def test_bounded_plugin_checks_and_skill_readback_before_overlay(self):
        section = SECTIONS["4"]
        overlay = section.index("Overlay all ten packaged skill directories")
        steps = (
            "check once after creating the Site whether the plugin tools can see this Site's canonical plugin",
            "If visible, install all ten skills immediately.",
            "If unavailable, continue deployment, migrations and configuration.",
            "After deployment and readback complete, if the plugin is still unavailable, "
            "check the plugin list up to three more times, interleaving the checks with readback and the self-check.",
            "Leave at least about 60 seconds between checks; terminal waits are allowed.",
            "Do not recreate the plugin, redeploy or run other probes while waiting.",
            "Stop checking by minute 9 after the phone request's `created_at`.",
            "If the plugin appears, install all ten skills immediately and read them back before giving the verified link, within the deadline below.",
            "If it is still unavailable, stop waiting and give the verified link with the §0 missing-skills message.",
            "Skills are required for a complete installation.",
            "all ten skill names are present and their relative references resolve",
        )
        positions = [section.index(step, 0, overlay) for step in steps]
        self.assertEqual(positions, sorted(positions))

    def test_confirmation_deadline_uses_phone_created_at_even_without_skills(self):
        self.assertIn(
            "no later than 10 minutes after the phone request's `created_at`, "
            "regardless of skill installation, so the user has at least 5 minutes to open it.",
            SECTIONS["4"],
        )

    def test_cleanup_reply_is_exact_and_state_stays_private(self):
        self.assertIn("安装结束语不提定期清理，清理状态只写私有记录。用户主动问起时", SECTIONS["5"])
        self.assert_exact_bullets(
            "5",
            "目前在你使用 SaySo 时会顺带清理过期数据；长时间不用时，暂时不能保证按时清理。",
            "Right now SaySo cleans up expired data while you use it; if you don't use it for a long time, "
            "cleanup on schedule isn't guaranteed yet.",
        )

    def test_conversation_availability_does_not_excuse_missing_skills(self):
        self.assertNotIn("record its activation/self-check as pending", INSTALL)
        self.assertIn(
            "If the new plugin cannot yet be called in this conversation, "
            "follow the verified confirmation or recovery branch below on schedule.",
            SECTIONS["6"],
        )
        self.assertIn("interleave the bounded post-deployment plugin list checks in §4", SECTIONS["6"])
        self.assertIn(
            "skill installation is incomplete. When handing off a verified fresh-install confirmation link, "
            "reply in the §0 format.",
            SECTIONS["6"],
        )

    def test_missing_skill_reply_is_exact_and_precedes_the_closing_lines(self):
        section = SECTIONS["0"]
        self.assertLess(INSTALL.index("## 0. 最后一条回复 / Final reply"), INSTALL.index("## 1. "))
        self.assertIn("Use this format only after a successful fresh installation", section)
        self.assertIn("End the reply with the link.", section)
        self.assertNotIn("过期", section)
        self.assertNotIn("expiry", section)
        self.assertNotIn("Allow all actions", section)
        self.assertNotIn("Allow all actions", SECTIONS["4"])
        messages = (
            'SaySo 的技能还没装好，没有它们 ChatGPT 用起来会不准。'
            '连上手机后，回到这个“工作”对话发送下面这句：',
            "SaySo's skills aren't installed yet, and ChatGPT won't work reliably without them. "
            "After connecting your phone, come back to this Work conversation and send:",
        )
        closing = (
            "服务已装好。点下面的链接，在这台 iPhone 上确认连接。",
            "Your service is installed. Tap the link below to confirm the connection on this iPhone.",
        )
        repair_lines = SECTIONS["6"].split("**补装 SaySo 技能", 1)[1].splitlines()
        for message, repair, ending in zip(messages, (REPAIR_ZH, REPAIR_EN), closing):
            block = f"```text\n{message}\n{repair}\n```"
            self.assertIn(f"- {repair}", repair_lines)
            self.assertLess(section.index(block), section.index(f"\n{ending}\n"))
            self.assertEqual(INSTALL.count(ending), 1)
        self.assertIn("按第 0 节的格式回复", SECTIONS["6"])
        self.assertIn("verified §6 confirmation link", SECTIONS["7"])

    def test_final_reply_format_does_not_apply_to_existing_or_continuing_installations(self):
        branches = (
            SECTIONS["1"].split("先辨别用户", 1)[1].split("\n\n", 1)[0],
            SECTIONS["6"].split("**如果已经装过", 1)[1].split("**补装 SaySo 技能", 1)[0],
            SECTIONS["7"].split("**已安装但需继续时**", 1)[1],
        )
        self.assertIn("create_pairing_link", branches[0])
        self.assertIn("create_pairing_link", branches[1])
        self.assertIn("available in about 2 minutes", branches[2])
        for branch in branches:
            self.assertNotRegex(branch, r"第 ?0 节|§0")

    def test_completion_keeps_cleanup_private_and_reports_actual_state(self):
        section = SECTIONS["7"]
        self.assertNotIn("定期清理未完成", section)
        self.assertNotIn("定期清理还没设好", section)
        self.assertIn("平台介绍/图标未核实等限制 **先说**", section)
        self.assertIn("失败时如实说失败，不能套用“服务已装好”。", section)
        self.assertIn(
            "不要对用户说 “plugin activation pending”、“插件启用待完成”、“scheduled cleanup pending” 或类似的话。",
            section,
        )

    def test_access_credential_readback_precedes_exact_consent_question(self):
        section = SECTIONS["3"]
        self.assertLess(section.index("必须先用 `get_site` 和环境读取工具"), section.index("才按用户语言逐字询问"))
        self.assertIn("读到有就直接复用，不询问用户。", section)
        self.assertIn("Ask only after those checks confirm that no usable access credential is available.", section)
        self.assert_exact_bullets(
            "3",
            "这个访问凭证让手机上的 SaySo 能连到你的私人服务，不能代替你的账号身份。现在缺少可用的凭证，是否同意生成一个？",
            "This access credential lets SaySo on your iPhone reach your private service. "
            "It can't act as your account. There isn't a usable one yet. May I generate one?",
        )

    def test_site_without_plugin_is_guarded_and_uses_exact_replies(self):
        section = SECTIONS["1"]
        self.assertLess(section.index("**有 SaySo 站点、没有对应插件"), section.index("- 有同名："))
        self.assertIn("插件列表读取成功、账号里所有 SaySo 站点都没有对应插件", section)
        self.assertIn("最近约 15 分钟内部署的站点不触发下面的文案，改用 §7 的“已安装但需继续”固定句。", section)
        self.assertIn("只有用户自己的插件列表里存在对应插件、只是本对话不能调用时", section)
        self.assertIn("按下文名字被占用的规则请用户选择新名字，再走新装。不删除、不改动旧站点。", section)
        self.assert_exact_bullets(
            "1",
            '我找到了 SaySo 站点 {名称}，但没找到它的插件。如果你刚删除了这个站点，请等几分钟，确认它已经不在 ChatGPT '
            '的站点列表里，再回到 SaySo 点“重新开始”。如果你没有删除它，回复“再装一个”，我会再装一个新的 SaySo 服务。',
            'I found the SaySo site {name}, but not its plugin. If you just deleted this site, wait a few minutes '
            'until it\'s no longer in your ChatGPT sites list, then go back to SaySo and tap "Start again". '
            'If you didn\'t delete it, reply "Install another" and I\'ll install a new SaySo service.',
        )

    def test_confirmation_rows_use_home_screen_status(self):
        rows = [line for line in SECTIONS["7"].splitlines()
                if line.startswith(("| 已兑换 /", "| 已发包或已消费，原机未收到 /"))]
        self.assertEqual(len(rows), 2)
        for row in rows:
            self.assertIn('SaySo 首页', row)
            self.assertIn('“SaySo 服务：已连接”', row)
            self.assertIn("SaySo's home screen", row)
            self.assertIn('"SaySo service: Connected"', row)

    def test_repair_uses_existing_plugin_readback_and_exact_bilingual_messages(self):
        section = SECTIONS["6"]
        self.assertLess(section.index("**如果已经装过"), section.index("**补装 SaySo 技能"))
        self.assert_exact_bullets(
            "6",
            REPAIR_ZH,
            REPAIR_EN,
            "SaySo 的技能已装好。",
            "SaySo's skills are installed.",
        )
        self.assertIn("找到当前账号已有的 SaySo Site 及其 canonical 插件", section)
        self.assertIn("按 §4 安装全部 10 个技能，并读回核对 10 个名字和相对引用", section)
        self.assertIn("不重新部署、不动服务、不建新插件、不生成连接。", section)
        self.assertIn("失败时如实说哪一步失败。", section)

    def test_repair_asks_user_to_choose_between_multiple_sites(self):
        repair = SECTIONS["6"].split("**补装 SaySo 技能", 1)[1]
        self.assertIn(
            "找到当前账号已有的 SaySo Site 及其 canonical 插件。"
            "如果有不止一个 SaySo Site，列出站点名称，请用户选一个，不要猜。",
            repair,
        )
        self.assertIn(
            "Find the existing SaySo Site and its canonical plugin in this account. "
            "If there is more than one SaySo Site, list their names and ask the user to choose one. Do not guess.",
            repair,
        )


class ControlSkillTests(unittest.TestCase):
    def test_completion_requires_tool_result_and_after_image(self):
        workflows = (CONTROL / "references/workflows.md").read_text(encoding="utf-8")
        intro = workflows.split("## Observe and act", 1)[0]
        self.assertIn(
            'Say an action is done only after a tool call returned and you viewed its after-image. '
            'Before that, use only the existing acknowledgement; never say "It\'s open" or "Done".',
            intro,
        )
        self.assertIn('只有工具调用返回、并看过操作后的画面，才能说做完。在那之前只用已有的确认句，不说"已打开""好了"。', intro)
        skill = (CONTROL / "SKILL.md").read_text(encoding="utf-8")
        rule_five = next(line for line in skill.splitlines() if line.startswith("5. "))
        self.assertIn("Follow the completion rule in [shared execution rules](references/workflows.md).", rule_five)

    def test_input_denial_uses_the_observed_reason_before_the_reply_table(self):
        workflows = (CONTROL / "references/workflows.md").read_text(encoding="utf-8")
        replies = workflows.split("## Common replies", 1)[1]
        instruction = (
            'When a tool rejects input, choose the row based on the reason in its result. '
            'If tapping is off or has been stopped, use the "Tapping not enabled" row. '
            'Do not ask the user to check screen sharing in that case. '
            "Say it once. Don't retry, and don't ask the user to allow tapping again unless they ask for another action.\n"
            '只说一次，不重试；用户没有再提新的操作，就不再请他去允许帮你点。'
        )
        self.assertLess(replies.index(instruction), replies.index("| Situation | English |"))
        self.assertIn("| Tapping not enabled | It can see your screen. To let it tap for you, tap Allow tapping. |", replies)


if __name__ == "__main__":
    unittest.main()
