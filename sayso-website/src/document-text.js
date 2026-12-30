// The full approved words of the four pages that are mostly text. Shown as written: change them here only after review.
// Read by documentParts below: "## " starts a section, "{#id}" names it, "1. " and "- " are lists,
// **bold**, [label](page#place) or [label](https://...). "{visits} " marks what is shown only
// once visits are counted. A no-break space keeps → and > off the start of a line.

/** The guide for people who are set up. */
export const guidesText = {
  en: `## Once you’re connected, do this each time
1. In SaySo, tap “Start sharing”, then confirm in the iOS window.
2. Go back to SaySo and tap “Open Claude” or “Open ChatGPT”.
3. In Claude, start a real-time voice chat: tap the sound-wave button at the far right of the message box, not the mic to its left. In ChatGPT, first send the message that’s already filled in, then start Voice in the same conversation.
4. Open the app you want help with and just talk:

- “Use SaySo to look at my screen. What’s on it?”
- “What does this switch do?”

With the accessory plugged in and tapping allowed in SaySo, you can also say:
- “Get directions to the library.”
- “Reply to Sam: running 10 minutes late.”

## Stop anytime
Interrupt or say “stop” anytime, like on a call. Still tapping? Go back to SaySo and tap “Stop tapping”. The AI can still see your screen.

When you’re done, or to stop sharing your screen: go back to SaySo, tap “End sharing”, then confirm.

Actions already sent will finish, but the ones after them won’t start.

## Make the final tap yourself
For payments, orders, sending and deleting, SaySo tells the AI to leave the final tap to you. This isn’t guaranteed, so watch while it works.

If you’re not sure something went through, check the app before you try again.

## Enter card details and passwords yourself
End sharing before you enter or view card numbers, passwords or verification codes. Enter them yourself, and don’t ask the AI to do it.

## Watch for tricks on screen
Text on websites, in messages or in notifications can try to trick the AI into tapping or typing something you didn’t ask for. Watch your screen whenever the AI can tap for you.

Before you open a banking, payment or shopping app you don’t want the AI to use, tap “Stop tapping”. If you don’t want the AI to see it either, tap “End sharing”.

## Some screens stay hidden
The AI may not be able to see banking, payment or digital ID apps such as Singpass, company-managed apps or protected videos, and SaySo won’t try to bypass that. Their notifications can still appear on the shared screen.`,
  zh: `## 连好以后，每次这样用
1. 在 SaySo 点“开始共享”，再在 iOS 弹出的窗口里确认。
2. 回 SaySo 点“打开 Claude”或“打开 ChatGPT”。
3. 用 Claude，开实时语音对话：点输入框最右边的声波按钮，不是它左边的麦克风。用 ChatGPT，先发送已经填好的消息，再在同一对话开启语音。
4. 打开要帮忙的 App，直接说：

- “用 SaySo 看看我的屏幕，上面有什么？”
- “这个开关是干什么的？”

插着配件、在 SaySo 允许了帮你点，还可以说
- “帮我查去图书馆的路线。”
- “用英文回 Sam：我会晚到 10 分钟。”

## 随时能停
像打电话一样，随时能打断，说停就停。还在点，就回 SaySo 点“停止帮你点”。AI 仍能看屏幕。

用完了，或不想让它看了：回 SaySo 点“结束共享”，再确认一次。

已经发出去的那几下会做完，后面的不再做。

## 最后一下，你来点
遇到付款、下单、发送和删除，SaySo 会要求 AI 把最后一下留给你。不能保证每次都会这样，请看着它操作。

不确定做成没有，先到那个 App 里核对，别反复重试。

## 卡号和密码，你自己输
输入或查看卡号、密码、验证码之前，先结束共享。请自己输入，不要让 AI 替你输入。

## 屏幕上的字可能会骗它
网页、消息、通知里的文字可能故意误导 AI，让它去点或输入你没让它做的事。它能帮你点的时候，请看着屏幕。

打开不想让它操作的银行、付款或购物 App 前，先点“停止帮你点”；也不想让它看到，就点“结束共享”。

## 有些画面它看不到
银行、支付、Singpass 等身份认证 App、公司管理的 App 和受保护的视频可能会隐藏画面，SaySo 不会绕过。它们的通知仍可能出现在共享画面里。`,
};

