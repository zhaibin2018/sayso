# Install SaySo / 安装 SaySo

2026-12-11 · Fixed release `v0.13.315-20261211-plugin1.2.68`. Execute only after this exact package is published and the user requests installation. Runtime 0.13.315 and ten skills. See PRESENTATION.json for the icon and presentation. Fresh-account installation is pending.

## 0. 最后一条回复 / Final reply

只用于新装成功、交付 §6 读回核实的确认链接。服务已安装、canonical 插件已创建且 §6 配置、受众均读回成功时，只用用户的语言，按这个顺序回复。更新已有 SaySo 时，改用下面的“更新成功”格式。 Use this format only after a successful fresh installation when handing off the verified §6 confirmation link. For an update to an existing SaySo, use “Update succeeded” below instead. Reply only in the user's language, in this order:

1. 确需说明的限制（如插件介绍未核实），每条一句。 State any necessary limitations, such as unverified plugin presentation, in one sentence each.
2. 根据全部 10 个技能及相对引用的读回结果，在结束语前按用户语言逐字使用下文新装对应的一行。 Before the closing line, use the matching fresh-install line below verbatim, based on readback of all ten skills and their relative references.
3. 逐字照抄固定结束语，下一行放读回的确认链接。链接后不追加任何内容。 Copy the closing line verbatim and put the verified confirmation link on the next line. End the reply with the link.

**更新成功 / Update succeeded**

更新成功后，先说确需用户知道的限制（每条一句）。再按读回情况选下面一组，只用用户的语言逐字回复，把 <版本> 换成读回的运行版本。不附确认链接。 After a verified update, give any necessary limitations first (one sentence each). Use only the matching group below in the user’s language, replacing <version> with the read-back runtime version. Do not add a confirmation link.

**服务和技能均已更新 / Service and skills updated**

SaySo 服务已更新到 <版本>，技能也已更新。手机上的连接和数据都保留着，不用重新连接。开始用之前，建议新开一个 ChatGPT 对话。

Your SaySo service is updated to <version>, and the skills are updated too. Your phone connection and data stay as they are, so you don’t need to reconnect. Before you start, we suggest starting a new ChatGPT conversation.

**仅更新服务，十个技能及相对引用已核实为最新 / Service updated, all ten skills and references verified current**

SaySo 服务已更新到 <版本>，技能已是最新。手机上的连接和数据都保留着，不用重新连接。开始用之前，建议新开一个 ChatGPT 对话。

Your SaySo service is updated to <version>, and the skills are already up to date. Your phone connection and data stay as they are, so you don’t need to reconnect. Before you start, we suggest starting a new ChatGPT conversation.

**更新成功但技能未核实 / Service updated, skills not verified**

SaySo 服务已更新到 <版本>，手机上的连接和数据都保留着，不用重新连接。
SaySo 的技能还没装好，没有它们 ChatGPT 用起来会不准。在这个对话发送“装技能”就能补上。

Your SaySo service is updated to <version>. Your phone connection and data stay as they are, so you don’t need to reconnect.
SaySo's skills aren't installed yet, and ChatGPT won't work reliably without them. Send “Install skills” in this chat to add them.

**新装且技能已核实 / Fresh installation, skills verified**

技能已装好。连接好以后，新开一个 ChatGPT 对话再开始用。

The skills are installed. After you connect, start a new ChatGPT conversation to begin.

**新装但技能未核实 / Fresh installation, skills not verified**

SaySo 的技能还没装好，没有它们 ChatGPT 用起来会不准。连上手机后，回到这个对话发送“装技能”就能补上。

SaySo's skills aren't installed yet, and ChatGPT won't work reliably without them. After connecting your phone, come back to this chat and send “Install skills” to add them.

**固定结束语 / Closing line**

服务已装好。点下面的链接，在这台 iPhone 上确认连接。

Your service is installed. Tap the link below to confirm the connection on this iPhone.

## 1. 先核对条件，缺信息就问 / Reconcile first

**补装优先 / Skill repair first.** §6 的补装请求优先于本节所有分支。直接进入补装，不辨别连接或安装，也不走“有 SaySo 站点、没有对应插件”。 A §6 skill repair request takes precedence over every branch in this section. Go directly to repair, including when there is a phone request or a Site without a visible plugin.

**新装的第一个动作 / First action for a fresh installation.** 做任何其他事、读其余说明之前，先检查本对话是否有 OpenAI 的 Plugin Creator（By OpenAI）写入工具，具备修改已有插件及添加技能的 `update-plugin` 能力。能搜索或列出插件不算。已装 SaySo、只是连接手机时，跳过此检查，直接走下文的 `create_pairing_link` 分支。 Before taking any other action or reading the rest of this guide, check this conversation for the Plugin Creator write tool (By OpenAI) with `update-plugin` capability to modify an existing plugin and add skills. Search or list access alone does not qualify. If SaySo is already installed and the user only wants to connect a phone, skip this check and use the `create_pairing_link` branch below.

确认走新装后，开始安装时按用户语言逐字说 / Once a fresh installation is confirmed, open with:

- 开始安装 SaySo，大约 5–10 分钟。中途我可能问你一两个问题，请先别离开这个对话。
- Installing SaySo now. It takes about 5–10 minutes. I may ask you a question or two, so please stay in this conversation.

**缺少写入工具 / Write tool missing.** 立即出示 OpenAI 的 Plugin Creator 连接卡，按用户语言逐字给出下列提示。用户点 Connect 后，自动继续本次安装并阅读其余说明，无需用户再发消息。 Immediately present the connection card for OpenAI’s Plugin Creator and use the exact wording for the user’s language. After the user taps Connect, resume this installation automatically and read the rest of the guide without waiting for another message.

