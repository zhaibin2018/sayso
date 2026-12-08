"""Offline checks for the installation instructions in the 0.13.310 bundle."""
from pathlib import Path
import re
import unittest

INSTALL = Path(__file__).with_name("INSTALL.md").read_text(encoding="utf-8")
SECTIONS = dict(re.findall(r"(?ms)^## ([1-7])\. [^\n]+\n(.*?)(?=^## |\Z)", INSTALL))


class InstallGuideTests(unittest.TestCase):
    def assert_exact_bullets(self, section, *messages):
        for message in messages:
            self.assertIn(f"\n- {message}\n", SECTIONS[section])

    def test_two_plugin_checks_and_skill_readback_before_overlay(self):
        section = SECTIONS["4"]
        overlay = section.index("Overlay all ten packaged skill directories")
        steps = (
            "check once after creating the Site whether the plugin tools can see this Site's canonical plugin",
            "If visible, install all ten skills immediately.",
            "If unavailable, continue deployment, migrations and configuration.",
            "Check once more before giving the §6 confirmation link and install the skills if the plugin is visible.",
            "Between the two checks, do not idle, repeatedly search or recreate the plugin.",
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
        self.assertIn("skill installation is incomplete. Tell the user as directed in §7.", SECTIONS["6"])

    def test_missing_skill_reply_is_exact_and_precedes_the_closing_lines(self):
        section = SECTIONS["7"]
        self.assertNotIn("定期清理未完成", section)
        self.assertNotIn("定期清理还没设好", section)
        self.assertIn("平台介绍/图标未核实等限制 **先说**", section)
        warning = section.index("在给确认链接的同一条回复里，在结束语前")
        closing = section.index("\n服务已装好。点下面的链接")
        self.assert_exact_bullets(
            "7",
            "SaySo 的技能还没装好，没有它们 ChatGPT 用起来会不准。"
            "连上手机后，回到这个工作对话发送：请把 SaySo 的技能装进我的 SaySo 插件。",
            "SaySo's skills aren't installed yet, and ChatGPT won't work reliably without them. "
            "After connecting your phone, come back to this Work conversation and send: "
            "Please install the SaySo skills into my SaySo plugin.",
        )
        self.assertLess(warning, section.index("\n- SaySo 的技能还没装好"))
        self.assertLess(section.index("\n- SaySo's skills aren't installed yet"), closing)
        self.assertIn(
            "不要对用户说 “plugin activation pending”、“插件启用待完成”、“scheduled cleanup pending” 或类似的话。",
            section,
        )

    def test_repair_uses_existing_plugin_readback_and_exact_bilingual_messages(self):
        section = SECTIONS["6"]
        self.assertLess(section.index("**如果已经装过"), section.index("**补装 SaySo 技能"))
        self.assert_exact_bullets(
            "6",
            "请把 SaySo 的技能装进我的 SaySo 插件。",
            "Please install the SaySo skills into my SaySo plugin.",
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


if __name__ == "__main__":
    unittest.main()