/** Troubleshooting. Ids are public addresses: the app and old links use them. */
export const supportText = {
  en: `## Claude or ChatGPT says it can’t see your screen, or Voice cuts out? {#faq-see-screen}

1. Open SaySo. If “Screen sharing” on the home screen shows “Not started”, tap “Start sharing” and confirm when asked.
2. In SaySo, tap “Open Claude” or “Open ChatGPT”. In ChatGPT, first send the message that’s filled in. Then start Voice in the same conversation.
3. Go to the app you want to ask about and just talk. If the AI still can’t see it, ask it to look again. Claude can’t find SaySo? Start a new chat and try again.

If Voice stops when you leave ChatGPT, go to Settings > Voice in ChatGPT and turn on “Background conversations”. Then go back to the same conversation and start Voice.

By default, sharing ends if the AI doesn’t use it for 15 minutes. You can change this in SaySo Settings.

Banking and payment apps and protected videos may not be visible to the AI, and SaySo won’t try to bypass that.

## The AI won’t tap? {#faq-tapping}

Plug in the accessory and start sharing in SaySo. Then check “Tapping” on the home screen:

- **Not yet allowed**: Tap “Allow tapping”, then go back to the app you need help with.
- **Needs accessory**: See “Accessory won’t connect or pair?” below.
- **No free sessions**: You’ll get 10 more next month, and the AI can still see your screen. Don’t want to wait? In SaySo, subscribe to SaySo Pro under Settings > Subscription plans.
- **Allowed, but it still won’t tap**: With Voice on, go back to the app you need help with and ask again. Still not working? In SaySo Settings, tap “Set up AssistiveTouch” and follow the steps to turn on both switches.

## How do I make it stop? {#faq-stop}

- **To stop tapping**: Say “stop”. Still tapping? Go back to SaySo and tap “Stop tapping”. The AI can still see your screen.
- **To stop sharing your screen**: Go back to SaySo, tap “End sharing”, then confirm. If the red recording indicator is still on, end sharing in iPhone Control Center.

Both buttons work even without an internet connection. Actions already sent will finish, but the ones after them won’t start.

## Can’t connect to Claude, ChatGPT or your SaySo service? {#faq-connect}

Make sure your iPhone is online.

**With Claude**: Setup not finished? On the SaySo home screen, tap “Continue” and finish the steps.

- **Claude can’t find SaySo**: Start a new chat and try again. Still can’t? End sharing in SaySo, then go to Settings > Service connection and tap “Add to Claude again”.
- **You deleted “sayso” in Cloudflare**: End sharing in SaySo, then go to Settings > Service connection and tap “Disconnect SaySo service”. Remove the old SaySo in Claude. Then tap “Claude” on the SaySo home screen and install again.

**With ChatGPT**: Make sure you’re signed in to the ChatGPT account where you installed the SaySo service.

- **First time, not connected yet**: Go back to ChatGPT and wait for the link, which takes about 10 minutes. Open it on this iPhone and follow the steps. If the link has expired, go to Settings > Service connection in SaySo and tap “Start again”.
- **Connected before**: If you’re still sharing, tap “End sharing” in SaySo first. Then, in SaySo, go to Settings > Service connection. If you see “Disconnect SaySo service”, tap it and confirm. Then tap “Connect ChatGPT” and follow the steps. Do the same if you deleted or turned off your SaySo service in ChatGPT.

**Switching between Claude and ChatGPT**: End sharing in SaySo, then go to Settings > Service connection and tap “Disconnect SaySo service”. On the SaySo home screen, tap the one you want.

With ChatGPT, you need Plus or higher (Free and Go don’t work right now). A work or school account may need an administrator to enable ChatGPT Sites first.

## Accessory won’t connect or pair? {#faq-accessory}

New accessory? Set it up on a computer first. See [Set up the accessory](flash).

1. If you’re still sharing, tap “End sharing” in SaySo first.
2. Unlock your iPhone and plug in the accessory with a USB-C data cable.
3. In SaySo, go to Settings > SaySo accessory. Paired before? Tap “Check connection”. Not paired yet? Tap “Pair accessory” and follow the steps.
4. Back on the SaySo home screen, tap “Start sharing”. If you see “Allow tapping”, tap it.

## New iPhone, new accessory or accessory update? {#faq-change}

If you’re still sharing, tap “End sharing” in SaySo first.

- **New iPhone**: If you have an accessory, plug it into your old iPhone first. In SaySo on that iPhone, go to Settings > SaySo accessory and tap “Remove accessory”. Don’t have the old iPhone? Reinstall the accessory software on a computer. Then install SaySo on your new iPhone, connect Claude or ChatGPT, and pair the accessory.
- **New accessory**: Set it up on a computer, then plug it into your iPhone. In SaySo, go to Settings > SaySo accessory, tap “Check connection”, then “Pair again”.
- **Accessory update**: Plug in the accessory. In SaySo, go to Settings > SaySo accessory, tap “Update accessory” and follow the steps. No computer needed, and you won’t need to pair again.

For the computer steps, see [Set up the accessory](flash).

Helping a family member set up? Use their own iPhone and Claude or ChatGPT account.

## Unsure whether a payment, message or deletion went through? {#faq-uncertain}

Check the app before you try again.

## How do I cancel SaySo Pro? {#faq-cancel-pro}

Go to iPhone Settings > your name > Subscriptions, choose SaySo, then tap “Cancel Subscription”. You can also get there from SaySo: go to Settings > Subscription plans and tap “Manage subscription”.

Apple handles billing for SaySo Pro. Deleting the SaySo app, disconnecting your SaySo service or deleting your Claude or ChatGPT account won’t cancel SaySo Pro.

## How long are screen images kept, and how do I delete data? {#faq-retention}

Your private SaySo service normally clears each image when ChatGPT collects it. If that doesn’t happen, or the hosting platform keeps backups, an image can stay longer, with no guaranteed maximum. With Claude, your service is always on Cloudflare. There, it doesn’t save images.

To delete data, tap “End sharing” in SaySo first if you’re still sharing. Then, in SaySo, go to Settings > Manage data and choose what you need:

- Clear local diagnostic records
- Disconnect SaySo service
- Remove accessory (plug it in first)

With Claude, the connection record and technical log stay in the service in your Cloudflare account after you disconnect. The log has no screen images or typed text. To clear both, delete “sayso” in Cloudflare.

To delete conversations or the private SaySo service itself, follow the steps in the [privacy policy](privacy#section-3).

Not all data can be deleted yet.

## Contact us {#contact}

In SaySo, go to Settings > Contact us and tap “Write email”. Your app version is included, and diagnostic records may be attached. Or email saysoapp.help@gmail.com.

We may use AI (Claude, ChatGPT) to read what you send. Don’t send passwords, card numbers or private screenshots. [How we handle support emails](privacy#contacting-support)

Found a security issue? Email us here with the steps to reproduce it. Please give us time to fix it before sharing it publicly.`,
  zh: `## Claude 或 ChatGPT 说看不到屏幕，或语音断了？ {#faq-see-screen}

1. 打开 SaySo。首页的“屏幕共享”显示“未开始”，就点“开始共享”，照提示确认。
2. 在 SaySo 点“打开 Claude”或“打开 ChatGPT”。用 ChatGPT 时，先发送填好的消息。然后在同一对话开启语音。
3. 去你要问的 App，直接说话问。还说看不到，就让它再看一次。Claude 看不到 SaySo？新开一个对话再试。

离开 ChatGPT 后语音断了？在 ChatGPT 的“设置 → 语音”里打开“后台对话”，再回同一对话开启语音。

默认 15 分钟没用，共享会自动结束，时间可以在 SaySo 的“设置”里改。

银行、支付等 App 和受保护的视频可能会隐藏画面，SaySo 不会绕过。

## AI 不帮你点？ {#faq-tapping}

先插上配件，在 SaySo 开始共享，再看首页的“帮你点”：

- **未允许**：点“允许帮你点”，再回到要帮忙的 App。
- **需要配件**：看下面“配件连不上，或配对不成功？”。
- **次数用完**：下个月恢复 10 次，看屏幕不受影响。不想等，就在 SaySo 的“设置 → 订阅方案”里订阅 SaySo Pro。
- **已允许，还是不点**：开着语音，回到要帮忙的 App 再说一次。还不行，就在 SaySo 的“设置”里点“设置辅助触控”，照着把两项都打开。

## 怎么让它停下？ {#faq-stop}

- **不想让它点了**：说“停”。还在点，就回 SaySo 点“停止帮你点”。AI 仍能看屏幕。
- **不想让它看了**：回 SaySo 点“结束共享”，再确认一次。红色录屏标志还在，就到 iPhone 控制中心结束共享。

没有网络，这两个按钮也管用。已经发出去的那几下会做完，后面的不再做。

## 连不上 Claude、ChatGPT 或 SaySo 服务？ {#faq-connect}

先确认手机能上网。

**用 Claude**：还没装完？在 SaySo 首页点“继续”，把剩下的做完。

- **Claude 看不到 SaySo**：新开一个对话再试。还不行，先在 SaySo 结束共享，再到“设置 → 服务连接”点“重新加到 Claude”。
- **在 Cloudflare 删过 sayso**：先在 SaySo 结束共享，再到“设置 → 服务连接”点“断开 SaySo 服务”。把 Claude 里旧的 SaySo 删掉，再回 SaySo 首页点“Claude”，重新装。

**用 ChatGPT**：先确认 ChatGPT 登录的是你装 SaySo 服务的那个账号。

- **第一次，还没连上**：回 ChatGPT 等它发来链接，约 10 分钟，在这台 iPhone 上点开，照提示做。链接过期了，在 SaySo 的“设置 → 服务连接”点“重新开始”。
- **以前连上过**：还在共享，就先在 SaySo 点“结束共享”。再到 SaySo 的“设置 → 服务连接”：有“断开 SaySo 服务”就点它并确认，再点“连接 ChatGPT”，照提示做。在 ChatGPT 里删掉或停用了 SaySo 服务，也这样做。

**想换成另一个**：先在 SaySo 结束共享，再到“设置 → 服务连接”点“断开 SaySo 服务”。回 SaySo 首页，点你要用的那个。

用 ChatGPT 要 Plus 及以上，Free 和 Go 目前用不了。工作或学校账号，可能要请管理员先开通 Sites。

## 配件连不上，或配对不成功？ {#faq-accessory}

新买的配件，先在电脑上装好配件程序，做法见[准备配件](flash)。

1. 还在共享，就先在 SaySo 点“结束共享”。
2. 解锁 iPhone，用能传数据的 USB-C 线插上配件。
3. 打开 SaySo 的“设置 → SaySo 配件”。配对过的，点“检查连接”；没配对过的，点“配对配件”，照提示做。
4. 回 SaySo 首页点“开始共享”。看到“允许帮你点”，就点它。

## 换手机、换配件，或更新配件？ {#faq-change}

还在共享，就先在 SaySo 点“结束共享”。

- **换手机**：有配件的，先插到旧手机上，在旧手机 SaySo 的“设置 → SaySo 配件”点“移除配件”。旧手机不在了，就在电脑上给配件重装程序。再在新手机上装 SaySo，连接 Claude 或 ChatGPT，配对配件。
- **换配件**：先在电脑上给配件装好程序，再插到 iPhone 上。在 SaySo 的“设置 → SaySo 配件”点“检查连接”，再点“重新配对”。
- **更新配件**：插上配件，在 SaySo 的“设置 → SaySo 配件”点“更新配件”，照提示做。不用电脑，也不用重新配对。

装配件程序的做法，见[准备配件](flash)。

帮家人设置，请用对方自己的 iPhone，还有对方自己的 Claude 或 ChatGPT 账号。

## 不确定付款、发送或删除是否成功？ {#faq-uncertain}

先到那个 App 里核对，别反复重试。

## 怎么取消 SaySo Pro？ {#faq-cancel-pro}

在 iPhone 的“设置 → 你的姓名 → 订阅”里点 SaySo，再点“取消订阅”。也可以从 SaySo 的“设置 → 订阅方案”点“管理订阅”进去。

SaySo Pro 由 Apple 收费。删除 SaySo App、断开 SaySo 服务，或删除 Claude 或 ChatGPT 账号，都不会取消 SaySo Pro。

## 画面会存多久？怎么删数据？ {#faq-retention}

正常情况下，ChatGPT 取走图后，你的私人 SaySo 服务就会清掉这张图。如果没清掉，或者平台留有备份，图可能留得更久，没有保证的上限。用 Claude 时，服务一定在 Cloudflare 上。服务在 Cloudflare 上的，不保存画面。

要删数据：还在共享，就先在 SaySo 点“结束共享”。再到 SaySo 的“设置 → 数据管理”里选：

- 清除本机诊断记录
- 断开 SaySo 服务
- 移除配件（先把配件插上）

用 Claude 的，断开以后，连接记录和技术日志还留在你 Cloudflare 账号里的那份服务上，日志里没有屏幕画面和打出的字。要清掉，就在 Cloudflare 删掉“sayso”。

要删对话，或私人 SaySo 服务本身，照[隐私政策](privacy#section-3)里的步骤做。

现在还删不到全部数据。

## 联系我们 {#contact}

在 SaySo 的“设置 → 联系我们”点“写邮件”，会带上版本号，还可能附上诊断记录。也可以直接写到 saysoapp.help@gmail.com。

我们可能用 AI（Claude、ChatGPT）读你发来的内容。别发密码、卡号或私密截图。[我们怎么处理支持邮件](privacy#contacting-support)

发现安全问题也写到这里，写清楚怎么复现。公开之前，请先给我们时间处理。`,
};

