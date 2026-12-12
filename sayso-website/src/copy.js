import { serviceDefinition, sharingInstructions } from "./installation.js";
// Terminology: see your screen=看屏幕; tapping for you=帮你点; Stop tapping=停止帮你点; End sharing=结束共享.
import { requirements, requirementGroups } from "./requirements.js";

// Single source for the Terms and Privacy effective date. Change only here if release slips past 2026-12-12.
export const documentsEffectiveDate = { en: "December 12, 2026", zh: "2026 年 12 月 12 日" };

const appNameNote = "打开 App 要用英文名或拼音，中文 App 名的支持在完善中。";
const finalTapNote = {
  en: "ChatGPT is told to stop at the final button and let you tap it. It usually does, but this isn’t guaranteed, so check before every tap.",
  zh: "ChatGPT 会按要求停在最后一个按钮，让你自己点。通常会这样做，但不能保证，所以每次点之前请看一眼。",
};

const approveSub = {
  en: "**Tap “Allow” or “Decline” on the card.** Saying “yes” doesn’t count.",
  zh: "**在卡片上点“允许”或“拒绝”。** 口头说“同意”不算。",
};

const uncertainResult = {
  en: "Check the result in the app before you try again. Avoid repeated attempts while the result is unclear.",
  zh: "先到相关 App 里核对结果。结果不明时，请勿反复重试。",
};

