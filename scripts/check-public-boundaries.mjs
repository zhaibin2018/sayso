import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {basename} from "node:path";
import {fileURLToPath} from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
if (process.argv.length > 2) throw new Error("Usage: node scripts/check-public-boundaries.mjs");

function gitPaths(...args) {
  return execFileSync("git", args, {encoding: "utf8", maxBuffer: 16 * 1024 * 1024})
    .split("\0").filter(Boolean);
}

if (gitPaths("diff", "--name-only", "-z", "--").length) {
  throw new Error("Tracked working tree differs from the publication index. Check an exact candidate.");
}

const entries = gitPaths("ls-files", "--stage", "-z").map((entry) => {
  const tab = entry.indexOf("\t");
  const [mode, , stage] = entry.slice(0, tab).split(" ");
  const name = entry.slice(tab + 1);
  if (stage !== "0" || !["100644", "100755"].includes(mode)) {
    throw new Error(`Unsupported publication index entry: ${name}`);
  }
  return {name};
});

const firmwareRoot = "sayso-website/public/flash/firmware/";
const firmwareVersion = "1.3.0";
const firmwareFile = `sayso-c124-${firmwareVersion}.bin`;
const firmwareFiles = new Set(["manifest.json", "release.json", firmwareFile].map(name => firmwareRoot + name));
const firmwareHash = "4c856b72cad7b34c1ebfdd8dc54d1d99b282319105c4178b931aa50fe2751dc1";
const appHash = "9f7a9934e83a13523d0b1a1841e2a9301c49a4e18730caae1390082d495abb4a";
const bytes = readFileSync(firmwareRoot + firmwareFile);
const release = JSON.parse(readFileSync(firmwareRoot + "release.json", "utf8"));
const manifest = JSON.parse(readFileSync(firmwareRoot + "manifest.json", "utf8"));
// From 1.2.0 the image has two program slots and a blank slot choice at 0xf000, so the program starts later.
const appOffset = release.partitions?.some(part => part.label === "otadata") ? 0x20000 : 0x10000;
const app = release.parts?.find(part => part.offset === appOffset);
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
if (
  sha256(bytes) !== firmwareHash || release.sha256 !== firmwareHash ||
  sha256(bytes.subarray(appOffset)) !== appHash || app?.sha256 !== appHash ||
  manifest.version !== firmwareVersion || release.version !== firmwareVersion ||
  release.runtimeVersion !== firmwareVersion || release.file !== firmwareFile ||
  release.profile !== "c124-production" || release.flashOffset !== 0 ||
  release.bytes !== bytes.length || release.identityIncluded !== false ||
  release.nvsErasedPadding !== true ||
  !bytes.subarray(0x9000, appOffset).equals(Buffer.alloc(appOffset - 0x9000, 255)) ||
  JSON.stringify(manifest.builds) !== JSON.stringify([{chipFamily:"ESP32-S3",parts:[{path:firmwareFile,offset:0}]}])
) throw Error("Pinned virgin USB firmware mismatch");
const denied=[/https:\/\/sayso\.[a-z0-9]+\.chatgpt\.site/i,/plugin_asdk_app_sites_[0-9a-f]{20,}/,/appgprj_[0-9a-f]{20,}/,/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,/\bgh[pousr]_[A-Za-z0-9]{36,}/,/\bsk-proj-[A-Za-z0-9_-]{25,}/];
const internalName = /_IMPL[_]|REVIEW|CODEX[_]PROMPT|BACKLOG|DECISIONS|DRAFT|STATUS_/;
const internalText = /Claude 评审|Codex|BACKLOG|DECISIONS/;
const findings=[];
for (const key of ["hardwareValidated", "publicationApproved"]) {
  if (release[key] !== true) findings.push(firmwareRoot + "release.json: " + key + " is not true");
}
for (const {name} of entries) {
  if (!firmwareFiles.has(name) && /(^|\/)(ios|firmware|node_modules|\.wrangler|\.env)(\/|$)|\.(swift|cpp|ino|bin|pem|p12|pfx)$/.test(name)) {
    findings.push(name + ": forbidden source path");
  }
  const bytes = readFileSync(name);
  const body = bytes.toString("utf8");
  if (!bytes.includes(0) && denied.some((rule) => rule.test(body))) {
    findings.push(name + ": private binding or credential pattern");
  }
  const file = basename(name);
  if (name.startsWith("docs/") || /(^|\/)screenshots\//.test(name) || internalName.test(file)) {
    findings.push(name + ": internal publication path");
  }
  if (/\.(?:md|json)$/i.test(name) && internalText.test(body)) {
    findings.push(name + ": internal publication text");
  }
}
if (findings.length) {
  for (const finding of findings) console.error(finding);
  process.exit(1);
}
console.log(`Public boundary check passed for ${entries.length} tracked files; only pinned virgin USB firmware is allowed.`);