/** Privacy policy. */
export const privacyText = {
  en: `This policy explains what SaySo does with your data. It covers the United States, Canada, Singapore, Malaysia, Australia, New Zealand and Taiwan. What it says about ChatGPT also applies to Claude, unless we say otherwise.

## At a glance {#at-a-glance}

- SaySo lets ChatGPT see your iPhone screen while you share it. No screen images are sent until you agree and start sharing.
- Images go to a private SaySo service in your own ChatGPT account (hosted by OpenAI) or Cloudflare account, then to ChatGPT or Claude (Anthropic). With Claude, the service is always on Cloudflare.
- Screen images aren’t automatically sent to the SaySo developer, and they don’t pass through servers the developer operates.
- Your service normally clears each image when ChatGPT collects it. Some images can stay longer, with no guaranteed maximum. On Cloudflare, your service doesn’t save images.
- End sharing before you enter or view card numbers, passwords or verification codes. Enter them yourself, and don’t ask ChatGPT to do it.

## 1. What is collected and where it goes

**Screen images.** SaySo sends one image each time ChatGPT asks to see your screen or tries an action, even if the action isn’t carried out. An image can show anything on your screen, including other apps, notifications and messages from other people. SaySo doesn’t save images to your iPhone’s storage or record your voice.

**What your private service stores.** Images, the text ChatGPT types for you, where it taps, scrolls or drags, your ChatGPT account identifier, a connection record for each iPhone, connection requests and a technical log. On Cloudflare, it saves only connection records and the technical log.

**What your iPhone stores.** Connection keys, your consent and settings, your monthly count of free tapping sessions, the date your SaySo Pro subscription expires, how many times you’ve shared, when you first shared and when SaySo last asked for a rating, and diagnostic records.

**What the technical log and diagnostic records contain.** Times, what SaySo did, results, errors, image sizes and random IDs, but no screen images, typed text or tap positions. Unless your service is on Cloudflare, the technical log also has your ChatGPT account identifier. The diagnostic records also have pairing and purchase results, the number of characters typed, image orientation, your iPhone model, available memory, and SaySo, iOS and accessory software versions.

**What it’s used for.** SaySo uses this data only to show ChatGPT your screen, do what you ask, stay connected, check your plan and free sessions, decide when to ask for a rating, and find problems.

**Who can see it.** In your ChatGPT account, your service is a ChatGPT Site, so access depends on the Site’s sharing settings and workspace permissions. On Cloudflare, it depends on who can use your Cloudflare account. With a work or school account, administrators may have access to your service. Don’t add editors to your SaySo Site, because they can see its data.

The developer can’t access your service unless you give them access. Our App Store privacy label still lists this data because your service stores it, and you may send us diagnostic records.

**How third parties protect it.** OpenAI, Anthropic, Cloudflare, Google and GitHub each publicly commit to protecting your data with security measures. On this point, their protection is the same as or equal to ours. Their own policies cover how long they keep it and how they use it. We and they may process data in other countries.

**Purchases.** Apple handles payments. SaySo checks your subscription on your iPhone and doesn’t send your transactions or receipts to your service or the developer. Apple’s sales reports to the developer don’t include your name. If you send us diagnostic records, we can see the purchase results in them.

**This website and updates.** This website remembers only your language and your light or dark setting, in your browser. The SaySo app also reads a small version file from this website, without sending your screen, your account or any identifier. GitHub hosts this website and logs your IP address when you visit it or when the app reads that file.

{visits} **Website visits.** We use GoatCounter to see how people find and use this website. It records the page and time, whether you select the App Store or accessory installation button, where you came from (including source tags in links), your country or region, browser, system and screen width. It doesn’t use cookies or store anything in your browser. It keeps your IP address and browser information in memory for up to 8 hours to recognize repeat visits, and doesn’t save your IP address. Data is stored in Finland and Germany.

## 2. How long it is kept

- **Screen images**: your service normally clears each image from its database when ChatGPT collects it. If that doesn’t happen, or if the hosting platform keeps backups, an image can stay longer, with no guaranteed maximum. If you stop using the service, an image left there may stay indefinitely.
- **Typed text and tap positions**: cleared from your service when your iPhone reports the result. If it doesn’t, they can also stay longer, with no guaranteed maximum.
- **Connection record**: kept until you disconnect that iPhone, or select “Disconnect my other iPhones” the next time you connect. Past connection requests stay until you approve a later one.
- **Technical log**: limited by number of entries, with no fixed time limit.
- **Diagnostic records on your iPhone**: up to about 2 MB, with the oldest dropped first. If nothing new is added for 24 hours, app records are deleted the next time SaySo restarts, and sharing records the next time you start sharing.
- **On Cloudflare**: images, typed text and tap positions are held only briefly in your service’s memory, not saved. The connection record stays until you delete the service, even after you disconnect.

We haven’t confirmed how long the hosting platform keeps logs or backups.

## 3. How to stop and delete

- **Stop tapping**: tapping needs your separate permission. To turn it off for this share, tap “Stop tapping”. An action already sent to the accessory will finish, but the next one won’t start.
- **End sharing**: SaySo sends no more images. Once your service is told, it deletes any image it still holds from that share.

For these, end sharing first:

- **Withdraw consent**: Settings > Screen sharing consent > “Withdraw consent”. This doesn’t delete what has already been sent.
- **Clear records on your iPhone**: Settings > Manage data > “Clear local diagnostic records”.
- **Disconnect**: Settings > Service connection > “Disconnect SaySo service”. Your iPhone forgets the connection and asks your service to delete it and any stored image. If the request doesn’t get through, the old connection stays there. To clear it, select “Disconnect my other iPhones” the next time you connect. That disconnects your other iPhones too. On Cloudflare, your service turns off the old connection instead of deleting it. If the request doesn’t get through, delete the service.
- **Remove the accessory**: Settings > SaySo accessory > “Remove accessory”.

Delete these outside SaySo:

- **Conversations and images ChatGPT or Claude has received**: delete them there.
- **Your private SaySo service**: if it’s in your ChatGPT account, open Sites in ChatGPT on the web or desktop and follow the steps to delete it. If it’s on Cloudflare, delete “sayso” in your Cloudflare account. We can’t delete it for you, but we can help by email.

**What can’t be deleted yet.** SaySo has no button that deletes everything in your private service. The technical log and past connection requests stay after you disconnect, and SaySo can’t delete the hosting platform’s backups. Before you delete the app, use “Disconnect SaySo service” and “Remove accessory” in Settings. Even then, some items in your iPhone’s secure storage, such as your consent and monthly count, may remain.

## Contacting Support {#contacting-support}

Emailing **saysoapp.help@gmail.com** is optional. We receive your email address, sender name, what you write and any attachments. If Mail is set up on your iPhone, “Write email” in SaySo attaches your diagnostic records. To write without them, use “Copy email”. Please don’t send passwords, payment details or screenshots that show private information.

We use what you send only to reply to you and fix the problem. We don’t use it for advertising or sell it.

We may use AI tools from Anthropic (Claude) and OpenAI (ChatGPT and Codex) to read your email and attachments and draft replies. We’ve turned off the settings that let them train their models on this content. Google (Gmail) hosts our mailbox.

**When we delete it.** We delete the copies we control within 30 days after the problem is solved or you ask us to, or within 60 days of the last email if the conversation stops. We delete them no later than 3 months plus 30 days after your last email, unless the law requires us to keep something or we need it for a legal claim. Google and the AI providers may take longer, and we can’t take back what they’ve received.

## 4. Your rights and changes

Without your consent, ChatGPT can’t see your screen through SaySo.

You can ask to see, correct or delete the support information we hold about you. You may have other rights where you live, and you can complain to us or your local privacy regulator.

SaySo is not directed to children under 13.

If we change this policy, we’ll update this page and its effective date. We’ll tell you about significant changes, such as a new use of your data, in the app or on this website before they take effect.`,
  zh: `这份政策说明 SaySo 怎样处理你的数据，适用于美国、加拿大、新加坡、马来西亚、澳大利亚、新西兰和台湾。除非另外写明，说 ChatGPT 的地方也适用于 Claude。

## 一眼看懂 {#at-a-glance}

- 共享时，SaySo 让 ChatGPT 看到你的 iPhone 屏幕。你同意并开始共享之前，不会发出任何屏幕画面。
- 画面先到你自己的 ChatGPT 账号（由 OpenAI 托管）或 Cloudflare 账号里的私人 SaySo 服务，再到 ChatGPT 或 Claude（Anthropic）。用 Claude 时，服务一定在 Cloudflare 上。
- 画面不会自动发给 SaySo 开发者，也不经过开发者运营的服务器。
- 正常情况下，ChatGPT 取走画面后，你的服务就会把它清掉。有些画面可能留得更久，没有保证的上限。服务在 Cloudflare 上的，不保存画面。
- 输入或查看卡号、密码、验证码之前，先结束共享。请自己输入，不要让 ChatGPT 替你输入。

## 1. 收集什么，发到哪里

**屏幕画面。** ChatGPT 每次要看屏幕，SaySo 发一张图；每次要做动作也发一张，没做成也会发。图里可能有屏幕上的任何内容，包括其他 App、通知和别人发来的消息。SaySo 不把图保存到手机存储里，也不录你的声音。

**私人服务里存什么。** 屏幕画面，ChatGPT 替你打的字，点按、滚动或拖动的位置，你的 ChatGPT 账号标识，每台 iPhone 的连接记录，连接请求和技术日志。服务在 Cloudflare 上的，只存连接记录和技术日志。

**手机上存什么。** 连接密钥、你的同意记录和设置、每月免费“帮你点”的次数、SaySo Pro 的到期时间、共享的次数、第一次共享和上次请你评分的时间，以及诊断记录。

**日志和记录里有什么。** 时间、SaySo 做了什么、结果、出错原因、图片大小和随机编号，没有屏幕画面、打出的文字内容和点按位置。服务不在 Cloudflare 上的，技术日志里还有你的 ChatGPT 账号标识。手机上的诊断记录里还有配对和购买的结果、打了几个字、图片方向、手机型号、剩余内存，以及 SaySo、系统和配件程序的版本。

**用来做什么。** SaySo 只用这些数据让 ChatGPT 看到屏幕、完成你要它做的事、保持连接、核对方案和免费次数、决定什么时候请你评分，以及查找问题。

**谁能看到。** 在 ChatGPT 账号里，你的服务是一个 ChatGPT 站点（Site），谁能进去由站点的共享设置和工作区权限决定。在 Cloudflare 上，看谁能用你的 Cloudflare 账号。单位或学校的管理员可能有权进入。不要给 SaySo 站点添加编辑者，他们能看到里面的数据。

开发者不能自行进入你的服务。App Store 隐私标签仍列出这些数据，是因为你的服务会保存它们，你也可能把诊断记录发给我们。

**第三方的保护。** OpenAI、Anthropic、Cloudflare、Google 和 GitHub 都公开承诺用安全措施保护你的数据。这一点上，它们给你的保护和我们同等。保存多久、怎样使用，按它们各自的政策。我们和它们可能在你所在地以外处理数据。

**购买。** 付款由苹果处理。SaySo 在你的 iPhone 上核对订阅，不会把交易或收据发给你的 SaySo 服务或开发者。苹果给开发者的销售报告里没有你的姓名。你把诊断记录发给我们时，我们会看到里面的购买结果。

**本网站和更新提醒。** 本网站只在你的浏览器里记住语言和深浅色设置。SaySo 还会从本网站读一个很小的版本文件，不会带上你的画面、账号或任何标识。不管是你打开本网站，还是 SaySo 读这个文件，托管本网站的 GitHub 都会记下你的 IP 地址。

{visits} **网站访问统计。** 我们用 GoatCounter 了解大家怎么找到和使用本网站。它会记下看了哪一页、什么时候、有没有点 App Store 或配件安装按钮、从哪里来（包括链接里的来源标记）、国家或地区、浏览器、系统和屏幕宽度。它不用 cookie，也不在你的浏览器里存东西。你的 IP 地址和浏览器信息最多在内存里放 8 小时，用来认出重复访问，GoatCounter 不会存你的 IP 地址。数据放在芬兰和德国的服务器上。

## 2. 保存多久

- **屏幕画面**：正常情况下，ChatGPT 取走图后，服务就把它从数据库里清掉。如果没清掉，或者托管平台留有备份，图可能留得更久，没有保证的上限。如果你以后不再用这个服务，留在里面的图可能一直都在。
- **打的字和点按位置**：iPhone 报回结果时，就从服务里清掉。没有报回时，可能留得更久，没有保证的上限。
- **连接记录**：保留到你在那台 iPhone 上断开服务，或者以后连接时勾选“断开其他 iPhone”。以前的连接请求会留到你下次确认新的连接。
- **技术日志**：按条数限制，没有固定的时间上限。
- **手机上的诊断记录**：最多留约 2 MB，满了先删最早的。24 小时没有新记录时，App 的记录在下次重新启动 SaySo 时删除，共享时的记录在下次开始共享时删除。
- **服务在 Cloudflare 上的**：画面、打的字和点按位置只在服务的内存里短暂停留，不保存。连接记录在断开后也会留着，删掉服务才会消失。

托管平台的日志和备份保存多久，我们还没有确认。

## 3. 怎么停，怎么删

- **停止帮你点**：帮你点需要你另外允许。这次共享不想让它再点，就点“停止帮你点”。已经发给配件的动作会做完，下一个不会再做。
- **结束共享**：SaySo 不再发图。服务收到通知后，会删掉这次共享还留着的图。

下面几样，要先结束共享：

- **撤回同意**：设置 → 屏幕共享同意 →“撤回同意”。已经发出的内容不会因此删除。
- **清除手机上的记录**：设置 → 数据管理 →“清除本机诊断记录”。
- **断开服务**：设置 → 服务连接 →“断开 SaySo 服务”。这台 iPhone 会删掉连接信息，并请服务删掉这个连接和还留着的图。如果请求没送到，旧连接会留在服务里。下次连接时勾选“断开其他 iPhone”就能清掉，你的其他 iPhone 也会断开。服务在 Cloudflare 上的，旧连接只是停用，不会删掉；如果请求没送到，就把服务删掉。
- **移除配件**：设置 → SaySo 配件 →“移除配件”。

下面两样，要在 SaySo 外面删：

- **ChatGPT 或 Claude 已经收到的对话和图**：到它们里面删。
- **私人 SaySo 服务**：在 ChatGPT 账号里的，用 ChatGPT 网页版或桌面版打开 Sites，照页面上的步骤删除；在 Cloudflare 上的，到你的 Cloudflare 账号里删掉 sayso。我们不能替你删，但可以写邮件教你怎么做。

**目前删不到的。** SaySo 里没有一键删光私人服务的按钮。断开服务后，技术日志和以前的连接请求还会留着。平台的备份，SaySo 删不到。删除 App 前，先断开服务、移除配件。即使这样，iPhone 安全存储里的一些条目仍可能保留，例如你的同意记录和每月次数。

## 联系支持 {#contacting-support}

写信到 **saysoapp.help@gmail.com** 是自愿的。我们会收到你的邮箱地址、邮件上显示的名字（如有）、你写的内容和附件。手机设置了“邮件”时，SaySo 的“写邮件”会附上诊断记录；不想附上，就用“复制邮箱”。请不要发送密码、付款资料或截图里的私密内容。

你发来的内容只用来回复你和修复问题。我们不拿它做广告，也不出售。

我们可能用 Anthropic（Claude）和 OpenAI（ChatGPT 和 Codex）的 AI 工具读你的邮件和附件、起草回复。我们已在设置里关闭“用这些内容训练模型”。支持邮箱由 Google（Gmail）托管。

**多久删除。** 问题解决后，或者你要求删除后，我们在 30 天内删掉能控制的副本；邮件往来停了的，在最后一封邮件后 60 天内删掉。不管哪种情况，最迟在你最后一次来信后 3 个月加 30 天内删掉；法律要求保存，或处理法律主张需要的除外。Google 和 AI 服务商可能删得更慢，他们已经收到的内容，我们收不回来。

## 4. 你的权利和修改

你不同意共享，ChatGPT 就不能通过 SaySo 看你的屏幕。

你可以要求查看、更正或删除我们保存的与你有关的支持信息。你所在地的法律可能还给了你其他权利。你可以向我们投诉，也可以向当地的隐私监管机构投诉。

SaySo 不面向 13 岁以下儿童。

这份政策如有修改，我们会在本页发布新版本并更新生效日期。重大修改（例如数据的新用途），我们还会在生效前通过 App 或本网站告诉你。`,
};