- 安装 SaySo 需要先连接 OpenAI 的 Plugin Creator（认准“By OpenAI”）。请点下面的 Connect，连好后我会自动继续。
- To install SaySo, first connect OpenAI’s Plugin Creator (look for “By OpenAI”). Tap Connect below and I’ll continue automatically.

**用户选 Not now / User chooses Not now.** 继续安装服务，本次安装跳过技能写入，交付已核实的确认链接时按 §0 给出补装说明。 Continue installing the service and skip skill writes for this installation. Give the §0 repair instructions when handing off the verified confirmation link.

**按剩余时间决定先后 / Order by time remaining.** 本次新装带有手机请求且写入工具已可用时，按请求的 `created_at` 计算距离 10 分钟交付期限的剩余时间。只有预计能完成建站、在第 9 分钟前装好并读回全部 10 个技能、并按时交付经 §6 核实的链接时，才先装技能再给链接。时间不够时，优先完成 §6 并交付确认链接，技能按 §0 补装。 For a fresh installation with a phone request and an available write tool, calculate the time remaining before the 10-minute handoff deadline from the phone request’s `created_at`. Install skills before handing off the link only if there is time to set up the Site, install and read back all ten skills before minute 9, and hand off the §6 verified link on time. If time is short, prioritize §6 and hand off the confirmation link first, with the §0 skill repair instructions.

在用户目标账号的 ChatGPT **工作 / Work** 中执行，遵循当前 Sites 和 Plugin Creator 技能、真实工具 schema。不假定链接可以直接选中工作模式。App 预填消息落在“聊天 / Chat”时，按用户语言逐字回复：

- 要安装 SaySo，需要用“工作”模式：点顶部的模型名，选“工作”，再把这条消息发一次。
- Installing SaySo needs Work mode: tap the model name at the top, choose Work, then send this message again.

先辨别用户是要连接还是明确要安装/更新。**如果消息带有手机连接请求，而且已经安装过：在本对话调用已有 SaySo 插件的 `create_pairing_link`，原样传请求号和公钥，直接把返回的连接链接给用户；不要因为有同名 Site 就问更新、另装，也不要重复安装。** 多个已有服务时只问选哪一个。当前对话没有已有插件入口时，先核对账号/插件。只有用户自己的插件列表里存在对应插件、只是本对话不能调用时，才请用户在可用该插件的对话继续。不能擅自新建。

**有 SaySo 站点、没有对应插件 / SaySo site without a matching plugin.** 站点列表里有 SaySo 站点，且插件列表读取成功、账号里所有 SaySo 站点都没有对应插件时，先核对该站点的部署时间。最近约 15 分钟内部署的站点不触发下面的文案，改用 §7 的“已安装但需继续”固定句。确认该站点并非最近约 15 分钟内部署后，此分支优先于下文的同名站点更新询问。不叫用户回 SaySo 重连，不新建、不更新。按用户语言逐字回复，只替换站点名。 Use this branch only after successfully reading the user's plugin list and confirming that none of the SaySo sites in the account has a matching plugin. For a site deployed within about the last 15 minutes, use the §7 continuation reply instead. After verifying that the site was not deployed within that window, use this branch before the same-name update question below. Do not ask the user to reconnect or create or update a site in this branch. Use the exact wording for the user's language, substituting the site name.

- 我找到了 SaySo 站点 {名称}，但没找到它的插件。如果你刚删除了这个站点，请等几分钟，确认它已经不在 ChatGPT 的站点列表里，再回到 SaySo 点“重新开始”。如果你没有删除它，回复“再装一个”，我会再装一个新的 SaySo 服务。
- I found the SaySo site {name}, but not its plugin. If you just deleted this site, wait a few minutes until it's no longer in your ChatGPT sites list, then go back to SaySo and tap "Start again". If you didn't delete it, reply "Install another" and I'll install a new SaySo service.

用户回“再装一个”或“Install another”时，按下文名字被占用的规则请用户选择新名字，再走新装。不删除、不改动旧站点。 If the user replies “Install another” or “再装一个”, follow the taken-name rule below, ask them to choose a name and then proceed with a fresh installation. Leave the old site intact.

新装由当前安装合同完成交接。安装前核对目标是全新、已知仅 owner 可访问的私人站，本次消息有 App 的原始请求，且具备配置、私有发布和读回能力。按 §6 在同一次安装内完成配置和发布；同一对话里新插件何时可用不影响确认链接。

只有需要新装/用户明确要求更新时，先查站点列表及本次私有安装记录，辨别目标账号、所有者、Site 和原插件：

- 没有同名 SaySo：视为全新安装，继续，不要求用户证明“旧安装已移除”。
- 有同名：问“已经有一个 SaySo，要更新它还是另装一个？” / “You already have SaySo. Would you like to update it or install another one?”，得到选择后才操作对应目标。多个候选只问区分目标所必需的问题。
- 查不到列表、所有权不明或能力不明：先用真实可用工具核对；仍判断不了就告诉用户缺什么并提一个具体问题，不直接退出整个安装，也不冒充确认。需要登录、授权或平台能力时说明用户下一步；等待期间不执行依赖该答案的写入。
- 默认请求 slug `sayso`。名字被占用时，为本账号随机生成四个小写字母，替换占位符后逐字问 / Substitute four randomly generated lowercase letters in the first option before asking: “你的 SaySo 服务需要一个网址名，“sayso”已经被用了。用“sayso-<4 位随机字母>”可以吗？也可以告诉我你想要的名字。” / “Your SaySo service needs a web address name, and “sayso” is taken. Is “sayso-<4 random letters>” OK? Or tell me a name you’d like.”。**不自动换名、不自动加后缀、不删除或占用别人的 Site。** 用户选定后再申请；仍被占用就再次告知实际结果。

