import { readFile, writeFile, readdir } from "node:fs/promises";
const packages = [
  "react",
  "react-dom",
  "scheduler",
  "@phosphor-icons/react",
  "@fontsource-variable/inter",
  "qrcode",
  "dijkstrajs",
  "pngjs",
];
let text = "";
for (const name of packages) {
  const root = new URL(`../node_modules/${name}/`, import.meta.url);
  const meta = JSON.parse(
    await readFile(new URL("package.json", root), "utf8"),
  );
  const files = await readdir(root);
  const license = files.find((x) => /^(license|ofl)(\.|$)/i.test(x));
  if (!license) throw new Error(`No license file found: ${name}`);
  text += `\n\n===== ${name} ${meta.version} (${meta.license}) =====\n\n${await readFile(new URL(license, root), "utf8")}`;
}
// Fixed notices for the visit counter, the bundled installer library and the compiled accessory software.
text += await readFile(
  new URL("../public/flash/TOOL_NOTICES.txt", import.meta.url),
  "utf8",
);
await writeFile(
  new URL("../public/THIRD_PARTY_NOTICES.txt", import.meta.url),
  "SaySo website third-party notices. These licenses apply to the listed dependencies.\n"+text,
);
await writeFile(new URL("../public/THIRD_PARTY_NOTICES.zh.txt",import.meta.url), "SaySo 网站第三方许可。这些许可仅适用于各自列出的依赖。\n"+text);
console.log("Bundled third-party notices generated.");