/** Terms. */
export const termsText = {
  en: `SaySo lets ChatGPT see your shared iPhone screen and, with an accessory, tap for you. What these terms say about ChatGPT also applies to Claude. Please read these notices before you use it. SaySo is independent and not affiliated with, endorsed by or sponsored by Anthropic, OpenAI, Cloudflare, M5Stack or Apple.

## 1. About these terms

These terms cover the SaySo app, your SaySo service and the SaySo accessory software. Apple’s [standard Licensed Application End User License Agreement](https://www.apple.com/legal/internet-services/itunes/dev/stdeula/) also applies to the app. These terms add to it, and both apply when you use SaySo.

## 2. ChatGPT can make mistakes

ChatGPT can misread your screen, misunderstand you, or tap or type the wrong thing. Watch while it works, and tap “Stop tapping” whenever something looks wrong. Don’t use SaySo when you can’t step in and fix a mistake in time.

Do the last step yourself for anything that pays, places an order, transfers money, sends a message, deletes something, or changes account or security settings. ChatGPT is instructed to leave the last step to you when paying, ordering, sending or deleting, but we can’t guarantee it always will. End sharing before you enter card numbers, passwords or verification codes, and enter them yourself.

## 3. When not to use SaySo

In an emergency, contact emergency services yourself. Don’t use SaySo while driving, for medical decisions, for actions with serious legal or financial consequences, or for anything where a mistake could put someone’s safety at risk.

## 4. Your responsibility

You’re responsible for how you use SaySo and for what you ask ChatGPT to do on your phone, including the steps you confirm. Follow the rules of the apps and websites you use with it. Some apps don’t allow automated use, so check first. This doesn’t limit the rights described in section 7.

## 5. Third-party services

OpenAI, Anthropic, Cloudflare, Apple and M5Stack each have their own terms, which apply when you use their products. Anthropic requires Claude users to be at least 18. Your SaySo service runs in your own ChatGPT or Cloudflare account, so OpenAI’s or Cloudflare’s rules cover its availability, any costs and how the hosting platform keeps data. If one of these companies changes or stops a feature SaySo relies on, SaySo may stop working. Apple handles SaySo Pro payments, renewals and refunds. OpenAI and Anthropic bill any ChatGPT or Claude plan separately.

## 6. The accessory and its software

Tapping needs an M5Stack AtomS3 Lite (C124), which you buy separately from a third party. You install the SaySo accessory software on it from a browser on a computer, following the steps on this website, at your own risk. If you modify the accessory or install unofficial software, SaySo may not work or may act unexpectedly, and you’re responsible for the results.

## 7. Provided “as is”

To the fullest extent the law allows, SaySo is provided “as is” and “as available”. We don’t promise that it will always be available, work without interruption or be free of errors. To the extent the law allows, we aren’t liable for indirect or consequential losses, such as lost profits or lost data. Nothing in these terms limits liability that the law doesn’t allow us to limit, such as for death or personal injury caused by negligence, or for fraud. Nothing in these terms limits rights you have under the consumer laws where you live that can’t be excluded, such as the consumer guarantees in Australia and New Zealand.

## 8. Changes

We may update these terms. The effective date at the top shows when they last changed. If we make a significant change, we’ll tell you in the app or on this website at least 30 days before it takes effect. If you don’t agree, you can stop using SaySo and cancel SaySo Pro in your Apple Account settings. If you keep using SaySo after a change takes effect, the updated terms apply.`,
  zh: `SaySo 让 ChatGPT 看到你共享的 iPhone 屏幕，接上配件后还能帮你点。本条款说 ChatGPT 的地方，也适用于 Claude。使用前请先读一读这些提示。SaySo 是独立产品，与 Anthropic、OpenAI、Cloudflare、M5Stack、Apple 没有关联，也未获其认可或赞助。

## 1. 关于本条款

本条款适用于 SaySo App、你的 SaySo 服务和 SaySo 配件程序。App 同时适用苹果的[标准最终用户许可协议（EULA）](https://www.apple.com/legal/internet-services/itunes/dev/stdeula/)。本条款是对它的补充，你使用 SaySo 时两者都适用。

## 2. ChatGPT 会犯错

ChatGPT 可能看错屏幕、理解错你的意思，也可能点错、输错。它操作时请看着，觉得不对就随时点“停止帮你点”。如果你没法及时出手纠正，就不要用 SaySo。

付款、下单、转账、发消息、删除，或者修改账号和安全设置，最后那一下请你自己点。其中付款、下单、发送和删除，ChatGPT 被要求把最后一步留给你，但我们没法保证每次都会。输入卡号、密码和验证码之前先结束共享，再自己输入。

## 3. 这些场合不要用

遇到紧急情况，请自己直接联系紧急救援。开车时不要用；看病用药的决定、法律或财务上后果重大的操作，以及出错可能危及安全的事，也不要用 SaySo。

## 4. 你的责任

你怎么用 SaySo、让 ChatGPT 在你手机上做什么（包括你确认的每一步），由你负责。请遵守你用 SaySo 操作的各个 App 和网站的规则。有些 App 不允许自动操作，用之前请先确认。这不影响第 7 节所说的权利。

## 5. 第三方服务

OpenAI、Anthropic、Cloudflare、Apple、M5Stack 各有自己的条款，用到它们的产品时按各自的条款执行。Anthropic 要求 Claude 用户年满 18 岁。你的 SaySo 服务运行在你自己的 ChatGPT 或 Cloudflare 账号里，所以它能不能用、有没有费用，以及托管平台怎样保存数据，按 OpenAI 或 Cloudflare 的规则。这几家公司如果调整或停用 SaySo 依赖的功能，SaySo 可能就用不了了。SaySo Pro 的付款、续费和退款由苹果处理；ChatGPT 和 Claude 的付费套餐，由 OpenAI 和 Anthropic 分别收费。

## 6. 配件和配件程序

要让 ChatGPT 帮你点，需要一个 M5Stack AtomS3 Lite（C124），由你另外向第三方购买。你按本网站的步骤，在电脑上用浏览器给它装上 SaySo 配件程序，安装风险由你自己承担。如果改装配件或装入非官方程序，SaySo 可能用不了或做出意外操作，后果由你自己负责。

## 7. 按现状提供

在法律允许的最大范围内，SaySo 按“现状”和“现有可用状态”提供。我们不保证它始终可用、不中断或没有错误。在法律允许的范围内，对间接损失或后果性损失（比如利润损失、数据丢失），我们不承担责任。法律不允许限制的责任（比如因过失造成的人身伤亡，或欺诈），本条款不作限制。你所在地消费者法律赋予、不能排除的权利（比如澳大利亚和新西兰的消费者保障），不受本条款影响。

## 8. 更新

本条款可能会更新。页面顶部的生效日期就是最近一次修改的日期。如有重大修改，我们会在生效至少 30 天前通过 App 或本网站告诉你。你不同意的，可以停止使用 SaySo，并在 Apple 账户设置里取消 SaySo Pro。修改生效后你继续使用 SaySo，就适用新版本。`,
};