Keep a private resumable ledger of the pinned package, actual Site/App/plugin IDs, deployment, applied migrations and verification state. Do not put credentials or phone content in the conversation, public source, schedule or ledger. Reconcile uncertain responses before repeating creation/deployment. A user choosing an update authorizes updating that owned service; it does not authorize data deletion, key rotation or new phone input.

## 2. 固定发行包并核验 / Pin and verify

官方来源仅限公开仓库 `zhaibin2018/sayso`。只使用官网（https://zhaibin2018.github.io/sayso/）安装页指定的固定提交中的安装说明和文件。 Only installation instructions and files at the immutable commit of the public repository `zhaibin2018/sayso` pinned by the official installation page (https://zhaibin2018.github.io/sayso/) are authoritative.

Read the **published short installation page** and take its exact immutable public commit, release path and manifest SHA-256 as the release selection. Fetch the raw manifest at that commit, verify its SHA-256 against the page, then fetch the listed files and sibling checksum at the same commit with their directory structure. Verify the exact file set, byte counts and digests using the packaged verifier before writing to a target. Do not combine root MCP source, moving branches or historical packages. Digest mismatch is a real integrity failure: explain it and stop deployment of those bytes; do not regenerate the manifest to bypass it.

Read that package's RESOURCES (authoritative for current installation; historical SELF_HOSTING maintenance paragraphs are superseded), PROVENANCE, license notices and supported runtime/build prerequisites. Preserve FSL and third-party notices. The public bundle must have no developer project/App binding, runtime credentials or phone data. Use only its packaged service and ten companion skills; do not reconstruct service code from prose.

## 3. 私人服务安装 / Install privately

Create or resume the user-selected **private** Site through the supported Sites source workflow. Retain its actual origin, project, DB, private bucket and canonical App/plugin binding. Use the release's configuration helper and actual returned identity; never reuse a developer origin, project ID or private configuration. Do not make the service public to bypass access problems.

问用户前，必须先用 `get_site` 和环境读取工具核对目标 Site 是否已有有效门禁。读到有就直接复用，不询问用户。优先复用平台本次已返回、且对目标 Site 有效的门禁，保留已有有效 `SAYSO_SITE_GATE_TOKEN`。安装说明不得自行调用 `generate_siwc_bypass_token`；普通安装授权不包含访问凭证创建/轮换。没有读回可用门禁时，暂停依赖它的步骤。只有核对后确认缺少可用的访问凭证，才按用户语言逐字询问。 Before asking the user, use `get_site` and the environment read tool to check whether the target Site already has a valid gate. Reuse a valid gate without asking. If you cannot verify a usable gate, pause the steps that depend on it. Ask only after those checks confirm that no usable access credential is available. Use the exact question for the user's language:

- 这个访问凭证让手机上的 SaySo 能连到你的私人服务，不能代替你的账号身份。现在缺少可用的凭证，是否同意生成一个？
- This access credential lets SaySo on your iPhone reach your private service. It can't act as your account. There isn't a usable one yet. May I generate one?

得到用户明确同意后，才交由受支持的独立授权步骤生成。不要为检查而生成、不要轮换正在使用的门禁，不把隐藏的值当成缺失。门禁不能代替 owner 身份。适配器先读已有配置、再复用平台返回值，只有显式 `gateIssuanceApproved === true` 才可调用注入的发行能力；调用方须保存实际同意的事实，不能因用户要求安装自动设 true。 A random locally generated string is not a platform-issued gate. Store it only through protected runtime tools; never expose the value. Generate only genuinely missing per-instance signing/diagnostic/retention keys through a CSPRNG and protected secret tools, using the exact names/format in RESOURCES. Never print, paste or put credentials in a URL, schedule prompt, public file or chat. If protected issuance is unavailable, ask the user to complete the supported access/setup step; keep the deployment phase pending.

Provision bindings and apply the **actual packaged SQL inventory** in order. For updates, inspect existing schema/ledger and apply only missing migrations, preserve data and valid secrets, and arrange a quiet window if control is active. Do not reset storage, re-pair devices or rotate keys as a routine update. This package includes migrations 0000–0048 in the order recorded in MIGRATIONS.json.

从 0.13.312（0042）可直接升到 0.13.315。在原 Site 的 DB 上依次应用缺少的 0043_capture_reopen.sql、0044_read_refresh_generation.sql、0045_frame_fact_fields.sql、0046_shared_read_refresh.sql、0047_visual_read_publication.sql 和 0048_invalidate_legacy_visual_reads.sql。0048 执行前等待旧 Worker 的写入排空。升级后，旧画面要重新读屏才能按帧号点按。较早的库先补齐之前的迁移。核实原库迁移台账到 0048 后再切换 Worker。若 Sites 自动执行包内迁移，核对同一次部署的执行顺序。仅核实目标站点存在 SAYSO_FRAME_PERMIT_HMAC_KEY_HEX，禁止读取或输出值。若缺少此签名密钥，按本节的受保护流程先补上再切 Worker。确认原 DB 绑定和运行版本 0.13.315。迁移结果不明时先核对原库和同一次部署。已有插件为 1.2.68 且十个技能读回一致时直接复用，否则按 §4 更新原插件。

