// Words of the page about buying the accessory, in reading order: check, recognize, find a shop, start.
// The second of the four checks is the sentence about accounts in requirements.js.
import { requirements } from "./requirements.js";

export const buyCopy = {
  en: {
    title: "Get the right accessory",
    lead: "Plug it in, allow tapping, and Claude or ChatGPT can tap for you. It usually costs about US$8–15. You don’t need it if you only want the AI to see your screen.",
    checksTitle: "Before you order, check four things",
    checks: [
      "You need an iPhone 15 or later (iOS 26 or later) and a computer to set up the accessory.",
      requirements.en.account,
      requirements.en.keyboardNote,
      requirements.en.availability,
    ],
    model: "M5Stack AtomS3 Lite (C124)",
    about: [
      "It’s a small white square with no screen. Look for model C124. The similar-looking AtomS3, AtomS3R and ATOM Lite (C008) won’t work.",
      "You’ll also need a USB-C data cable. The one that came with your iPhone works. If your computer only has USB-A ports, use a USB-A to USB-C data cable for setup.",
    ],
    where: "Where to buy",
    shops: [
      ["United States", [
        ["Amazon US · M5Stack store", "Easiest option in the US. If the page offers more than one model, choose C124.", "https://www.amazon.com/dp/B0D6S1LD1G"],
      ]],
      ["Singapore", [
        ["Amicus · authorized reseller", "Local shop in Singapore.", "https://amicus.com.sg/products/atoms3-lite-esp32s3-dev-kit/"],
        ["Amazon Singapore", "Usually pricier. Use it if Amicus is out of stock. The page also lists the older C008, so choose C124.", "https://www.amazon.sg/dp/B0D6S1LD1G"],
      ]],
      ["Other countries and regions", [
        ["DigiKey · C124", "Ships to the US, Canada, Singapore, Malaysia, Australia, New Zealand and Taiwan. Shipping can cost more than the accessory. Pick your country or region at the top of the site first.", "https://www.digikey.com/en/products/detail/m5stack-technology-co-ltd/C124/18070571"],
      ]],
      ["Official store", [
        ["M5Stack official store", "Usually the cheapest, but often sold out.", "https://shop.m5stack.com/products/atoms3-lite-esp32s3-dev-kit"],
      ]],
    ],
    price: "Check the total with shipping and tax before you order.",
    next: "Ordered? Start now.",
    nextBody: "While it ships, install the app and connect Claude or ChatGPT. The AI can see your screen without the accessory.",
    arrived: "Accessory already here? Set it up",
  },
  zh: {
    title: "买对配件",
    lead: "插上它，你允许后，Claude 或 ChatGPT 就能帮你点。一般约 8–15 美元。只想让 AI 看屏幕，不用买。",
    checksTitle: "下单前看四件事",
    checks: [
      "要有 iPhone 15 及以后机型（iOS 26 或更新），还要一台电脑给配件装程序。",
      requirements.zh.account,
      "帮你打字目前只能打英文，不能输入中文。",
      requirements.zh.availability,
    ],
    model: "M5Stack AtomS3 Lite（C124）",
    about: [
      "它是一块没有屏幕的白色小方块。认准型号 C124。长得像的 AtomS3、AtomS3R 和 ATOM Lite（C008）都不能用。",
      "还要一根能传数据的 USB-C 线，iPhone 自带的就行。电脑只有 USB-A 口时，用 USB-A 转 USB-C 的数据线。",
    ],
    where: "去哪里买",
    shops: [
      ["美国", [
        ["亚马逊美国 · M5Stack 官方品牌店", "在美国最省事。页面上有多个型号时，选 C124。", "https://www.amazon.com/dp/B0D6S1LD1G"],
      ]],
      ["新加坡", [
        ["Amicus · 授权经销商", "新加坡本地店。", "https://amicus.com.sg/products/atoms3-lite-esp32s3-dev-kit/"],
        ["亚马逊新加坡", "通常更贵，Amicus 缺货时再来这里买。同一页面还有旧款 C008，请选 C124。", "https://www.amazon.sg/dp/B0D6S1LD1G"],
      ]],
      ["其他国家和地区", [
        ["DigiKey · C124", "可送到美国、加拿大、新加坡、马来西亚、澳大利亚、新西兰和台湾。运费可能比配件还贵。先在网站顶部选你所在的国家或地区。", "https://www.digikey.com/en/products/detail/m5stack-technology-co-ltd/C124/18070571"],
      ]],
      ["官方店", [
        ["M5Stack 官方商城", "通常最便宜，但经常缺货。", "https://shop.m5stack.com/products/atoms3-lite-esp32s3-dev-kit"],
      ]],
    ],
    price: "下单前看清含运费和税的总价。",
    next: "下单了？现在就能开始。",
    nextBody: "等货时，先装 App、连接 Claude 或 ChatGPT。没有配件，AI 也能看你的屏幕。",
    arrived: "配件已经到了？去准备配件",
  },
};