const blocks = (text) =>
  text
    .trim()
    .split("\n")
    .reduce((all, line) => {
      if (!line) return [...all, null];
      const [, number, item] = line.match(/^(\d+\.|-) (.*)$/) ?? [];
      const last = all.at(-1);
      if (item === undefined) return [...all, { type: "p", text: line }];
      if (last?.items) {
        last.items.push(item);
        return all;
      }
      // A line right above a list, without an empty line between, introduces it.
      if (last) last.leads = true;
      return [...all, { type: number === "-" ? "ul" : "ol", items: [item] }];
    }, [])
    .filter(Boolean);

/** Splits a text into what stands before the first heading and its sections. Marked paragraphs need their mark in `shown`. */
export function documentParts(text, shown = []) {
  const [intro, ...sections] = text.split(/^## /m);
  const read = (part) =>
    blocks(part).flatMap((block) => {
      const [, mark, rest] = block.text?.match(/^\{(\w+)\} (.*)$/) ?? [];
      return !mark
        ? [block]
        : shown.includes(mark)
          ? [{ ...block, text: rest }]
          : [];
    });
  return {
    intro: read(intro),
    sections: sections.map((section) => {
      const [, title, id] = section.match(/^(.*?)(?: \{#([\w-]+)\})?\n/);
      return { title, id, blocks: read(section.slice(section.indexOf("\n"))) };
    }),
  };
}