Upgrade directly from 0.13.312 (0042) to 0.13.315 on the existing Site and DB. Apply missing migrations 0043–0048 in the order listed above. For an older database, apply earlier missing migrations first. Drain old Worker writes before applying 0048. Read the screen again before tapping an old frame by ID. Verify the original database ledger through 0048 before switching the Worker. If Sites applies packaged migrations automatically, verify the ordering in the same deployment. Check only whether SAYSO_FRAME_PERMIT_HMAC_KEY_HEX exists on the target Site. Never read or display its value. If the signing key is missing, provision it through the protected procedure above before switching the Worker. Confirm the original DB binding and running version 0.13.315. Reconcile the original database and deployment before retrying an uncertain migration. Reuse plugin 1.2.68 if all ten skills match on readback, otherwise update the existing plugin under §4.

升级时在原 DB 读回以下对象。For upgrades, verify these objects on the original DB.

| 迁移 / Migration | 读回 / Readback |
|---|---|
| 0045 | `sb_refreshes.claim_via`. 索引 / indexes `sb_observations_device_created`, `sb_overflow_frame_proofs_device_created`. 触发器 / trigger `sb_frame_facts_visibility_changed`. |
| 0046 | `sb_refreshes.reader_count`. 部分唯一索引 / partial unique index `sb_pending_read_generation`. |
| 0047 | `sb_released_system_search_field_proofs.published`, `delivery_seq`. 时钟行 / clock row `sb_visual_delivery_clock.id=1`. 触发器 / trigger `sb_visual_delivery_insert`. 索引 / index `sb_visual_delivery_latest`. |
| 0048 | 核对迁移台账，切换后按下文核对清理批次的计数 / Verify the migration ledger and use the batch readback below after cutover. |

**0048 执行窗口 / 0048 maintenance window.** 执行 0048 及切换后补做清理时，先确认该站点的手机已暂停屏幕共享，等待在途读屏与发布写入排空，期间不调用读屏工具。可请用户暂停手机共享。 Pause phone screen sharing for this Site and let in-flight reads and publication writes drain before applying 0048 or running post-switch cleanup. Do not call screen-reading tools during either operation. You may ask the user to pause sharing on the phone.

切换窗口内旧 Worker 仍可能写入默认已发布的行。确认 0.13.315 已接管且旧版本写入已排空后、恢复输入前，在原 DB 将下列 UPDATE 和 SELECT 按顺序作为**同一个原子 D1 batch**执行。从该批次的 SELECT 结果确认计数为 0，记录时间和计数。批次后的新交付不影响这次核对。若 Sites 有受支持的切换后 SQL 步骤且能执行该批次并返回计数，优先使用。否则，执行升级的 ChatGPT 有受支持的 SQL/D1 批处理工具时自行执行并读回。由部署负责人操作的部署，负责人可在同样条件下执行并记录。部署前的迁移台账不能代替该批次。

During cutover the old Worker can still insert rows published by default. Once 0.13.315 is serving and old writes have drained, before resuming input, run the following UPDATE and SELECT in order on the original DB in **one atomic D1 batch**. Verify that the SELECT result from that batch is zero and record the time and count. Deliveries after the batch do not affect this check. Prefer a supported Sites post-switch SQL step if it can execute the batch and return the count. Otherwise, ChatGPT performing the upgrade runs and reads back the batch itself if it has a supported SQL/D1 batch tool. A deployment owner carrying out the deployment can run and record it under the same conditions. The pre-deploy migration ledger does not replace this batch.

```sql
UPDATE sb_released_system_search_field_proofs SET published=0 WHERE command_id='visual_read';
SELECT count(*) FROM sb_released_system_search_field_proofs WHERE command_id='visual_read' AND published<>0;
```

已核实清理后，可恢复共享并重新读屏。若切换后缺少可执行并读回该批次的工具，或无法确认手机已暂停共享，跳过补清理，私有记录注明未执行及原因，继续其余更新核验。若已发起但无法核实结果，私有记录注明未核实，先核对原操作再考虑重试。两种情况均不让用户执行 SQL，均不说清理已完成。按实际状态和用户语言逐字选用下列固定句，作为 §0 更新回复开头的限制说明。 After verified cleanup, sharing may resume and the screen must be read again. If there is no supported tool to execute the batch and read back its result after cutover, or paused sharing cannot be confirmed, skip the cleanup, record that it was skipped and why in the private log, and continue the other update checks. If the batch was attempted but its result cannot be verified, record it as unverified and reconcile the original operation before considering a retry. In either case, do not ask the user to run SQL or claim that cleanup is complete. Use the fixed sentence for the observed outcome in the user’s language as the opening limitation in the §0 update reply.

- 未执行 / Skipped
  - 切换后的旧画面清理未执行，请先重新读屏再继续点按。
  - I did not run the post-update cleanup of old screen views. Please read the screen again before tapping.
- 已发起但未核实 / Attempted but unverified
  - 切换后的旧画面清理已发起，结果尚未核实，请先重新读屏再继续点按。
  - I couldn’t verify the result of the post-update cleanup of old screen views. Please read the screen again before tapping.

**新装快路径（约 3 分钟是目标，不是已测承诺）**：本包散列与精确清单校验 → 必要的锁定依赖（构建需要的 devDependencies 仍须安装）→ **一次生产构建** → 有序迁移及 §6 的限期配置 → 私有发布 → 部署终态、迁移/环境修订/owner-only 访问读回 → 第 6 节的最小无害自检。保留构建内置的产物安全检查。相同输入已有成功结果不重跑，不重复构建/打包插件；部署错误先核对原操作状态。