export const copy = {
  "en": {
    "home": "Home",
    "start": "Get started",
    "guides": "Guides",
    "firmware": "Set up the accessory",
    "github": "GitHub",
    "privacy": "Privacy",
    "terms": "Terms",
    "termsDocument": {
      title: "Terms and important notices",
      effectiveDate: `Effective date: ${documentsEffectiveDate.en}`,
      intro: "SaySo lets ChatGPT see your shared iPhone screen and, with an accessory, tap for you. Please read these notices before you use it. SaySo is an independent tool made by an individual developer. It is not affiliated with OpenAI, M5Stack or Apple.",
      resources: "Related links",
      openaiTerms: "OpenAI Terms of Use",
      sections: (supportEmail) => [
        ["1. About these terms", {
          blocks: [{
            type: "p",
            link: {
              before: "These terms cover the SaySo app, your private SaySo service and the SaySo accessory firmware. Apple’s ",
              label: "Standard Licensed Application End User License Agreement",
              route: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
              after: " also applies to the app. These terms add to it, and both apply when you use SaySo.",
            },
          }],
        }],
        ["2. AI can make mistakes", "ChatGPT can misread your screen, misunderstand what you ask, or tap or type the wrong thing. Watch while it works, and tap “Stop tapping” in SaySo whenever something looks wrong. Don’t use SaySo when you can’t step in and fix a mistake in time."],
        ["3. Do the last step yourself", "For anything that pays, places an order, transfers money, sends a message, deletes something, or changes account or security settings, tap the final button yourself. SaySo and ChatGPT are instructed to stop and let you confirm before these steps, but we can’t guarantee they always will. Enter card numbers, passwords and verification codes yourself."],
        ["4. When not to use SaySo", "In an emergency, contact emergency services yourself. Don’t use SaySo for medical decisions, while driving, or for anything where a mistake could put someone’s safety at risk. Don’t use it for actions with serious legal or financial consequences."],
        ["5. Your responsibility", "You’re responsible for how you use SaySo and for what you ask ChatGPT to do on your phone, including the steps you confirm. Follow the rules of the apps and websites you use with it. Some apps don’t allow automated use, so check before you use SaySo with them. This doesn’t limit the rights described in section 8."],
        ["6. Third-party services", "ChatGPT and other OpenAI services, Apple and M5Stack each have their own terms, which apply when you use their products. Your SaySo service runs in your own ChatGPT account. Its availability, any costs and how the hosting platform keeps data follow OpenAI’s rules. For how the SaySo service itself cleans up data, see section 4 of the privacy policy. If OpenAI changes or stops a feature SaySo relies on, SaySo may stop working. Apple handles SaySo Pro payments, renewals and refunds, and any ChatGPT plan is billed separately by OpenAI."],
        ["7. The accessory and its firmware", "To let ChatGPT tap for you, you need an M5Stack AtomS3 Lite (C124), which you buy separately from a third party. You install the SaySo firmware on it from a browser on a computer, following the steps on this website, at your own risk. If you modify the accessory or install unofficial firmware, SaySo may not work or may act unexpectedly, and you’re responsible for the results."],
        ["8. Provided “as is”", "To the fullest extent the law allows, SaySo is provided “as is” and “as available”. We don’t promise that it will always be available, work without interruption or be free of errors. To the extent the law allows, we aren’t liable for indirect or consequential losses, such as lost profits or lost data. Nothing in these terms limits liability that the law doesn’t allow us to limit, such as for death or personal injury caused by negligence, or for fraud. Nothing in these terms limits rights you have under the consumer laws where you live that can’t be excluded, such as the consumer guarantees in Australia and New Zealand."],
        ["9. Changes and contact", `We may update these terms. The effective date at the top shows when they last changed. If we make a significant change, we’ll tell you in the app or on this website at least 30 days before it takes effect. If you don’t agree, you can stop using SaySo and cancel SaySo Pro in your Apple Account settings. If you keep using SaySo after a change takes effect, the updated terms apply. Questions: ${supportEmail}. Please don’t send passwords, pairing codes or private information shown in screenshots.`],
      ],
    },
    "support": "Troubleshooting",
    "licenses": "Licenses",
    "buy": "Where to buy the accessory",
    "requirements": "What you’ll need",
    "skip": "Skip to content",
    "menu": "Open navigation",
    "closeMenu": "Close navigation",
    "theme": "Switch appearance",
    "language": "切换到中文",
    "headline": "Let ChatGPT see your iPhone screen.",
    "subtitle": "Add a small accessory, and it can tap for you too.",
    "finalTapNote": finalTapNote.en,
    "comparisonTitle": "What does SaySo add?",
    "comparisonDisclaimer": "SaySo is an independent third-party tool and is not affiliated with OpenAI.",
    "feesTitle": "Costs and free sessions",
    "download": "Download SaySo",
    "qrLabel": "Scan to download SaySo",
    "checkAll": "See what you’ll need",
    "everyday": [
      "Those little things you get stuck on,",
      "just ask for a hand."
    ],
    "chooseScene": "Pick a scene to see how SaySo can help.",
    "scenes": [
      [
        "Find my bus",
        "Accessory required"
      ],
      [
        "Order food",
        "Accessory required"
      ],
      [
        "Reply to a message",
        "Accessory required"
      ],
      [
        "Understand a setting",
        "No accessory needed"
      ]
    ],
    "portrait": "Portrait demo",
    "scenePending": "This is an illustration, not a recording.",
    "playback": "Muted by default · Captions on · Pause anytime",
    "play": "Play video",
    "pause": "Pause video",
    "mute": "Mute video",
    "unmute": "Unmute video",
    "mediaError": "This video could not be loaded. Try again or choose another scene.",
    "retry": "Try again",
    "privacyShort": `${serviceDefinition.en} Your screen goes to your own private service in your ChatGPT account, hosted by OpenAI, and to ChatGPT itself — it isn’t sent to the developer or through any server the developer runs.`,
    "privacyLink": "Where do your screen images go?",
    "disclaimer": "SaySo is an independent tool that works with ChatGPT. It is not affiliated with OpenAI, M5Stack or Apple.",
    "flashDisclaimer": "SaySo is an independent tool that works with ChatGPT. It is not affiliated with OpenAI, M5Stack or Apple.",
    "betaJoin": "Join the beta on TestFlight",
    "betaPending": "Beta sign-up opens soon",
    "beforeSub": "Helping a family member set up? Use their own iPhone and ChatGPT account.",
    "need": "What you’ll need",
    "screenGroup": "Everyone needs",
    "controlGroup": "To let SaySo tap, also add",
    "viewCompat": "Check the compatibility list",
    "startPrerequisite": requirements.en.setupSummary,
    "controlCompatibility": "The compatibility list shows which iPhone and iOS combinations have been tested for tapping.",
    "detailsTitle": "A few more details",
    "resume": "Stuck? Start here",
    "approve": "When ChatGPT asks for permission",
    "approveSub": approveSub.en,
    "connectedNote": "Connecting to ChatGPT doesn’t share your screen automatically. Tap “Start sharing” in SaySo when you’re ready.",
    "guidesTitle": "A few things to know",
    "guidesSub": "First time? Start with Connect ChatGPT in SaySo.",
    "guideSections": [
      [
        "Talk, and stay in your app",
        "Start Voice in ChatGPT, then stay in the app you need help with and ask, such as “What does this switch do?” Typing doesn’t work for this: while you type, ChatGPT sees its own screen."
      ],
      [
        "You can stop at any time",
        "Want it to stop? Open SaySo and tap “Stop tapping”. It works straight away, even without an internet connection, and doesn’t wait for ChatGPT. When you’re done, tap “End sharing” on the SaySo home screen. You can always stop, even after your free sessions run out."
      ],
      [
        "Watch for tricks on screen",
        "Text on websites, in messages or in notifications can try to trick ChatGPT into tapping or typing something you didn’t ask for. Watch your screen while tapping is allowed. Before you open a banking, payment or shopping app you don’t want ChatGPT to use, tap “Stop tapping” in SaySo. If you don’t want ChatGPT to see it either, tap “End sharing”."
      ],
      [
        sharingInstructions.en.title,
        {
          "blocks": [
            {
              "type": "ol",
              "items": sharingInstructions.en.steps
            },
            {
              "type": "p",
              "text": sharingInstructions.en.accessoryPrompt
            },
            {
              "type": "p",
              "text": sharingInstructions.en.end
            }
          ]
        }
      ],
      [
        "When ChatGPT asks for permission",
        approveSub.en
      ],
      [
        "The final tap is yours",
        {
          "blocks": [
            {
              "type": "p",
              "text": finalTapNote.en
            },
            {
              "type": "p",
              "text": uncertainResult.en
            }
          ]
        }
      ],
      [
        "Enter card details and passwords yourself",
        "Please enter bank card numbers, passwords and verification codes yourself. Don’t ask SaySo to fill them in."
      ],
      [
        "Some screens stay hidden",
        "Banking and payment apps, identity apps such as Singpass, company-managed apps and protected videos may hide their screens. Their notifications can still appear on the shared screen. Some identity apps show a message that screen recording isn’t allowed. SaySo will tell you when ChatGPT can’t see a protected screen and won’t try to bypass the protection. SaySo hides its own screen from ChatGPT. It also hides Apple purchase, subscription and Apple ID pages. Switch to the app you want help with before you ask."
      ],
      [
        "Hold your phone upright",
        "Tapping for you needs portrait mode, so hold your phone upright."
      ],
      [
        "Typing with SaySo",
        requirements.en.keyboardNote
      ]
    ],
    "officialDocs": "Official ChatGPT documentation",
    "firmwareTitle": "Set up the accessory",
    "firmwareSub": "Install SaySo on the accessory for free using your computer. You only need to do this once.",
    "installer": "Start installing",
    "firmwareBody": "Check that your phone is on the compatibility list first, so you can pair after installing. Then click “Start installing” in Chrome or Edge on your computer.",
    "compatTitle": "Compatibility list",
    "compatColumns": [
      "Use",
      "iPhone",
      "iOS"
    ],
    "screenMode": "Let ChatGPT see your screen",
    "controlMode": "Tapping",
    "buyTitle": "Get the right accessory",
    "buyIntro": "For tapping, you’ll need a USB-C iPhone (iPhone 15 or later) and the SaySo accessory. You’ll also need a USB-C data cable. The cable that came with your iPhone works if your computer has a USB-C port; otherwise use a USB-A to USB-C data cable.",
    "buyModel": "Look for: AtomS3 Lite (C124)",
    "buySub": "It’s a small white square with no screen. Similar-looking products won’t work: AtomS3 (with a screen), ATOM Lite (C008, the older one) and AtomS3R. If the model isn’t C124, don’t buy it.",
    "buyGroupOfficial": "Official store",
    "buyGroupUS": "United States",
    "buyGroupSG": "Singapore",
    "buyGroupAll": "Other countries · DigiKey",
    "officialShop": "M5Stack official store",
    "officialShopDesc": "Usually the cheapest, but often sold out. If it is, use one of the shops below.",
    "amazonUS": "Amazon US · M5Stack store",
    "amazonUSDesc": "Easiest option in the US. If the page offers more than one model, choose C124.",
    "amicus": "Amicus · authorized reseller",
    "amicusDesc": "Local shop in Singapore.",
    "amazonSG": "Amazon Singapore",
    "amazonSGDesc": "Usually pricier. Use it if Amicus is out of stock. The page also lists the old C008—choose C124.",
    "digikey": "DigiKey · C124",
    "digikeyDesc": "Authorized distributor that ships to the US, Canada, Singapore, Malaysia, Australia, New Zealand and Taiwan. Pick your country at the top of DigiKey’s site.",
    "vendor": "Visit product page",
    "buyNote": "The board itself usually costs about US$8–15. Prices and stock change, so check the shop’s page. DigiKey mainly serves engineers, so shipping one board can cost more than the board. Check the total with shipping and tax before you order.",
    "privacyTitle": "Privacy policy",
    "privacySub": `Effective date: ${documentsEffectiveDate.en}`,
    "draft": "This is a draft and has not been officially published. Items marked “Planned” have not been implemented yet.",
    "publisherLabel": "Publisher: ",
    "publisherPending": "BIN ZHAI",
    "privacyResources": "Service providers and your data",
    "openaiPrivacy": "OpenAI privacy policy",
    "githubPagesData": "GitHub Pages visitor data",
    "openaiDataControls": "ChatGPT data controls and deletion",
    "privacySections": [
      [
        "1. Where your screen goes",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "**Your own private SaySo service**: set up under your ChatGPT account and hosted by OpenAI. Access follows the Site’s sharing settings. In an organization’s ChatGPT workspace, administrators may be able to access members’ private Sites under the platform’s permissions.",
                "**ChatGPT**: to understand the screen and decide what to do next;",
                "**The developer**: does not handle it or receive it automatically. SaySo is an independent tool, not an OpenAI product."
              ]
            }
          ]
        }
      ],
      [
        "2. What information is processed",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "Everything visible on screen, including other apps, notifications (banners and Notification Center), Control Center and the app switcher. This may include personal information, such as messages from other people or bank alerts;",
                "Text recognized from the screen;",
                "Text you ask it to type;",
                "Records needed to run the service: device names, phone and accessory connection information, each action and its result, errors and timing;",
                "Your ChatGPT account identifier when connecting, and possibly the name or email in your account.",
                "During your first connection, when ChatGPT sets up a new private SaySo service, it stores three public fields from your iPhone’s connection request (the request ID, public key and creation time) in your private Site’s server configuration. The request expires 15 minutes after it was created on your iPhone and can be used only once. Keep the Site private while the request is active. If you give someone else access during that time, they may be able to confirm first and bind the service to their account."
              ]
            },
            {
              "type": "p",
              "text": "SaySo does not record your voice; when you speak in ChatGPT, OpenAI’s rules apply."
            },
            {
              "type": "p",
              "text": "**SaySo Pro subscriptions.** Apple handles payments, renewals and refunds through the App Store. SaySo checks your subscription and which features it unlocks on your iPhone using StoreKit. SaySo does not send your transactions, receipts or subscription status to the SaySo service or the developer."
            },
            {
              "type": "p",
              "text": "SaySo is not directed to children under 13."
            }
          ]
        }
      ],
      [
        "3. Where it is stored",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "**In your private SaySo service**: recent screens and service records;",
                "**On your iPhone**: connection keys (in the iPhone’s secure storage), settings, your consent records, diagnostic data and a free allowance ledger in Keychain.",
                "**In your iCloud key-value storage**: a random allowance ledger identifier for each installation, and the year, month and number of tapping sessions used. Devices on the same iCloud account combine those counts. If iCloud is unavailable, SaySo keeps the counts on your iPhone."
              ]
            },
            {
              "type": "p",
              "text": "The developer cannot automatically access your private SaySo service; we only see information you choose to send us. As the hosting provider, OpenAI processes this data under its own policies."
            },
            {
              "type": "p",
              "text": "The on-device ledger tracks usage, recent task and sharing identifiers, task timing and any input still awaiting confirmation. SaySo uses time from your authenticated SaySo service and your iPhone’s time zone to establish the allowance month. While the iPhone stays on, opening a new month also requires the service time to agree with elapsed time on the phone within ten minutes. After a restart, SaySo keeps using the previous month’s remaining allowance until a newer, verified Apple-signed time can confirm a new month."
            }
          ]
        }
      ],
      [
        "4. How long it is kept",
        {
          "blocks": [
            {
              "type": "p",
              "text": "SaySo normally stops letting ChatGPT read a shared screen image about 30 seconds after it reaches your SaySo service. If your screen stays the same while you share, ChatGPT may be able to read that image for longer. Some service records become eligible for removal or reduction after 1 to 7 days. They are processed when cleanup runs."
            },
            {
              "type": "p",
              "text": "Normally, the service keeps only the latest screen image for each phone. Recognized text can no longer be read after 15 seconds. When a new image replaces an older one, SaySo tries to delete the older image. After you end a share, its images may still be waiting for cleanup. The standard setup has no scheduled cleanup. Your service usually cleans up while you share your screen or while ChatGPT uses SaySo. If you stop using SaySo, the last image may stay in your private SaySo service indefinitely."
            },
            {
              "type": "p",
              "text": "Once an image expires, it can no longer be read through SaySo. Until it’s deleted, the image file is still in your private service. People or systems with direct access to that storage, such as OpenAI as the host, may still be able to retrieve it."
            },
            {
              "type": "p",
              "text": "To remove your private SaySo service, first end sharing in SaySo, then tap “Disconnect SaySo service” in Settings and delete your private SaySo service in ChatGPT. When you disconnect, the service tries to delete this phone’s screenshots and some records. We haven’t verified how or when the host clears that service’s data and backups after you delete it (see [section 6](#section-6)). Use ChatGPT’s data controls for anything already in a conversation. See [section 5](#section-5) and [section 6](#section-6)."
            },
            {
              "type": "ul",
              "items": [
                "Cleanup can be delayed or fail, and there is currently no guaranteed maximum retention time.",
                "Released versions of the SaySo app (including the TestFlight beta) and the SaySo service installed from the standard package do not turn on diagnostic features that save extra screen images or action records. Those features exist only in internal development builds.",
                "Text you ask SaySo to type: the original text is deleted when the action finishes. If the action times out, the text stays until cleanup runs.",
                "Older versions could save a short message with a screen-viewing request. The request expires after two minutes. Its message becomes eligible for cleanup 24 hours after it expires.",
                "Some service records, including action, pairing and device information, may contain content and have no fixed deletion time.",
                "Diagnostic records on your phone: rotate by count and size, with no guarantee of deletion within 24 hours."
              ]
            }
          ]
        }
      ],
      [
        "5. How to stop and delete",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "**Stop tapping**: tap “Stop tapping” in SaySo. It takes effect immediately on the phone. Screen sharing continues, and tapping stays off for this share unless you allow it again.",
                "**End sharing**. Tap “End sharing”. Screens stop uploading, and once your service gets the request, ChatGPT can no longer read this session’s screens. The images wait for a later cleanup (see [section 4](#section-4)). This does not delete all data.",
                "**End sharing when idle**: by default, SaySo automatically ends screen sharing after 15 minutes without SaySo activity in ChatGPT. You can change the idle setting in the SaySo app.",
                "**Clear phone diagnostics**: end sharing first, then open Settings → Manage data and tap “Clear local diagnostic records”;",
                "**Disconnect the service**: end sharing first, then go to Settings → “Disconnect SaySo service”. Connection information on the phone is deleted, and the service is asked to revoke this phone and clear some records and screenshots. If service cleanup fails, the phone still disconnects, with no option to retry afterward. You can delete your private SaySo service in ChatGPT. [See section 6](#section-6).",
                "**Remove the accessory**: end sharing first, then open Settings → SaySo accessory and tap “Remove accessory”. This iPhone will forget the accessory. If it’s plugged in, it forgets this iPhone too. Your SaySo service stays connected.",
                "Before deleting the SaySo app, use Settings in SaySo to disconnect your service and remove the accessory. Some data, such as items in secure storage, may remain after you delete the app. The Keychain allowance ledger and the iCloud usage copy are stored separately and may remain after you delete the app or disconnect the service."
              ]
            }
          ]
        }
      ],
      [
        "6. What cannot be deleted here yet",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "There is currently no one-tap option to delete all data in the private SaySo service. The private SaySo service belongs to your ChatGPT account and can be managed or deleted in ChatGPT;",
                "Use ChatGPT’s data controls to handle conversations, screens and tool results already received by ChatGPT;",
                "We have not verified how long the hosting platform keeps logs and backups, so we make no promise here;",
                "You need to delete files you export or save separately yourself."
              ]
            }
          ]
        }
      ],
      [
        "7. Planned (not implemented yet)",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "Automatically clean up service data when sharing ends or you disconnect, with a notice and retry option if cleanup fails;",
                "Reduce action records after 7 days, keep diagnostics for at most 24 hours and run this on schedule."
              ]
            },
            {
              "type": "p",
              "text": "We will update this policy once these changes are implemented and verified."
            }
          ]
        }
      ],
      [
        "8. Your choices",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "Before sharing starts, you will see who receives the screen; if the recipients change, you will be asked again;",
                "You can review or withdraw consent in Settings; withdrawing it ends sharing first;",
                "You choose separately whether to allow tapping. Tapping permission applies to the current share and ends with it. If you choose “Allow automatically”, SaySo can restore permission during the same share after a recoverable interruption once it checks the accessory again.",
                "Close anything you do not want it to see, or end sharing first. Notifications can appear at any time while sharing; for fewer, turn on a Focus such as Do Not Disturb before you share, and don’t open Notification Center;",
                "Enter card numbers, passwords and verification codes yourself. Some apps automatically hide sensitive screens, but not all do;",
                "If we change this policy, we’ll post the new version on this page and update the effective date. For significant changes, such as a new use of your data, we’ll also tell you in the app or on this website before they take effect."
              ]
            }
          ]
        }
      ],
      [
        "9. This website",
        {
          "blocks": [
            {
              "type": "p",
              "text": "This website only remembers language and light or dark theme settings in your browser; clearing site data resets them. GitHub Pages hosts the website, and GitHub logs visitor IP addresses for security. This website does not receive your iPhone screen. The SaySo app also reads a small update file from this website to show update notices. That request doesn’t include your screen, your account or any identifier, but GitHub may log the IP address it comes from."
            }
          ]
        }
      ],
      [
        "10. Contact us",
        {
          "blocks": [
            {
              "type": "p",
              "text": "saysoapp.help@gmail.com. Please do not send passwords, pairing codes or private information shown in screenshots."
            }
          ]
        }
      ]
    ],
    "supportBetaPending": "Beta sign-up opens soon. We’ll post the TestFlight link here when it opens.",
    "supportTitle": "SaySo support",
    "supportSub": "Installation, using SaySo, stopping and deleting data. Start here if you need help.",
    "supportPrivacyLink": "Read the privacy policy and deletion limits",
    "supportItems": [
      [
        "How do I join the beta?",
        null,
        "beta"
      ],
      [
        "What do I need?",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "An iPhone (iOS 17 or later) and internet access;",
                "ChatGPT Plus or higher;",
                "ChatGPT can see your screen on Lightning or USB-C iPhones without an accessory. Tapping for you requires a USB-C iPhone (iPhone 15 or later), a SaySo accessory and portrait mode."
              ]
            },
            {
              "type": "p",
              "link": { "before": "See ", "route": "firmware", "label": "Set up the accessory", "after": " for setup." }
            }
          ]
        },
        "need"
      ],
      [
        "How do I get started?",
        {
          "blocks": [
            {
              "type": "p",
              "link": {
                "before": "Open ",
                "route": "start",
                "label": "Get started",
                "after": " to install the SaySo app and connect ChatGPT."
              }
            },
            {
              "type": "ol",
              "items": sharingInstructions.en.steps
            },
            {
              "type": "p",
              "text": sharingInstructions.en.accessoryPrompt
            },
            {
              "type": "p",
              "text": sharingInstructions.en.end
            }
          ]
        },
        "start"
      ],
      [
        "Setting up the service in ChatGPT?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Use a Work conversation. The first setup takes about 5–10 minutes. If the link expires, return to SaySo and tap “Start again”."
            }
          ]
        },
        "setup"
      ],
      [
        "Can’t connect to ChatGPT or your SaySo service?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Check your network first, then make sure you’re signed in to the ChatGPT account where the SaySo service is installed. Work or school accounts may need administrator approval. Before you disconnect and start over, email us the message on screen. It helps us find the cause."
            },
            {
              "type": "p",
              "text": serviceDefinition.en
            }
          ]
        },
        "connect"
      ],
      [
        "Home says “Can’t reach SaySo”, but Service connection says “Service connected”?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Do this only if you deleted your SaySo service in ChatGPT, or it was turned off. Otherwise, check your internet connection and tap “Try again”. If you’re sharing, tap “End sharing” first. Open SaySo → Settings → “Service connection”, tap “Disconnect SaySo service”, and confirm. It works even if the service doesn’t respond. Then tap “Connect ChatGPT” to install it again."
            }
          ]
        },
        "service-deleted"
      ],
      [
        "How do I make it stop?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Open SaySo and tap “Stop tapping”. It takes effect immediately without waiting for ChatGPT, even while ChatGPT is waiting for your permission. It works even without an internet connection. Screen sharing continues."
            },
            {
              "type": "p",
              "text": "Text on websites, in messages or in notifications can try to trick ChatGPT into tapping or typing something you didn’t ask for. Watch your screen while tapping is allowed. Before you open a banking, payment or shopping app you don’t want ChatGPT to use, tap “Stop tapping” in SaySo. If you don’t want ChatGPT to see it either, tap “End sharing”."
            }
          ]
        },
        "stop"
      ],
      [
        "How do I end sharing?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Tap “End sharing” on SaySo’s home screen and look for “Sharing ended”. You can also check that the red screen-recording indicator at the top of the screen has disappeared. If it is still there, stop recording in Control Center. Tapping “Stop tapping” alone does not end sharing."
            }
          ]
        },
        "end-sharing"
      ],
      [
        "Does ChatGPT say it can’t see your screen?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Check that SaySo’s home screen shows “Screen sharing: On”. Connecting to ChatGPT doesn’t share your screen automatically; you need to tap “Start sharing”. If sharing is on, use Voice and stay in the app you’re asking about. If you type in ChatGPT, or if SaySo is on screen, ChatGPT can’t see that app (SaySo hides its own screen). If ChatGPT still says it can’t see your screen, ask it to look again."
            }
          ]
        },
        "see-screen"
      ],
      [
        "ChatGPT won’t tap?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Check these in order: SaySo’s home screen shows the accessory as connected; tapping is allowed (if SaySo shows “Allow tapping”, tap it); AssistiveTouch is on; your phone is upright; you’re in the app you want help with, not in SaySo. If SaySo says you’ve used this month’s free tapping sessions, seeing your screen still works."
            }
          ]
        },
        "tapping"
      ],
      [
        "Accessory not recognized?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Try a USB-C data cable and unlock the phone so SaySo can detect the accessory. In SaySo, open Settings → “SaySo accessory” and tap “Check connection”. Once the accessory is connected, tap “Allow tapping”."
            },
            {
              "type": "p",
              "link": { "before": "See ", "route": "firmware", "label": "Set up the accessory", "after": "." }
            }
          ]
        },
        "accessory"
      ],
      [
        "Accessory won’t pair?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Unlock your iPhone and keep SaySo open. If you tapped “Don’t Allow” when iPhone asked about local network access, allow it again for SaySo in iPhone Settings. When the light flashes, press the front button once."
            },
            {
              "type": "p",
              "link": { "before": "If SaySo shows “Paired with another iPhone”, see ", "route": "firmware", "flashHash": "pair-recovery", "label": "Pair with your iPhone", "after": "." }
            }
          ]
        },
        "pairing"
      ],
      [
        "Used this month’s free tapping sessions?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "Seeing your screen and stopping still work. Your free sessions renew next month, or SaySo Pro removes the limit. In the SaySo app, open Settings and choose “Subscription plans” under SaySo Pro."
            }
          ]
        },
        "free-sessions"
      ],
      [
        "How long are my screen images kept?",
        {
          "blocks": [
            {
              "type": "p",
              "text": "While you share, ChatGPT can see your current screen through the private SaySo service in your own ChatGPT account. Your screen images aren’t sent to the developer. SaySo normally stops letting ChatGPT read an image about 30 seconds after receiving it. If your screen stays the same while you share, the same image may be readable for longer."
            },
            {
              "type": "p",
              "text": "Once an image expires, it can no longer be read through SaySo. The file may remain in your private service, where people or systems with direct storage access, such as OpenAI as the host, may still be able to retrieve it. After you end sharing, the files may still be waiting for cleanup. If cleanup doesn’t finish and you stop using SaySo, the last image can stay indefinitely, with no guaranteed maximum retention time."
            },
            {
              "type": "privacy-reference",
              "parts": [
                "End sharing before opening anything private. When you’re done, tap “End sharing” while online so your service knows to stop ChatGPT from reading this session’s screens. To remove your private service, end sharing, tap “Disconnect SaySo service” in SaySo Settings, then delete your private SaySo service in ChatGPT. Use ChatGPT’s data controls for anything already in a conversation. See ",
                { "section": 4, "label": "sections 4–6" },
                " of the privacy policy."
              ]
            }
          ]
        },
        "retention"
      ],
      [
        "How do I delete data?",
        {
          "blocks": [
            {
              "type": "privacy-reference",
              "parts": [
                "First tap “End sharing” in SaySo, then open Settings and choose what you need: “Clear local diagnostic records”, “Disconnect SaySo service” or “Remove accessory”. Delete ChatGPT content using ChatGPT’s data controls. Not all data can be deleted yet; see ",
                { "section": 5, "label": "section 5" },
                " and ",
                { "section": 6, "label": "section 6" },
                " of the privacy policy."
              ]
            }
          ]
        },
        "delete"
      ],
      [
        "Unsure whether a payment, message or deletion went through?",
        {
          "blocks": [
            {
              "type": "p",
              "text": uncertainResult.en
            },
            {
              "type": "p",
              "text": finalTapNote.en
            }
          ]
        },
        "uncertain"
      ]
    ],
    "licensesTitle": "Source available",
    "licensesSub": "Licensed under FSL-1.1-ALv2.",
    "licensesBody": "Original SaySo website, installer frontend, MCP, plugin and skill source is available under FSL-1.1-ALv2. Copyright 2026 ZHAI BIN. Each covered version receives an additional Apache-2.0 license after two years. This is source-available software, not OSI-approved open source. Third-party licenses and SaySo trademark rights remain separate. The iOS app and ESP firmware source are not included.",
    "licenseFrontend": "Website dependencies and bundled font notices",
    "repoPending": "The public GitHub repository is not configured yet.",
    "repoOpen": "Open GitHub repository",
    "notFound": "Page not found",
    "notFoundDetail": "The link may be incorrect or the page may have moved.",
    "configError": "Site configuration could not be loaded. Downloads and media remain unavailable.",
    "sceneExamples": {
      "bus": [
        "When is the next bus home?",
        "It opens Maps and checks the route.",
        "It tells you when the next bus arrives."
      ],
      "food": [
        "Help me order from my usual place.",
        "It opens the food app and helps you choose dishes."
      ],
      "message": [
        "Reply to Sam: running 10 minutes late.",
        "It types the reply and stops before Send."
      ],
      "setting": [
        "What does this switch do?",
        "It looks at your screen and explains.",
        "Just looking, no tapping."
      ]
    },
    "exampleLabel": "Illustrative conversation",
    "sceneFinalTap": "You make the final tap",
    "guideExamples": {
      "bus": [
        "Getting around",
        "When is the next bus home?",
        "Find a route to the library."
      ],
      "food": [
        "Food",
        "Help me choose dinner.",
        "Stop at the final order button. I’ll tap it myself."
      ],
      "message": [
        "Messages",
        "Reply to Sam: running 10 minutes late.",
        "Write it, but stop before Send. I’ll send it myself."
      ],
      "subscription": [
        "Subscriptions",
        "Help me cancel my streaming plan on its website.",
        "Stop before the final cancel button. I’ll tap it myself."
      ],
      "setting": [
        "Settings",
        "What does this switch do?",
        "Explain this screen without tapping."
      ]
    },
    "trySaying": "Try saying",
    "needHelp": "Need help?",
    "viewSupport": "See the support page",
    "requirementsKeyboard": requirements.en.keyboardNote,
    "trademarkNotice": "SaySo trademark notice",
    "thirdPartyNotices": "Third-party notices",
    "compatUnverified": "Trying another USB-C iPhone? Tell us how it works.",
    "comparisonBody": "With the SaySo accessory, ChatGPT can also tap, type or scroll for you, and you can stop it in SaySo at any time.",
    "licensesIntro": "You can read SaySo’s source code.",
    "publisherType": "Individual developer ",
    "publisherContact": ". Contact: ",
    "privacyIntro": `${serviceDefinition.en} This policy covers SaySo in the United States, Canada, Singapore, Malaysia, Australia, New Zealand and Taiwan. Your screen goes to your own private service in your ChatGPT account, hosted by OpenAI, and to ChatGPT itself — it isn’t sent to the developer or through any server the developer runs.`,
    "supportContactTitle": "Contact us",
    "supportContactBody": {
      "blocks": [
        {
          "type": "p",
          "text": "saysoapp.help@gmail.com. Please include the version number from SaySo “Settings → Support & version”; do not send passwords or pairing codes."
        }
      ]
    }
  },
  "zh": {
    "home": "首页",
    "start": "开始使用",
    "guides": "使用指南",
    "firmware": "准备配件",
    "github": "GitHub",
    "privacy": "隐私",
    "terms": "条款",
    "termsDocument": {
      title: "使用条款与重要提示",
      effectiveDate: `生效日期：${documentsEffectiveDate.zh}`,
      intro: "SaySo 让 ChatGPT 看到你共享的 iPhone 屏幕，接上配件后还能帮你点。使用前请先读一读这些提示。SaySo 是个人开发者独立开发的工具，和 OpenAI、M5Stack、Apple 没有关联。",
      resources: "相关链接",
      openaiTerms: "OpenAI 使用条款",
      sections: (supportEmail) => [
        ["1. 关于本条款", {
          blocks: [{
            type: "p",
            link: {
              before: "本条款适用于 SaySo App、你的 SaySo 服务和 SaySo 配件固件。App 同时适用苹果的",
              label: "标准最终用户许可协议（EULA）",
              route: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
              after: "。本条款是对它的补充，你使用 SaySo 时两者都适用。",
            },
          }],
        }],
        ["2. AI 会犯错", "ChatGPT 可能看错屏幕、理解错你的意思，也可能点错、输错。它操作时请看着，觉得不对就随时在 SaySo 里点“停止帮你点”。如果你没法及时出手纠正，就不要用 SaySo。"],
        ["3. 最后一步你自己来", "付款、下单、转账、发消息、删除，或者修改账号和安全设置，最后那一下请你自己点。SaySo 和 ChatGPT 被要求在这些步骤前停下来等你确认，但我们没法保证每次都会停。卡号、密码和验证码请自己输入。"],
        ["4. 这些场合不要用", "遇到紧急情况，请自己直接拨打紧急求助电话。不要用 SaySo 做看病用药的决定，开车时不要用，出错可能危及安全的事也不要用。法律或财务上后果重大的操作，也不要交给它。"],
        ["5. 你的责任", "你怎么用 SaySo、让 ChatGPT 在你手机上做什么（包括你确认的每一步），由你负责。请遵守你用 SaySo 操作的各个 App 和网站的规则。有些 App 不允许自动操作，用之前请先确认。这不影响第 8 节所说的权利。"],
        ["6. 第三方服务", "ChatGPT 等 OpenAI 服务、Apple、M5Stack 各有自己的条款，用到它们的产品时按各自的条款执行。你的 SaySo 服务运行在你自己的 ChatGPT 账号里。它能不能用、有没有费用，以及托管平台怎样保存数据，按 OpenAI 的规则。SaySo 服务自己怎样清理数据，见隐私政策第 4 节。OpenAI 如果调整或停用 SaySo 依赖的功能，SaySo 可能就用不了了。SaySo Pro 的付款、续费和退款由苹果处理，ChatGPT 的套餐由 OpenAI 另外收费。"],
        ["7. 配件和刷机", "要让 ChatGPT 帮你点，需要一个 M5Stack AtomS3 Lite（C124），由你另外向第三方购买。你按本网站的步骤，在电脑上用浏览器给它刷入 SaySo 固件，刷机风险由你自己承担。如果改装配件或刷入非官方固件，SaySo 可能用不了或做出意外操作，后果由你自己负责。"],
        ["8. 按现状提供", "在法律允许的最大范围内，SaySo 按“现状”和“现有可用状态”提供。我们不保证它始终可用、不中断或没有错误。在法律允许的范围内，对间接损失或后果性损失（比如利润损失、数据丢失），我们不承担责任。法律不允许限制的责任（比如因过失造成的人身伤亡，或欺诈），本条款不作限制。你所在地消费者法律赋予、不能排除的权利（比如澳大利亚和新西兰的消费者保障），不受本条款影响。"],
        ["9. 更新和联系", `本条款可能会更新。页面顶部的生效日期就是最近一次修改的日期。如有重大修改，我们会在生效至少 30 天前通过 App 或本网站告诉你。你不同意的，可以停止使用 SaySo，并在 Apple 账户设置里取消 SaySo Pro。修改生效后你继续使用 SaySo，就适用新版本。有问题请写信到 ${supportEmail}。请不要发送密码、配对码或截图里的隐私信息。`],
      ],
    },
    "support": "遇到问题",
    "licenses": "许可说明",
    "buy": "去哪里买配件",
    "requirements": "需要准备什么",
    "skip": "跳转到正文",
    "menu": "打开导航",
    "closeMenu": "关闭导航",
    "theme": "切换外观",
    "language": "Switch to English",
    "headline": "让 ChatGPT 看你的 iPhone 屏幕。",
    "subtitle": "加个小配件，还能帮你点。",
    "finalTapNote": finalTapNote.zh,
    "comparisonTitle": "SaySo 多了什么？",
    "comparisonDisclaimer": "SaySo 是独立的第三方工具，与 OpenAI 无关联。",
    "feesTitle": "费用和次数",
    "appNameNote": appNameNote,
    "download": "下载 SaySo",
    "qrLabel": "扫码下载 SaySo",
    "checkAll": "看看需要准备什么",
    "everyday": [
      "那些让你犯难的小事，",
      "说一句，就有人帮你。"
    ],
    "chooseScene": "点一个场景，看看 SaySo 怎么帮你。",
    "scenes": [
      [
        "查公交",
        "需要配件"
      ],
      [
        "点外卖",
        "需要配件"
      ],
      [
        "回复消息",
        "需要配件"
      ],
      [
        "看懂设置",
        "无需配件"
      ]
    ],
    "portrait": "竖屏演示",
    "scenePending": "以下是示意，不是真实录像。",
    "playback": "默认静音 · 显示字幕 · 随时暂停",
    "play": "播放视频",
    "pause": "暂停视频",
    "mute": "关闭声音",
    "unmute": "打开声音",
    "mediaError": "视频加载失败，请重试或选择其他场景。",
    "retry": "重试",
    "privacyShort": `${serviceDefinition.zh}画面发到你自己 ChatGPT 账号里、由 OpenAI 托管的私人服务和 ChatGPT 本身，不会发给开发者，也不经过开发者运营的服务器。`,
    "privacyLink": "画面去了哪里？",
    "disclaimer": "SaySo 配合 ChatGPT 使用，是独立开发的工具，和 OpenAI、M5Stack、Apple 没有关联。",
    "flashDisclaimer": "SaySo 配合 ChatGPT 使用，是独立开发的工具，和 OpenAI、M5Stack、Apple 没有关联。",
    "betaJoin": "在 TestFlight 参加公测",
    "betaPending": "公测报名即将开放",
    "beforeSub": "帮家人设置？请用对方自己的 iPhone 和 ChatGPT 账号。",
    "need": "需要准备什么",
    "screenGroup": "所有人都需要",
    "controlGroup": "想让 SaySo 帮你点，还需要",
    "viewCompat": "看看兼容列表",
    "startPrerequisite": requirements.zh.setupSummary,
    "controlCompatibility": "兼容列表标出了已验证可以帮你点的 iPhone 机型和 iOS 版本。",
    "detailsTitle": "更多细节",
    "resume": "卡住了？看看这里",
    "approve": "ChatGPT 问你“是否允许”时",
    "approveSub": approveSub.zh,
    "connectedNote": "连上 ChatGPT 不会自动共享屏幕，需要时在 SaySo 里点“开始共享”。",
    "guidesTitle": "几件值得知道的事",
    "guidesSub": "第一次用，从 SaySo 里的“连接 ChatGPT”开始。",
    "guideSections": [
      [
        "开口说，人留在 App 里",
        "在 ChatGPT 里开启语音，然后一直停在要帮忙的 App 里提问，比如“这个开关是干什么的？”打字问不行：打字时 ChatGPT 看到的是它自己的界面。"
      ],
      [
        "随时都能停",
        "想让它停下来，打开 SaySo 点“停止帮你点”，马上生效，没有网络也行，不用等 ChatGPT。用完后，在 SaySo 首页点“结束共享”。免费次数用完了也照样能停。"
      ],
      [
        "小心屏幕上的诱导文字",
        "网页、消息、通知里的文字可能故意误导 ChatGPT，让它去点或输入你没让它做的事。允许帮你点期间请看着屏幕。打开不想让 ChatGPT 操作的银行、付款或购物 App 前，先在 SaySo 点“停止帮你点”；如果也不想让它看到，就点“结束共享”。"
      ],
      [
        sharingInstructions.zh.title,
        {
          "blocks": [
            {
              "type": "ol",
              "items": sharingInstructions.zh.steps
            },
            {
              "type": "p",
              "text": sharingInstructions.zh.accessoryPrompt
            },
            {
              "type": "p",
              "text": sharingInstructions.zh.end
            }
          ]
        }
      ],
      [
        "ChatGPT 问“是否允许”时",
        approveSub.zh
      ],
      [
        "最后一步，交给你",
        {
          "blocks": [
            {
              "type": "p",
              "text": finalTapNote.zh
            },
            {
              "type": "p",
              "text": uncertainResult.zh
            }
          ]
        }
      ],
      [
        "卡号和密码请自己填",
        "银行卡号、密码、验证码这类信息，请你自己输入，不要让 SaySo 代填。"
      ],
      [
        "有些画面它看不到",
        "银行、支付、Singpass 等身份认证 App、公司管理的 App 和受保护的视频可能会隐藏画面。这些 App 的通知仍可能出现在共享画面里。有些身份认证 App 会提示不允许录屏。ChatGPT 看不到受保护的画面时，SaySo 会告诉你，并尊重该应用的保护。SaySo 会对 ChatGPT 隐藏自己的画面。Apple 的购买、订阅和 Apple ID 页面也会隐藏。提问前先切到要帮忙的 App。"
      ],
      [
        "请竖着拿手机",
        "帮你点需要竖屏，请竖着拿手机。"
      ],
      [
        "打开 App 和打字",
        {
          "blocks": [
            { "type": "p", "text": appNameNote },
            { "type": "p", "text": requirements.zh.keyboardNote }
          ]
        }
      ]
    ],
    "officialDocs": "ChatGPT 官方说明",
    "firmwareTitle": "准备配件",
    "firmwareSub": "用电脑免费给配件装上 SaySo，只需一次。",
    "installer": "开始安装",
    "firmwareBody": "先确认手机在兼容列表里，装好后才能配对。然后在电脑上用 Chrome 或 Edge 点“开始安装”。",
    "compatTitle": "兼容列表",
    "compatColumns": [
      "用途",
      "iPhone",
      "iOS"
    ],
    "screenMode": "让 ChatGPT 看屏幕",
    "controlMode": "帮你点",
    "buyTitle": "买对配件",
    "buyIntro": "想让 ChatGPT 帮你点，需要 USB-C 接口的 iPhone（iPhone 15 及以后机型）和 SaySo 配件。还需要一根能传数据的 USB-C 线。电脑有 USB-C 口时用 iPhone 自带的线就行；只有 USB-A 口时，用 USB-A 转 USB-C 的数据线。",
    "buyModel": "认准：AtomS3 Lite（C124）",
    "buySub": "它是一块没有屏幕的白色小方块。外形相似的几款都不能用：AtomS3（带屏幕）、老款 ATOM Lite（型号 C008）和 AtomS3R。型号不是 C124 就别买。",
    "buyGroupOfficial": "官方店",
    "buyGroupUS": "美国",
    "buyGroupSG": "新加坡",
    "buyGroupAll": "其他国家和地区 · DigiKey",
    "officialShop": "M5Stack 官方商城",
    "officialShopDesc": "通常最便宜，但经常缺货。缺货时看下面的店。",
    "amazonUS": "亚马逊美国 · M5Stack 官方品牌店",
    "amazonUSDesc": "在美国最省事。页面上有多个型号时，选 C124。",
    "amicus": "Amicus · 授权经销商",
    "amicusDesc": "新加坡本地店。",
    "amazonSG": "亚马逊新加坡",
    "amazonSGDesc": "通常更贵，Amicus 缺货时再用。同一页面还有旧款 C008，请选 C124。",
    "digikey": "DigiKey · C124",
    "digikeyDesc": "授权经销商，可送到美国、加拿大、新加坡、马来西亚、澳大利亚、新西兰和台湾。在 DigiKey 网站顶部选择你所在的国家或地区。",
    "vendor": "查看商品",
    "buyNote": "板子本身一般约 8–15 美元。价格和库存会变，以商家页面为准。DigiKey 主要面向工程师，只买一个时运费可能比板子还贵。下单前看清含运费和税的总价。",
    "privacyTitle": "隐私政策",
    "privacySub": `生效日期：${documentsEffectiveDate.zh}`,
    "draft": "这是草稿，还没正式发布。标着“计划中”的内容还没做到。",
    "publisherLabel": "发布者：",
    "publisherPending": "BIN ZHAI",
    "privacyResources": "服务提供方与你的数据",
    "openaiPrivacy": "OpenAI 隐私政策",
    "githubPagesData": "GitHub Pages 访问数据说明",
    "openaiDataControls": "ChatGPT 数据管理与删除",
    "privacySections": [
      [
        "1. 画面发到哪里",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "**你自己的私人 SaySo 服务**：建在你的 ChatGPT 账号下，由 OpenAI 托管。谁能访问取决于站点的共享设置。如果你使用组织的 ChatGPT 工作区，管理员可能按平台权限访问成员的私人站。",
                "**ChatGPT**：用来看屏幕、决定下一步；",
                "**开发者**：不经手，也不会自动收到。SaySo 是独立工具，不是 OpenAI 的产品。"
              ]
            }
          ]
        }
      ],
      [
        "2. 会处理哪些信息",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "屏幕上能看到的一切，包括别的 App、通知（横幅和通知中心）、控制中心和 App 切换器，其中可能有个人信息，例如别人发来的消息或银行提醒；",
                "从画面里识别出的文字；",
                "你让它输入的文字；",
                "让服务运转需要的记录：设备名称、手机和配件的连接信息、每一步操作和结果、错误和耗时；",
                "连接时你 ChatGPT 账号的标识，可能还有账号里的名字或邮箱。",
                "首次连接时，ChatGPT 安装新的私人 SaySo 服务，会把这台 iPhone 连接请求的三个公开字段（请求号、公钥和创建时间）写进你私人站的服务端配置。请求从这台 iPhone 创建时起 15 分钟后失效，只能使用一次。请求有效期间，请保持站点私密。如果你在这段时间内允许他人访问，对方可能先确认，把服务绑定到自己的账号。"
              ]
            },
            {
              "type": "p",
              "text": "SaySo 不录你的声音；你在 ChatGPT 里说话，按 OpenAI 的规则处理。"
            },
            {
              "type": "p",
              "text": "**SaySo Pro 订阅。** Apple 通过 App Store 处理付款、续订和退款。SaySo 在 iPhone 上通过 StoreKit 核对订阅和可用的付费功能。SaySo 不会把交易、收据或订阅状态发给 SaySo 服务或开发者。"
            },
            {
              "type": "p",
              "text": "SaySo 不面向 13 岁以下儿童。"
            }
          ]
        }
      ],
      [
        "3. 存在哪里",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "**私人 SaySo 服务里**：近期的画面和服务记录；",
                "**你的 iPhone 上**：连接用的密钥（存在 iPhone 的安全存储里）、设置、你的同意记录、诊断数据，以及存在钥匙串里的免费额度账本。",
                "**你的 iCloud 键值存储里**：每份安装的随机额度账本标识，以及按年月记录的帮你点已用次数。同一 iCloud 账号下的设备会合并这些次数。iCloud 不可用时，SaySo 把次数留在 iPhone 上。"
              ]
            },
            {
              "type": "p",
              "text": "开发者不能自动进入你的私人 SaySo 服务；只有你主动发给我们的信息，我们才会看到。OpenAI 作为托管方，按它自己的政策处理这些数据。"
            },
            {
              "type": "p",
              "text": "本机账本记录已用次数、近期任务与共享的标识、任务用时和待确认的输入。SaySo 使用已验证连接的 SaySo 服务时间和 iPhone 的时区确定额度月份。iPhone 在同一次开机期间要进入新月份，服务时间与本机连续计时推算出的时间相差须在 10 分钟以内。重启后继续使用原月份剩余的次数，直到更新的、经验证的 Apple 签名时间能确认新的月份。"
            }
          ]
        }
      ],
      [
        "4. 保存多久",
        {
          "blocks": [
            {
              "type": "p",
              "text": "共享画面到了你的 SaySo 服务后，通常约 30 秒就无法再通过 SaySo 读取。如果共享时屏幕一直没变，同一张画面可能读得更久。部分服务记录满 1 到 7 天后会纳入清理或精简，实际处理要等清理运行。"
            },
            {
              "type": "p",
              "text": "通常，每台手机只保留最新一张画面。识别出的文字 15 秒后就读不到了。换了新画面时，SaySo 会尝试删除旧画面。结束共享后，这次共享的画面也要等服务清理。标准安装没有定时清理。服务通常会在你共享屏幕或 ChatGPT 使用 SaySo 时顺带清理。如果你不再使用 SaySo，最后一张画面可能一直留在你的私人 SaySo 服务里。"
            },
            {
              "type": "p",
              "text": "画面过了读取期限，就不能再通过 SaySo 读到。只要还没删掉，图片文件就仍在你的私人服务里。能直接访问该服务存储的人或系统，例如托管方 OpenAI，仍可能取到这张图。"
            },
            {
              "type": "p",
              "text": "要移除私人 SaySo 服务，先在 SaySo 里结束共享，再到设置点“断开 SaySo 服务”，然后在 ChatGPT 里删除你的私人 SaySo 服务。断开连接时，服务只会尝试删除这台手机的截图和部分记录。删除私人服务后，托管方怎样、多久清除其中的数据和备份，我们没有核实（见[第 6 节](#section-6)）。已进入 ChatGPT 对话的内容请用 ChatGPT 的数据管理处理。详见[第 5 节](#section-5)和[第 6 节](#section-6)。"
            },
            {
              "type": "ul",
              "items": [
                "清理可能延迟或失败，目前没有保证的最长保存期。",
                "SaySo App 的发布版本（包括 TestFlight 公测版）和用标准安装包装好的 SaySo 服务，都不开启会额外保存画面或操作记录的诊断功能。这类功能只在内部开发版本里有。",
                "你让它输入的文字：这一步完成后会删除原文。如果这一步超时，原文要等清理时才会删除。",
                "旧版的看屏幕请求可以附带一段简短留言。请求两分钟后失效。失效满 24 小时后，留言会纳入清理。",
                "部分服务记录（例如操作、配对和设备信息）可能仍含内容，也没有固定的删除时间。",
                "手机上的诊断记录：按数量和大小轮换，还不能保证 24 小时内删掉。"
              ]
            }
          ]
        }
      ],
      [
        "5. 怎么停、怎么删",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "**停止帮你点**：在 SaySo 点“停止帮你点”，马上在手机上生效。屏幕会继续共享，你可以在本次共享中再次允许帮你点。",
                "**结束共享**。点“结束共享”，画面不再上传。服务收到结束请求后，ChatGPT 就不能再读这次共享的画面。这次的画面要等服务之后清理（见[第 4 节](#section-4)），这不等于删除所有数据。",
                "**空闲后自动结束共享**：默认在 ChatGPT 里连续 15 分钟没用 SaySo 时，SaySo 会自动结束屏幕共享。你可以在 SaySo App 更改空闲设置。",
                "**清除手机诊断**：先结束共享，再到设置 → 数据管理，点“清除本机诊断记录”；",
                "**断开服务**：先结束共享，再到设置 →“断开 SaySo 服务”。手机上的连接信息会删掉，并请服务撤销这台手机、清理部分记录和截图。服务那边清理失败时，手机仍会断开，之后没有重试的入口。你可以在 ChatGPT 里删除你的私人 SaySo 服务，[见第 6 节](#section-6)。",
                "**移除配件**：先结束共享，再到设置 → SaySo 配件，点“移除配件”。这台 iPhone 会删除与配件的配对。配件插着时，配件也会删除和这台手机的配对。SaySo 服务仍然连接。",
                "删除 SaySo App 前，先在 SaySo 设置里断开服务、移除配件。删除 App 后，安全存储里的条目等数据仍可能保留。钥匙串里的额度账本和 iCloud 里的用量各自保存，删除 App 或断开服务后都可能保留。"
              ]
            }
          ]
        }
      ],
      [
        "6. 目前删不到的地方",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "现在还没有一键删除私人 SaySo 服务全部数据的功能。私人 SaySo 服务属于你的 ChatGPT 账号，可以在 ChatGPT 里管理或删除；",
                "ChatGPT 收到的对话、画面和工具结果，请在 ChatGPT 的数据管理里处理；",
                "托管平台的日志和备份保存多久，我们没有核实，不在这里承诺；",
                "你导出或另存的文件，要自己删。"
              ]
            }
          ]
        }
      ],
      [
        "7. 计划中（还没做到）",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "结束共享和断开时自动清理服务里的数据，失败时提示，可以重试；",
                "操作记录 7 天精简、诊断最多留 24 小时，并且按时执行。"
              ]
            },
            {
              "type": "p",
              "text": "做好并验证后，我们会更新这份政策。"
            }
          ]
        }
      ],
      [
        "8. 你可以做的选择",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "开始共享前，你会看到画面发给谁；接收方变了，会重新问你；",
                "在设置里可以查看或撤回同意，撤回会先结束共享；",
                "是否允许帮你点由你另行选择。许可只在本次共享中有效，共享结束时收回。如果你选择“自动允许”，共享遇到可恢复的中断时，SaySo 会重新检查配件，再恢复许可。",
                "不想让它看到的内容，先关掉，或先结束共享。共享期间通知随时可能弹出；想少一些，开始共享前打开专注模式（比如勿扰模式），共享时不要拉开通知中心；",
                "卡号、密码、验证码请自己输入。有些 App 会自动隐藏敏感画面，但不是所有 App 都会；",
                "本政策如有修改，我们会在本页发布新版本并更新生效日期。重大修改（例如数据的新用途），我们还会在生效前通过 App 或本网站告诉你。"
              ]
            }
          ]
        }
      ],
      [
        "9. 本网站",
        {
          "blocks": [
            {
              "type": "p",
              "text": "本网站只在你的浏览器里记住语言和深浅色设置，清除网站数据就会重置。网站由 GitHub Pages 托管，GitHub 会出于安全记录访问者的 IP 地址。网站不接收你的 iPhone 画面。SaySo App 还会从本网站读取一个小的更新文件，用来显示更新提示。这个请求不包含你的画面、账号或任何标识，但 GitHub 可能会记录请求来源的 IP 地址。"
            }
          ]
        }
      ],
      [
        "10. 联系我们",
        {
          "blocks": [
            {
              "type": "p",
              "text": "saysoapp.help@gmail.com。请不要发送密码、配对码或截图里的私密内容。"
            }
          ]
        }
      ]
    ],
    "supportBetaPending": "公测报名即将开放，开放后这里会放 TestFlight 链接。",
    "supportTitle": "SaySo 支持",
    "supportSub": "安装、使用、停下来、删除数据。遇到问题先看这里。",
    "supportPrivacyLink": "查看隐私政策与删除范围",
    "supportItems": [
      [
        "怎么参加测试？",
        null,
        "beta"
      ],
      [
        "需要什么？",
        {
          "blocks": [
            {
              "type": "ul",
              "items": [
                "iPhone（iOS 17 或更新）、能上网；",
                "ChatGPT Plus 或更高；",
                "让 ChatGPT 看屏幕不用配件，Lightning 或 USB-C 接口的 iPhone 都可以。帮你点需要 USB-C 接口的 iPhone（iPhone 15 及以后机型）和 SaySo 配件，并且要竖着拿手机。"
              ]
            },
            {
              "type": "p",
              "link": { "before": "安装方法见“", "route": "firmware", "label": "准备配件", "after": "”。" }
            }
          ]
        },
        "need"
      ],
      [
        "怎么开始？",
        {
          "blocks": [
            {
              "type": "p",
              "link": {
                "before": "打开“",
                "route": "start",
                "label": "开始使用",
                "after": "”，安装 SaySo App 并连接 ChatGPT。"
              }
            },
            {
              "type": "ol",
              "items": sharingInstructions.zh.steps
            },
            {
              "type": "p",
              "text": sharingInstructions.zh.accessoryPrompt
            },
            {
              "type": "p",
              "text": sharingInstructions.zh.end
            }
          ]
        },
        "start"
      ],
      [
        "在 ChatGPT 里装服务？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "用“工作”对话。第一次约 5–10 分钟。链接过期就回 SaySo 点“重新开始”。"
            }
          ]
        },
        "setup"
      ],
      [
        "连不上 ChatGPT 或 SaySo 服务？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "先检查网络，再确认登录的是安装了 SaySo 服务的 ChatGPT 账号。工作或学校账号可能需要管理员开通。断开重来之前，先把屏幕上的提示发邮件给我们，方便我们找原因。"
            },
            {
              "type": "p",
              "text": serviceDefinition.zh
            }
          ]
        },
        "connect"
      ],
      [
        "首页显示“SaySo 服务连不上”，服务连接页却显示“服务已连接”？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "只有在 ChatGPT 里删掉或停用了 SaySo 服务时，才这样做。否则请先检查网络，再点“再试一次”。如果正在共享，先点“结束共享”。打开 SaySo → 设置 → “服务连接”，点“断开 SaySo 服务”并确认。服务没有回应也能断开。然后点“连接 ChatGPT”，重新安装。"
            }
          ]
        },
        "service-deleted"
      ],
      [
        "怎么让它停下？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "打开 SaySo 点“停止帮你点”，马上生效，不用等 ChatGPT；就算 ChatGPT 正在等你确认，也能停。没有网络也能停。屏幕还会继续共享。"
            },
            {
              "type": "p",
              "text": "网页、消息、通知里的文字可能故意误导 ChatGPT，让它去点或输入你没让它做的事。允许帮你点期间请看着屏幕。打开不想让 ChatGPT 操作的银行、付款或购物 App 前，先在 SaySo 点“停止帮你点”；如果也不想让它看到，就点“结束共享”。"
            }
          ]
        },
        "stop"
      ],
      [
        "怎么结束共享？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "在 SaySo 首页点“结束共享”，确认看到“共享已结束”。还可以检查屏幕顶部的红色录屏标志是否消失。如果还在，从控制中心点录屏按钮停止。只点“停止帮你点”不会结束共享。"
            }
          ]
        },
        "end-sharing"
      ],
      [
        "ChatGPT 说看不到屏幕？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "看看 SaySo 首页的“屏幕共享”是不是显示“共享中”。连上 ChatGPT 不会自动共享，要你点一下“开始共享”。如果已经在共享，请用语音提问，并停在你要问的 App 里。在 ChatGPT 里打字时，或者 SaySo 在前台时，ChatGPT 看不到那个 App（SaySo 会隐藏自己的画面）。如果 ChatGPT 仍说看不到，请让它再看一次。"
            }
          ]
        },
        "see-screen"
      ],
      [
        "ChatGPT 不帮你点？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "按顺序检查：SaySo 首页显示配件已连接；已经允许帮你点（看到“允许帮你点”就先点它）；辅助触控已打开；手机竖着拿；你停在要帮忙的 App 里，而不是 SaySo 里。SaySo 提示本月免费次数已用完时，看屏幕照常能用。"
            }
          ]
        },
        "tapping"
      ],
      [
        "配件认不出来？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "换一根 USB-C 数据线并解锁手机，让 SaySo 能发现配件。在 SaySo 打开“设置 → SaySo 配件”，点“检查连接”。配件连上后再点“允许帮你点”。"
            },
            {
              "type": "p",
              "link": { "before": "请查看“", "route": "firmware", "label": "准备配件", "after": "”。" }
            }
          ]
        },
        "accessory"
      ],
      [
        "配件配不上？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "解锁 iPhone 并保持 SaySo 打开。如果之前在本地网络权限上点了“不允许”，到 iPhone 设置里重新允许 SaySo。灯闪时按一下正面按钮。"
            },
            {
              "type": "p",
              "link": { "before": "SaySo 提示“配件已和另一台 iPhone 配对”时，请查看“", "route": "firmware", "flashHash": "pair-recovery", "label": "和 iPhone 配对", "after": "”。" }
            }
          ]
        },
        "pairing"
      ],
      [
        "本月免费帮你点用完了？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "看屏幕和停止照常能用。免费次数下个月恢复，或者用 SaySo Pro 不限次。请打开 SaySo App 的设置，在 SaySo Pro 下点“订阅方案”。"
            }
          ]
        },
        "free-sessions"
      ],
      [
        "我的画面会存多久？",
        {
          "blocks": [
            {
              "type": "p",
              "text": "共享时，ChatGPT 可以通过你自己账号里的私人 SaySo 服务看你当前的屏幕。画面不会发给开发者。SaySo 通常在收到一张图约 30 秒后，就不再让 ChatGPT 读取它。如果共享时画面没变，同一张图可能读得更久。"
            },
            {
              "type": "p",
              "text": "过期的图不能再通过 SaySo 读到。文件可能仍存在私人服务里，能直接访问存储的人或系统（例如托管方 OpenAI）仍可能取到它。结束共享后，文件还要等服务清理。如果清理没完成，你之后也不再使用 SaySo，最后一张画面可能一直留着，目前没有保证的最长保存期。"
            },
            {
              "type": "privacy-reference",
              "parts": [
                "打开私密内容前先结束共享。用完在联网时点“结束共享”，服务收到后 ChatGPT 就不能再读这次的画面。要移除私人服务，结束共享后先在 SaySo 设置里点“断开 SaySo 服务”，再到 ChatGPT 里删除你的私人 SaySo 服务。已进入对话的内容，用 ChatGPT 的数据管理处理。详见隐私政策",
                { "section": 4, "label": "第 4–6 节" },
                "。"
              ]
            }
          ]
        },
        "retention"
      ],
      [
        "怎么删除数据？",
        {
          "blocks": [
            {
              "type": "privacy-reference",
              "parts": [
                "先在 SaySo 点“结束共享”，再到设置里按需要选：“清除本机诊断记录”、“断开 SaySo 服务”、“移除配件”。ChatGPT 里的内容在 ChatGPT 的数据管理里删。现在还删不到全部数据，详见隐私政策",
                { "section": 5, "label": "第 5 节" },
                "、",
                { "section": 6, "label": "第 6 节" },
                "。"
              ]
            }
          ]
        },
        "delete"
      ],
      [
        "不确定付款、发送或删除是否成功？",
        {
          "blocks": [
            {
              "type": "p",
              "text": uncertainResult.zh
            },
            {
              "type": "p",
              "text": finalTapNote.zh
            }
          ]
        },
        "uncertain"
      ]
    ],
    "licensesTitle": "源码公开",
    "licensesSub": "源码采用 FSL-1.1-ALv2 许可。",
    "licensesBody": "SaySo 原创的网站、安装器前端、MCP、插件和 Skill 源码采用 FSL-1.1-ALv2。Copyright 2026 ZHAI BIN。每个适用版本公开满两年后额外获得 Apache-2.0 许可。这属于源码公开，不是 OSI 认可的开源许可。第三方许可和 SaySo 商标权另行处理；iOS App 与 ESP 固件源码未包含在仓库中。",
    "licenseFrontend": "网站依赖与字体许可",
    "repoPending": "公开 GitHub 仓库尚未配置。",
    "repoOpen": "打开 GitHub 仓库",
    "notFound": "找不到这一页",
    "notFoundDetail": "可能是链接写错了或页面已移动。",
    "configError": "网站配置加载失败，下载和媒体保持不可用。",
    "sceneExamples": {
      "bus": [
        "回家的公交还有多久到？",
        "它打开地图查路线。",
        "告诉你下一班车几点到。"
      ],
      "food": [
        "帮我点常吃的那家。",
        "它打开外卖 App，帮你选好菜。"
      ],
      "message": [
        "用英文帮我回 Sam，说我晚 10 分钟到。",
        "它打好英文回复，停在发送前。"
      ],
      "setting": [
        "这个开关是干什么的？",
        "它看着你的屏幕给你解释。",
        "只看不点。"
      ]
    },
    "exampleLabel": "对话示例",
    "sceneFinalTap": "最后一步由你点",
    "guideExamples": {
      "bus": [
        "出行",
        "回家的公交还有多久到？",
        "帮我查去图书馆的路线。"
      ],
      "food": [
        "外卖",
        "帮我选晚饭。",
        "到最后下单那一步停下，我自己点。"
      ],
      "message": [
        "消息",
        "用英文帮我回 Sam，说我晚 10 分钟到。",
        "写好就停，发送我自己点。"
      ],
      "subscription": [
        "订阅",
        "帮我在网站上取消视频会员。",
        "停在最后的取消按钮前，我自己点。"
      ],
      "setting": [
        "设置",
        "这个开关是干什么的？",
        "解释这个页面，不要点击。"
      ]
    },
    "trySaying": "可以这样说",
    "needHelp": "遇到问题？",
    "viewSupport": "查看支持页",
    "requirementsKeyboard": requirements.zh.keyboardNote,
    "trademarkNotice": "SaySo 商标说明",
    "thirdPartyNotices": "第三方许可说明",
    "compatUnverified": "其他 USB-C iPhone 欢迎试用并告诉我们结果。",
    "comparisonBody": "接上 SaySo 配件，ChatGPT 还能帮你点、打字和滑动，你随时可以在 SaySo 里让它停。",
    "licensesIntro": "你可以阅读 SaySo 的源代码。",
    "publisherType": "个人开发者 ",
    "publisherContact": "。联系：",
    "privacyIntro": `${serviceDefinition.zh}本政策适用于在美国、加拿大、新加坡、马来西亚、澳大利亚、新西兰和台湾使用的 SaySo。共享 iPhone 屏幕时，画面发到你自己 ChatGPT 账号里、由 OpenAI 托管的私人服务和 ChatGPT 本身，不会发给开发者，也不经过开发者运营的服务器。`,
    "supportContactTitle": "联系我们",
    "supportContactBody": {
      "blocks": [
        {
          "type": "p",
          "text": "saysoapp.help@gmail.com。请附上 SaySo“设置 → 支持与版本”里的版本号；不要发送密码或配对码。"
        }
      ]
    }
  }
};
for (const lang of ["en", "zh"]) {
  Object.assign(copy[lang], {
    hardware: requirements[lang].hardwareSummary,
    requirementGroups: requirementGroups(lang),
    free: requirements[lang].fees,
    feeParagraphs: requirements[lang].feeParagraphs,
    usbRequirement: requirements[lang].usbRequirement,
    keyboardNote: requirements[lang].keyboardNote,
  });
}
