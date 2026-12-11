"""Offline checks for the installation guide and control skills in the bundle."""
from hashlib import sha256
from pathlib import Path
import re
import unittest

INSTALL = Path(__file__).with_name("INSTALL.md").read_text(encoding="utf-8")
SECTIONS = dict(re.findall(r"(?ms)^## ([0-7])\. [^\n]+\n(.*?)(?=^## |\Z)", INSTALL))
REPAIR_ZH = "请把 SaySo 的技能装进我的 SaySo 插件。"
REPAIR_EN = "Please install the SaySo skills into my SaySo plugin."
CONTROL = Path(__file__).parent / "plugins/sayso/skills/sayso-control"
UPDATE_FORMAT_ZH = "更新已有 SaySo 时，改用下面的“更新成功”格式。"
UPDATE_FORMAT_EN = "For an update to an existing SaySo, use “Update succeeded” below instead."


class InstallGuideTests(unittest.TestCase):
    def test_section_six_line_by_line_handoff(self):
        self.assertIn('When handing off a verified fresh-install confirmation link, reply in the §0 format. 发出前逐行核对这条回复：技能没有全部读回核实时，必须依次有 §0 的“技能未核实”两行（补装那句单独一行）、“复制那句话”提示、固定结束语、确认链接，链接是最后一行；少一行就补上再发。 Before sending, check the reply line by line: when the skills are not all verified on readback, it must contain, in order, both §0 “Skills not verified” lines (the repair request on its own line), the “Copy the message” tip, the closing line and the confirmation link, with the link last. Add any missing line before sending.', SECTIONS["6"])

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
            "If the plugin appears with enough time left, install all ten skills immediately and read them back before minute 9 and before giving the verified link.",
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

    def test_write_tool_check_is_the_first_action_for_fresh_installs(self):
        intro = SECTIONS["1"].strip().split("\n\n")
        self.assertTrue(intro[0].startswith("**新装的第一个动作 / First action for a fresh installation.**"))
        self.assertIn("做任何其他事、读其余说明之前，先检查本对话", intro[0])
        self.assertIn("Before taking any other action or reading the rest of this guide", intro[0])
        self.assertTrue(intro[1].startswith("**缺少写入工具 / Write tool missing.**"))
        self.assertIn("立即出示", intro[1])
        self.assertIn("Immediately present the connection card", intro[1])

    def test_preflight_requires_openai_write_capability(self):
        preflight = SECTIONS["1"].strip().split("\n\n", 1)[0]
        self.assertIn("Plugin Creator（By OpenAI）写入工具", preflight)
        self.assertIn("修改已有插件及添加技能的 `update-plugin` 能力。能搜索或列出插件不算。", preflight)
        self.assertIn("Plugin Creator write tool (By OpenAI) with `update-plugin` capability", preflight)
        self.assertIn("to modify an existing plugin and add skills. Search or list access alone does not qualify.", preflight)

    def test_connection_prompt_is_exact_and_install_resumes_automatically(self):
        missing = SECTIONS["1"].split("**缺少写入工具", 1)[1].split("**用户选 Not now", 1)[0]
        self.assertIn("自动继续本次安装并阅读其余说明，无需用户再发消息。", missing)
        self.assertIn("resume this installation automatically and read the rest of the guide without waiting for another message.", missing)
        self.assertEqual(missing.strip().split("\n\n")[-1].splitlines(), [
            "- 安装 SaySo 需要先连接 OpenAI 的 Plugin Creator（认准“By OpenAI”）。请点下面的 Connect，连好后我会自动继续。",
            "- To install SaySo, first connect OpenAI’s Plugin Creator (look for “By OpenAI”). Tap Connect below and I’ll continue automatically.",
        ])

    def test_skill_write_and_readback_fit_before_minute_nine(self):
        timing = SECTIONS["1"].split("**按剩余时间决定先后", 1)[1].split("\n\n", 1)[0]
        self.assertIn("For a fresh installation with a phone request and an available write tool", timing)
        self.assertIn("from the phone request’s `created_at`", timing)
        self.assertIn("10-minute handoff deadline", timing)
        self.assertIn("在第 9 分钟前装好并读回全部 10 个技能", timing)
        self.assertIn("set up the Site, install and read back all ten skills before minute 9", timing)
        self.assertIn("hand off the confirmation link first, with the §0 skill repair instructions", timing)
        self.assertIn("Finish installing and reading back all ten skills before minute 9", SECTIONS["4"])
        self.assertIn("recheck the time remaining before each wait or write", SECTIONS["4"])

    def test_missing_write_tool_and_missing_plugin_take_separate_branches(self):
        missing, visible = SECTIONS["4"].split("**插件暂时看不到 / Plugin temporarily not visible.**", 1)
        self.assertTrue(missing.strip().startswith("**写入工具缺失 / Write tool missing.**"))
        self.assertIn("Otherwise, follow §1 and immediately ask the user to connect", missing)
        self.assertIn("Skip plugin polling in this branch.", missing)
        self.assertNotIn("check the plugin list up to three more times", missing)
        self.assertTrue(visible.strip().startswith("仅在写入工具可用时走本支。"))
        self.assertIn("Use this branch only when the write tool is available.", visible)
        self.assertIn("check the plugin list up to three more times", visible)

    def test_declining_connection_still_installs_the_service_and_offers_repair(self):
        declined = SECTIONS["1"].split("**用户选 Not now / User chooses Not now.**", 1)[1].split("\n\n", 1)[0]
        self.assertIn("继续安装服务，本次安装跳过技能写入", declined)
        self.assertIn("Continue installing the service and skip skill writes for this installation.", declined)
        self.assertIn("Give the §0 repair instructions when handing off the verified confirmation link.", declined)
        self.assertIn("if the user already chose Not now", SECTIONS["4"])

    def test_copy_message_tip_is_exact_and_follows_each_repair_request(self):
        section = SECTIONS["0"]
        missing, closing = section.split("**固定结束语 / Closing line**", 1)
        self.assertIn("Then copy the matching “Copy the message” tip verbatim.", missing)
        for repair, tip in (
            (REPAIR_ZH, "也可以在 SaySo 首页或 设置 › 服务连接 点“复制那句话”，再回到这个“工作”对话粘贴发送。"),
            (REPAIR_EN, "You can also tap “Copy the message” on the SaySo home screen or in Settings › Service connection, then paste it here in this Work conversation."),
        ):
            self.assertIn(f"\n{repair}\n```\n\n{tip}\n\n", missing)
            self.assertNotIn(tip, closing)

    def test_existing_phone_pairing_skips_plugin_creator_preflight(self):
        preflight, rest = SECTIONS["1"].strip().split("\n\n", 1)
        self.assertIn("已装 SaySo、只是连接手机时，跳过此检查，直接走下文的 `create_pairing_link` 分支。", preflight)
        self.assertIn("skip this check and use the `create_pairing_link` branch below.", preflight)
        existing_pairing = rest.split("先辨别用户", 1)[1].split("\n\n", 1)[0]
        self.assertIn("直接把返回的连接链接给用户", existing_pairing)
        self.assertNotRegex(existing_pairing, r"Plugin Creator|Not now|update-plugin")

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

    def test_update_final_reply_has_exact_bilingual_copy(self):
        section = SECTIONS["0"]
        heading = "**更新成功 / Update succeeded**"
        repair_heading = "**技能未核实 / Skills not verified**"
        self.assertEqual(section.count(heading), 1)
        instructions, block = section.split(heading, 1)
        update_copy, _ = block.split(repair_heading, 1)
        opening = instructions.strip().split("\n\n", 1)[0]
        self.assertIn("按这个顺序回复。" + UPDATE_FORMAT_ZH + " Use this format", opening)
        self.assertIn("verified §6 confirmation link. " + UPDATE_FORMAT_EN + " Reply only", opening)
        self.assertIn("照抄下面的“技能未核实”两行和“复制那句话”提示", update_copy)
        self.assertIn("copy the “Skills not verified” lines and the “Copy the message” tip below verbatim", update_copy)
        self.assertNotIn("上面的", update_copy)
        self.assertNotIn("above", update_copy)
        self.assertIn("replacing <version> with the read-back runtime version. Do not add a confirmation link.", update_copy)
        self.assertIn("\nSaySo 服务已更新到 <版本>，技能也已更新。手机上的连接和数据都保留着，不用重新连接。"
                      "开始用之前，建议新开一个 ChatGPT 对话。\n", update_copy)
        self.assertIn("\nYour SaySo service is updated to <version>, and the skills are updated too. "
                      "Your phone connection and data stay as they are, so you don’t need to reconnect. "
                      "Before you start, open a new ChatGPT conversation.\n", update_copy)
        self.assertIn("For a service-only update, use the same fixed sentence if readback confirms "
                      "all ten skills and their relative references match the current release.", update_copy)

    def test_fresh_install_final_reply_is_preserved_verbatim(self):
        guide = Path(__file__).with_name("INSTALL.md").read_bytes()
        section = guide[guide.index(b"## 0. "):guide.index(b"## 1. ")]
        update_start = section.index("**更新成功 / Update succeeded**".encode("utf-8"))
        update_end = section.index("**技能未核实 / Skills not verified**".encode("utf-8"))
        fresh_section = section[:update_start] + section[update_end:]
        for update_direction in (UPDATE_FORMAT_ZH, " " + UPDATE_FORMAT_EN):
            addition = update_direction.encode("utf-8")
            self.assertEqual(fresh_section.count(addition), 1)
            fresh_section = fresh_section.replace(addition, b"", 1)
        # Frozen byte digest of the D346 fresh-install §0, including repair tips and line breaks.
        self.assertEqual(sha256(fresh_section).hexdigest(),
                         "76365860e5d8f4732bd7bd7c07a937a1043b783a00a3b69cd5bd711446116963")

    def test_successful_update_handoff_uses_section_zero(self):
        section = SECTIONS["6"]
        self.assertIn(
            '更新成功时按第 0 节"更新成功"格式回复。 For a successful update, use the §0 “Update succeeded” format.',
            section,
        )

    def test_update_completion_keeps_internal_state_private(self):
        section = SECTIONS["7"]
        self.assertIn(
            "Keep internal activation and verification wording out of user replies in either language.\n\n"
            "更新与新装一样：不对用户提迁移、数据库列或触发器、测试数量、散列、运行时 ID、定期清理或 maintenance owner、"
            "Live Voice 或“未测试 iPhone 控制”等内部状态，这些只写私有记录。 For updates as well as fresh installs, "
            "keep migrations, database columns or triggers, test counts, hashes, runtime IDs, scheduled cleanup "
            "or maintenance owner, Live Voice, and “iPhone controls not tested” out of user replies; record them privately.",
            section,
        )

    def test_optional_maintenance_is_not_reported_as_incomplete(self):
        self.assertTrue(SECTIONS["5"].strip().endswith(
            "本节是备用方案；未配置定期清理属正常，不算未完成，不向用户报告。 This section is a fallback; "
            "having no scheduled cleanup configured is normal, not an unfinished step, and is not reported to the user."
        ))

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
        banned_wording = next(line for line in section.splitlines() if line.startswith("不要对用户说"))
        for wording in (
            "plugin activation pending",
            "插件启用待完成",
            "Live Voice activation is unverified",
            "语音激活未核实",
            "scheduled cleanup pending",
        ):
            self.assertIn(f"“{wording}”", banned_wording)
        self.assertIn("语音验证状态只留在私有记录。", banned_wording)

    def test_skill_readback_alone_does_not_verify_live_voice(self):
        self.assertIn(
            "Confirm the skills work in Live Voice independently before claiming they work there.",
            SECTIONS["4"],
        )
        self.assertIn("Keep Live Voice verification status in the private log", SECTIONS["4"])

    def test_skills_installed_reply_is_exact_and_gated_on_readback(self):
        self.assert_exact_bullets(
            "7",
            "技能已装好。开始用之前，建议新开一个 ChatGPT 对话。",
            "The skills are installed. Before you start, open a new ChatGPT conversation.",
        )
        self.assertIn("only after verifying all ten skills and their relative references on readback", SECTIONS["7"])
        self.assertIn(
            "If readback verifies all ten skills and their relative references, "
            "use only the matching fixed sentence in §7 before the closing line.",
            SECTIONS["0"],
        )
        self.assertIn("put the verified confirmation link on the next line. End the reply with the link.", SECTIONS["0"])

    def test_details_icon_asset_is_verified_separately_from_platform_readback(self):
        section = SECTIONS["4"]
        self.assertIn("`PRESENTATION.json` identifies the reviewed `assets/sayso-icon.png`", section)
        self.assertIn("include the asset in `manifest.json` and verify its byte count and SHA-256 against both files", section)
        self.assertIn("use its documented icon field and the verified packaged PNG", section)
        self.assertIn("Read back the saved icon on that same target before reporting it as set.", section)
        self.assertIn("A package manifest or a website favicon cannot verify what ChatGPT displays.", section)

    def test_sites_icon_limit_keeps_installation_and_details_check(self):
        section = SECTIONS["4"]
        self.assertIn("Sites provisioning and metadata tools expose no icon field", section)
        self.assertIn("Plugin Creator `update_plugin` must preserve presentation and assets on this App-backed plugin", section)
        self.assertIn("Skip icon writes on this path, including edits to `logo` or `composerIcon` in the skill overlay.", section)
        self.assertIn("If the icon field is unavailable or readback cannot confirm the icon, continue the installation", section)
        self.assertIn("插件图标以平台显示为准，请打开插件详情核对。", section)
        self.assertIn("The platform controls the displayed icon. Please open the plugin details to check it.", section)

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
        )
        self.assertIn(
            "After successful readback, reply with only the matching fixed skills-installed sentence in §7.",
            section,
        )
        self.assertIn("找到当前账号已有的 SaySo Site 及其 canonical 插件", section)
        self.assertIn("按 §4 安装全部 10 个技能，并读回核对 10 个名字和相对引用", section)
        self.assertIn("不重新部署、不动服务、不建新插件、不生成连接。", section)
        self.assertIn("失败时如实说哪一步失败。", section)

    def test_repair_connection_card_and_decline_copy(self):
        repair = SECTIONS["6"].split("**补装 SaySo 技能", 1)[1]
        for paragraph in (
            '补装时先检查写入工具。缺少就立即出示 OpenAI 的 Plugin Creator 连接卡，逐字用下面的提示，不管本对话之前是否选过 Not now。用户点 Connect 后，自动继续本次补装，不需要用户再发消息；不新建站点、不重新部署。用户选 Not now，只逐字回复下面的“暂不补装”句。补装分支从不回复 §0 的补装说明。',
            '提示：“装 SaySo 技能需要先连接 OpenAI 的 Plugin Creator（认准“By OpenAI”）。请点下面的 Connect，连好后我会自动继续。”',
            '暂不补装：“没有连接 Plugin Creator，技能就装不上。想装的时候，在这个对话里再发一次那句话。”',
            'When installing missing skills, first check for the write tool. If it is missing, immediately present the connection card for OpenAI’s Plugin Creator and use the exact wording below, even if the user chose Not now earlier in this conversation. After the user taps Connect, continue this skill repair automatically without waiting for another message; do not create a Site or redeploy. If the user chooses Not now, reply only with the “Not now” sentence below. The repair branch never replies with the §0 repair instructions.',
            'Prompt: “To add the SaySo skills, first connect OpenAI’s Plugin Creator (look for “By OpenAI”). Tap Connect below and I’ll continue automatically.”',
            'Not now: “The skills can’t be added without Plugin Creator. When you’re ready, send the same message again in this chat.”',
        ):
            self.assertIn(paragraph, repair)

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