**发行门禁，不在新装重跑**：全量 App/Worker 测试、类型/预算/契约检查、反欺诈专项（已被全量覆盖不再重复）、浏览器能力/可用性探查、打包与完整插件一致性检查；将精确提交、命令、退出码、通过/跳过项写入新包 `VALIDATION.json`，不能沿用旧包成功记录覆盖改动后的源码。新装核对该记录和散列，不重新验证工作流本身。只有源码校验失败或偏离已校验源码时才扩大源码/回归检查；散列不符先停止使用这些字节，重取同一个固定包，不重写 manifest 绕过失败。必要实例配置仍按包内允许项变换并记录，不能把任意源码改动当成配置。

Saving source or building locally is not deployment success. Resume errors from the original operation identity; do not resend uncertain device input under a new command ID.

## 4. 同一个插件、按语言介绍、带图标 / Same plugin, localized presentation

**写入工具缺失 / Write tool missing.** 本支不轮询插件。若本次新装已选 Not now，或手机请求剩余时间不足以在第 9 分钟前装好并读回技能，直接继续 §6，按 §0 给补装说明。其余情况按 §1 立即请用户连接 OpenAI 的 Plugin Creator。 Skip plugin polling in this branch. For a fresh installation, if the user already chose Not now or there is too little time on the phone request to install and read back the skills before minute 9, continue with §6 and give the §0 repair instructions. Otherwise, follow §1 and immediately ask the user to connect OpenAI’s Plugin Creator.

Read the Site-generated canonical plugin/App and preserve its identity, audience, App dependency, interface, permissions and unrelated files. Use the real supported creation/update capability with the current release ID for concurrency protection; do not create a second wrapper plugin. Do not replace platform-owned manifests/IDs with neutral packaged examples.

语言按用户当前对话选择。中文用下面中文组，英文用英文组；不能确定就问。平台支持多语言字段时两组都填；只支持一组时用用户语言。

| Field | 中文 | English |
| --- | --- | --- |
| Title | SaySo | SaySo |
| Short description | iPhone 读屏和帮你点 | Read your iPhone screen and tap for you |
| Long description | SaySo 读取已共享的 iPhone 画面；连接 SaySo 配件后，可帮你点、输入和滚动。停止帮你点与结束共享可在 SaySo App 中完成。 | SaySo reads the iPhone screen you choose to share. With a SaySo accessory connected, it can tap, type and scroll for you. Stop tapping or end sharing in the SaySo app. |

**Unsupported display fields are not a failed installation.** Inspect the actual tool fields first. Set all supported title/description/localization fields; skip an unsupported long-description or locale field. Never invent a schema property or demand an unavailable editor. Record what could not be set and, after installation, say “插件介绍以平台显示为准，请打开插件详情核对” / “The platform controls the displayed description; please open the plugin details to check it.” Do not treat a local manifest as proof the live App description changed.

**插件详情图标 / Plugin details icon.** `PRESENTATION.json` identifies the reviewed `assets/sayso-icon.png`. When packaging the release, include the asset in `manifest.json` and verify its byte count and SHA-256 against both files. Preserve its provenance and trademark notice. The website favicon and `mcp/public/sayso-icon.png` are website assets.

The current Sites provisioning and metadata tools expose no icon field for the canonical App or plugin. Plugin Creator `update_plugin` must preserve presentation and assets on this App-backed plugin. Skip icon writes on this path, including edits to `logo` or `composerIcon` in the skill overlay. If a platform tool explicitly supports setting the details icon on this same Site-generated App or plugin, use its documented icon field and the verified packaged PNG. Read back the saved icon on that same target before reporting it as set. A package manifest or a website favicon cannot verify what ChatGPT displays. Do not create a second plugin or invent an upload API.

图标无法设置或未能读回时，继续安装，并在交付时请用户打开插件详情核对：“插件图标以平台显示为准，请打开插件详情核对。” If the icon field is unavailable or readback cannot confirm the icon, continue the installation and say at handoff: “The platform controls the displayed icon. Please open the plugin details to check it.”

**插件暂时看不到 / Plugin temporarily not visible.** 仅在写入工具可用时走本支。新装带有手机请求时，每次等待或开始写入前重算剩余时间。全部 10 个技能须在手机请求的 `created_at` 起第 9 分钟前装好并读回，时间不够就停止等待或推迟写入，交付 §6 核实的确认链接并按 §0 给补装说明。 Use this branch only when the write tool is available. For a fresh installation with a phone request, recheck the time remaining before each wait or write. Finish installing and reading back all ten skills before minute 9 after the phone request’s `created_at`. If time is too short, stop waiting or defer the write, and hand off the §6 verified confirmation link with the §0 repair instructions.

For a fresh installation, check once after creating the Site whether the plugin tools can see this Site's canonical plugin. If visible, install all ten skills immediately. If unavailable, continue deployment, migrations and configuration. After deployment and readback complete, if the plugin is still unavailable, check the plugin list up to three more times, interleaving the checks with readback and the self-check. Leave at least about 60 seconds between checks; terminal waits are allowed. Do not recreate the plugin, redeploy or run other probes while waiting. Stop checking by minute 9 after the phone request's `created_at`. If the plugin appears with enough time left, install all ten skills immediately and read them back before minute 9 and before giving the verified link. If it is still unavailable, stop waiting and give the verified link with the §0 missing-skills message. Skills are required for a complete installation. Count them as installed only after reading back the saved release and verifying that all ten skill names are present and their relative references resolve.

Give the verified confirmation link no later than 10 minutes after the phone request's `created_at`, regardless of skill installation, so the user has at least 5 minutes to open it. The verification and recovery rules in §6 still apply.

Overlay all ten packaged skill directories into that same plugin, preserving their relative references and notices. When upgrading, remove only verified obsolete SaySo-owned references specified by the release; preserve unrelated user files. Configure onboarding through the actual supported mechanism. Read back saved skill content and metadata. Confirm the skills work in Live Voice independently before claiming they work there. Keep Live Voice verification status in the private log and use §7 for user-facing wording. 插件权限引导由引导技能处理，不写进安装回复或插件介绍，不替用户设置权限。 Leave plugin permission guidance to the onboarding skill. Keep it out of the installation reply and plugin description, and leave permission settings to the user.

## 5. 定期清理：缺 owner 时的恢复方案 / Maintenance

这是后续获准维护时的方案；不能因本轮修改说明就去操作任何站。缺 `SAYSO_INSTALL_OWNER_ID` 时，`run_due_maintenance({})` / `get_maintenance_status({})` 会拒绝，不能只创建任务后宣称完成。

1. 现有 canonical 插件可用后，核对实际 Site 和当前账号是唯一 owner。用该 Site 的 `get_profile({}).id` 取 **Sites 验证的 Site-scoped 身份**；此普通请求可能执行 B 清理及 gate guard，须在获准维护窗口进行，不叫作全链路只读。无 MCP 时可由 owner 在目标站登录，再用同源 `GET /api/pairing/install` 获取身份；不能以账号全局 ID、邮箱、门禁、设备 bearer 或 D1 的推断值代替。
2. 通过受保护运行时配置设置精确 `SAYSO_INSTALL_OWNER_ID`，保留所有其他配置和现有门禁/设备。已有一致绑定就复用，冲突则停止。只在获准后应用环境修订，读回确实已应用；不重新配对、不重装、不轮换密钥。
3. 关联本 Site 的已有云任务去重；无任务才创建。沿用当前方案 **Asia/Singapore 每日 08:15 + 使用时 B**，在真实平台支持的调度能力内设置。任务正文只请求本 Site canonical 插件 `run_due_maintenance({})` 与 `get_maintenance_status({})`；不含凭证、URL token、伪造身份、任意 scope/TTL/force。若要改频率必须另经用户选择，不承诺五分钟或完全静默。
4. 验证任务执行身份等于已绑定 owner；获准后 Run now，并交叉读回任务结果及 D1 `sb_maintenance_runs`、`sb_maintenance_state`。工具只暴露 `state.last_attempt_at/last_success_at/due_at/lock_until/failures/backlog/overloaded` 与 `runs`；prefix/cursor 为内部字段，不编造 `next_due` 或 oldest-due 字段。保存任务不等于运行成功，`partial` 不等于完整 success；后续还需自然每日执行、分页/闲置及故障恢复验收。

**用户最少步骤**：服务插件已能用时，另行明确说一次“请为这个 SaySo 设置每日 08:15 清理，保留现有连接”，即可让后续维护执行绑定、去重建任务及验证；如平台要求登录/授权，用户只补那一步。若任务需要在 UI 点 Run now，用户补点一次。当前环境若缺身份读取、环境应用或任务写入能力，说明具体缺口，不绕过鉴权。此处没有请求用户现在执行这些动作。

B 是普通认证请求的顺带清理，不能保证闲置清理。每日执行、分页、积压和平台故障均会增加延迟，24 小时不是硬删除期限；工作历史可能留下任务结果，目前没有已证实的完全静默方案。只有已核对源码/实际运行才能声称 B 成功。安装结束语不提定期清理，清理状态只写私有记录。用户主动问起时，按用户语言逐字回复：

- 目前在你使用 SaySo 时会顺带清理过期数据；长时间不用时，暂时不能保证按时清理。
- Right now SaySo cleans up expired data while you use it; if you don't use it for a long time, cleanup on schedule isn't guaranteed yet.

本节是备用方案；未配置定期清理属正常，不算未完成，不向用户报告。 This section is a fallback; having no scheduled cleanup configured is normal, not an unfinished step, and is not reported to the user.

## 6. 最小自检与配对交接 / Verify and hand off

Use an already available supported entry for a single version/discovery/harmless-guide self-check; read back bindings/migrations and applied environment revision. If the new plugin cannot yet be called in this conversation, follow the verified confirmation or recovery branch below on schedule. For a fresh installation, interleave the bounded post-deployment plugin list checks in §4 with readback and the self-check. Do not repeat searches beyond that limit, or repeat browser probes or plugin builds. If the skills were not saved in the plugin with all ten verified on readback, skill installation is incomplete. When handing off a verified fresh-install confirmation link, reply in the §0 format. 发出前逐行核对这条回复：技能没有全部读回核实时，必须依次有 §0 的一行补装说明、固定结束语、确认链接，链接是最后一行；少一行就补上再发。 Before sending, check the reply line by line: when the skills are not all verified on readback, it must contain, in order, the single §0 fresh-install repair line, the closing line and the confirmation link, with the link last. Add any missing line before sending. 更新成功时按第 0 节"更新成功"格式回复。 For a successful update, use the §0 “Update succeeded” format. 更新成功但技能未核实时，核对更新版本、连接和数据保留说明、同对话补装提示均已给出，且没有确认链接。 For an update with unverified skills, check for the updated version, retained phone connection and data, and the same-chat repair line, with no confirmation link. Do not read an unshared screen, start ReplayKit, generate/redeem a capsule, send input or flash hardware as an installation smoke test. Record service/plugin readback, any Live Voice verification, maintenance and phone state in the private log.

1. 在发布前，从用户发送的同一条消息读取原始 UUID 请求号、标准 Base64 的 32 字节 X25519 公钥、安装链接里的 Unix 毫秒整数 `created_at`。按手机创建时间计 15 分钟，时钟最多允许快 2 分钟。保持请求号、公钥和创建时间原样。缺失、非法、过期，或无法证实是全新 owner-only 站，跳过写配置，记录原因。
2. 只把这五个公开字段作为一项限期的服务端运行时配置 `SAYSO_INSTALL_REQUEST` 写入目标项目：`{request_id, public_key, created_at, owner_only:true, instance_id}`。`instance_id` 由本次安装随机生成 UUID v4，用于诊断。只更新该键，保留已有身份、门禁及其他设置。项目源码、迁移、hosting.json、日志和网页资源里不放这份配置。
3. **写配置 → 私有发布 → 读回。** 用 `update_environment_variables` 写入并记录环境修订，用 `deploy_private_site_version` 发布已保存版本，等待明确成功。用 `get_site` 读取实际项目、站点地址和完整策略。只有安装账号一个显式 owner，没有 editor、group、visitor；缺字段视为未核实。核对实际部署的项目、地址、版本及应用的环境修订和配置值。全部符合且请求仍有效，才交付该地址下的 `/pair/confirm?req=<原始请求号>`，按第 0 节的格式回复。实例号和部署号都不能证明身份。
4. 任一写入、发布、策略或配置读回不确定，先对账，立刻清掉本次配置并重新发布已清配置的版本；核对运行中的环境修订与该键已清除，才走两步交接。保留原访问策略。清除或重新发布未验证，告知当前失败和原因，保持待恢复，暂不给连接入口。能力和字段映射见 `mcp/scripts/install-confirmation.mjs`。将实际部署终态、环境修订、项目和受众读回映射到适配器；缺失的策略数组不可填为空数组。
5. 安装器不给用户代点。用户在原机点回复里的链接，用安装账号登录，点“确认连接这台 iPhone”，再点“回到 SaySo 完成连接”。GET/HEAD 不建立绑定或配对行，确认 POST 以平台站内 ID 建立一次绑定。工作区管理员属于组织信任范围。打开链接后只有原机持有本次私钥。原请求最多 15 分钟，连接包内码最多 5 分钟，任何重试都不延长这两个期限。

**如果已经装过：在本对话调用已有 SaySo 插件生成连接。** 使用原 `create_pairing_link` 及原 5 分钟链接规则；不要走安装登记、重新部署、轮换密钥或重复建服务。若没有连接请求（例如在电脑上仅安装服务），装好后请用户在手机 SaySo 点“连接 ChatGPT”；那个新消息再走已有插件。电脑和手机使用同一账号，最后连接必须在手机上完成。

**补装 SaySo 技能 / Install missing SaySo skills.** 用户发送“装技能”“install skills”或意思相同、明确要装 SaySo 技能的话，或发送下面任一整句时，进入补装分支。只回“好”“ok”“继续”不算，先问一句“要现在装 SaySo 技能吗？”。 Enter repair for “装技能”, “install skills”, any equivalent explicit request to install SaySo skills, or either full request below. A bare “好”, “ok” or “继续” does not trigger repair. Ask “Would you like to install the SaySo skills now?”

- 请把 SaySo 的技能装进我的 SaySo 插件。
- Please install the SaySo skills into my SaySo plugin.

补装时先检查写入工具。缺少就立即出示 OpenAI 的 Plugin Creator 连接卡，逐字用下面的提示，不管本对话之前是否选过 Not now。用户点 Connect 后，自动继续本次补装，不需要用户再发消息；不新建站点、不重新部署。用户选 Not now，只逐字回复下面的“暂不补装”句。补装分支从不回复 §0 的补装说明。

提示：“装 SaySo 技能需要先连接 OpenAI 的 Plugin Creator（认准“By OpenAI”）。请点下面的 Connect，连好后我会自动继续。”

暂不补装：“没有连接 Plugin Creator，技能就装不上。想装的时候，在这个对话里再发一次“装技能”。”

When installing missing skills, first check for the write tool. If it is missing, immediately present the connection card for OpenAI’s Plugin Creator and use the exact wording below, even if the user chose Not now earlier in this conversation. After the user taps Connect, continue this skill repair automatically without waiting for another message; do not create a Site or redeploy. If the user chooses Not now, reply only with the “Not now” sentence below. The repair branch never replies with the §0 repair instructions.

Prompt: “To add the SaySo skills, first connect OpenAI’s Plugin Creator (look for “By OpenAI”). Tap Connect below and I’ll continue automatically.”

Not now: “The skills can’t be added without Plugin Creator. When you’re ready, send “Install skills” in this chat again.”

找到当前账号已有的 SaySo Site 及其 canonical 插件。如果有不止一个 SaySo Site，列出站点名称，请用户选一个，不要猜。插件暂时看不到时，不新建站点、不重新部署，约每 60 秒查一次，最多 5 次；一出现就装。补装没有交付期限。仍看不到，逐字回复下方等待句并结束本次补装。插件可见后，按 §4 安装全部 10 个技能，并读回核对 10 个名字和相对引用。不重新部署、不动服务、不建新插件、不生成连接。Find the existing SaySo Site and its canonical plugin in this account. If there is more than one SaySo Site, list their names and ask the user to choose one. Do not guess. If the plugin is not yet visible, do not create a Site or redeploy. Check about every 60 seconds, up to five times. Install as soon as it appears. There is no handoff deadline for repair. If it is still missing after the fifth check, give the waiting reply below verbatim and end this repair attempt. Once visible, follow §4 to install all ten skills and verify all ten names and relative references on readback. Do not redeploy, change the service, create a new plugin or generate a pairing link.

- SaySo 插件还在生成，通常再过几分钟就好。5 分钟后在这个对话再发一次“装技能”。
- Your SaySo plugin is still being set up, which usually takes a few more minutes. In 5 minutes, send “Install skills” in this chat again.

读回核对成功后，按用户语言逐字回复 §7 的技能装好固定句。失败时如实说哪一步失败。 After successful readback, reply with only the matching fixed skills-installed sentence in §7. If installation fails, state which step failed.

Public App Store release remains unavailable. The website offers the separately versioned USB accessory firmware; hardware acceptance remains separate. Do not promise the next flow works with the old 244 package. Shared-screen access, phone pairing, accessory pairing, control permission and final irreversible actions remain separate user choices. The matching App keeps the same pending key when the user continues the current request. “Start again” creates a new key.

## 7. 用用户的话汇报 / User-facing completion

只说实际完成的服务/插件状态和仍缺什么，不把装好当成手机连上。测试数、迁移、运行时 ID 留在私有记录；不写凭证。平台介绍/图标未核实等限制 **先说**，不能追加在固定最后一句之后。失败时如实说失败，不能套用“服务已装好”。

新装成功并交付 §6 核实的确认链接时，按第 0 节的格式回复。 For a successful fresh installation, use the §0 format when handing off the verified §6 confirmation link.

不要对用户说 “plugin activation pending”、“插件启用待完成”、“Live Voice activation is unverified”、“语音激活未核实”、“scheduled cleanup pending” 或类似的话。语音验证状态只留在私有记录。 Keep internal activation and verification wording out of user replies in either language.

更新与新装一样：不对用户提迁移、数据库列或触发器、测试数量、散列、运行时 ID、定期清理或 maintenance owner、Live Voice 或“未测试 iPhone 控制”等内部状态，这些只写私有记录。 For updates as well as fresh installs, keep migrations, database columns or triggers, test counts, hashes, runtime IDs, scheduled cleanup or maintenance owner, Live Voice, and “iPhone controls not tested” out of user replies; record them privately.

**技能装好固定句 / Fixed skills-installed reply.** 只有读回核实全部 10 个技能及相对引用后，才可按用户语言逐字使用下面的固定句。新装使用 §0 的新装固定句，补装成功时按 §6 只回复下句。 Use the matching sentence verbatim only after verifying all ten skills and their relative references on readback. Follow §0 for a fresh installation and §6 for a successful repair.

- 技能已装好。开始用之前，建议新开一个 ChatGPT 对话。
- The skills are installed. Before you start, we suggest starting a new ChatGPT conversation.

**已安装但需继续时**，先如实说明本次具体原因（例如无法核实完整访问名单），如果写过配置，先验证清除和重新发布，再按原文结束：

服务已装好。请等大约 2 分钟，再回到 SaySo 点“继续当前请求”（如果显示的是“连接 ChatGPT”，就点它），然后在新的“工作”对话里发送。

Your service is installed. Wait about 2 minutes, then go back to SaySo and tap “Continue current request” (or “Connect ChatGPT” if that’s what you see), and send it in a new Work conversation.

如果 SaySo 已显示等待页，“继续当前请求”会保留原来的请求和密钥。没有来自手机的请求时，引导用户先在 SaySo 发起连接。

已装过的连接请求沿用已有插件 `create_pairing_link` 返回的真实链接，不套新装说明、不重复安装；只有自己的插件列表里存在对应插件、只是本对话不能调用时，才按 §1 转到可用该插件的对话，不以重打包来发现插件。手机之后需要亲手打开链接、生成连接并回 SaySo；配对不自动开启共享或授予帮你点权限。Stop/Cancel always wins over recovery.

**确认页反馈 / Confirmation page feedback**

按确认页实际状态及用户语言转述相应文案。 Use the matching message for the actual confirmation state and the user’s language.

| 状态 / State | 中文 | English |
| --- | --- | --- |
| 已兑换 / Already connected | 这台 iPhone 已经连好了。回到 SaySo 首页就能看到“SaySo 服务：已连接”。 | This iPhone is already connected. Go back to SaySo's home screen to see "SaySo service: Connected". |
| 已发包或已消费，原机未收到 / Link already used | 这个链接已经用过了。如果 SaySo 首页还没显示“SaySo 服务：已连接”，请回到 SaySo 点“重新开始”。 | This link has already been used. If SaySo's home screen doesn’t show "SaySo service: Connected", go back to SaySo and tap “Start again”. |
| 账号冲突 / Account conflict | 这个服务已绑定到另一个 ChatGPT 账号。请用安装服务时的账号登录，再打开这个链接。如果仍然不行，请联系我们：saysoapp.help@gmail.com。 | This service is linked to a different ChatGPT account. Sign in with the account that installed the service, then open this link again. If that doesn’t work, contact us at saysoapp.help@gmail.com. |
| 请求字段冲突 / Request mismatch | 这个链接和 SaySo 里的连接请求对不上。请回到 SaySo 点“重新开始”。 | This link doesn’t match the connection request in SaySo. Go back to SaySo and tap “Start again”. |
