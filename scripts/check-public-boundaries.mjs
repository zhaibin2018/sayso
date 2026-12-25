import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {basename} from "node:path";
import {fileURLToPath} from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const [option, ...extra] = process.argv.slice(2);
const privateDocsBaseline = /^--private-docs-from=([0-9a-f]{40})$/.exec(option ?? "")?.[1];
if (extra.length || (option !== undefined && !privateDocsBaseline)) {
  throw new Error("Usage: node scripts/check-public-boundaries.mjs [--private-docs-from=<internal-commit>]");
}

function gitPaths(...args) {
  return execFileSync("git", args, {encoding: "utf8", maxBuffer: 16 * 1024 * 1024})
    .split("\0").filter(Boolean);
}

if (gitPaths("diff", "--name-only", "-z", "--").length) {
  throw new Error("Tracked working tree differs from the publication index. Check an exact candidate.");
}

const entries = gitPaths("ls-files", "--stage", "-z").map((entry) => {
  const tab = entry.indexOf("\t");
  const [mode, blob, stage] = entry.slice(0, tab).split(" ");
  const name = entry.slice(tab + 1);
  if (stage !== "0" || !["100644", "100755"].includes(mode)) {
    throw new Error(`Unsupported publication index entry: ${name}`);
  }
  return {name, fingerprint: `${mode} ${blob}\t${name}\0`};
});

// Pin the legacy paths and their Git blobs so the exemption also works in shallow CI checkouts.
const pinnedLegacy = {
  snapshot: "b7351a4f4a39a0fd1fd9c6f4de0b4cbfbe56041fa3f93552df8a554c1629665e",
  packages: "fbff0d8a57230a41db4e435b3761a9970f5c39378c5e8f6da1233fc8d22812ba",
};
const legacyPackages = new Set([
  "v0.13.302-20261201-plugin1.2.64",
  "v0.13.309-20261207-plugin1.2.65",
]);
const fingerprints = {snapshot: [], packages: []};
for (const entry of entries) {
  const version = /^release\/service\/v(\d+)\.(\d+)\.(\d+)(?=[./-]|$)/.exec(entry.name);
  if (version) {
    const label = entry.name.split("/")[2].replace(/\.(?:manifest\.sha256|zip(?:\.sha256)?)$/, "");
    entry.isPackage = true;
    if (legacyPackages.has(label)) entry.legacy = "packages";
  }
  if (/^(?:INSTALL\.md$|(?:mcp|plugins)\/)/.test(entry.name)) entry.legacy = "snapshot";
  if (entry.legacy) fingerprints[entry.legacy].push(entry.fingerprint);
}
for (const [group, expected] of Object.entries(pinnedLegacy)) {
  const actual = createHash("sha256").update(fingerprints[group].sort().join("")).digest("hex");
  if (actual !== expected) throw new Error(`Pinned legacy ${group} differ from the published baseline.`);
}

// This opt-in view is for the internal website worktree. The publication candidate uses the default.
const privateDocs = new Set(privateDocsBaseline
  ? gitPaths("ls-tree", "-r", "--name-only", "-z", privateDocsBaseline, "--", "docs/")
  : []);
if (privateDocsBaseline) {
  for (const name of gitPaths("diff", "--cached", "--name-only", "--no-renames", "-z", privateDocsBaseline, "--", "docs/")) {
    privateDocs.delete(name);
  }
}

const firmwareRoot = "sayso-website/public/flash/firmware/";
const firmwareVersion = "1.1.1";
const firmwareFile = `sayso-c124-${firmwareVersion}.bin`;
const firmwareFiles = new Set(["manifest.json", "release.json", firmwareFile].map(name => firmwareRoot + name));
const firmwareHash = "2306a08a317b504c2645108fe9db47e270ad235061b5f99b264a22fdf3437287";
const appHash = "db8ec3b3b1292d66a98d88fcd37d4bf980ec1bf035c96a2bc93a437307997aa2";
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
const taskNumber = /\b[TDL][0-9]{2,3}\b/;
const packageMetadata = new Set(["INSTALL.md", "VALIDATION.json", "PROVENANCE.json"]);
const findings=[];
for (const {name, legacy, isPackage} of entries) {
  if (privateDocs.has(name)) continue;
  if (!firmwareFiles.has(name) && /(^|\/)(ios|firmware|node_modules|\.wrangler|\.env)(\/|$)|\.(swift|cpp|ino|bin|pem|p12|pfx)$/.test(name)) {
    findings.push(name + ": forbidden source path");
  }
  const bytes = readFileSync(name);
  const body = bytes.toString("utf8");
  if (!bytes.includes(0) && denied.some((rule) => rule.test(body))) {
    findings.push(name + ": private binding or credential pattern");
  }
  if (legacy) continue;
  const file = basename(name);
  if (name.startsWith("docs/") || /(^|\/)screenshots\//.test(name) || internalName.test(file)) {
    findings.push(name + ": internal publication path");
  }
  if (/\.(?:md|json)$/i.test(name) && internalText.test(body)) {
    findings.push(name + ": internal publication text");
  }
  if (isPackage && packageMetadata.has(file) && taskNumber.test(body)) {
    findings.push(name + ": internal task number in release metadata");
  }
}
if (findings.length) {
  for (const finding of findings) console.error(finding);
  process.exit(1);
}
execFileSync(process.platform==="win32"?"python":"python3",["scripts/verify-release-candidate.py"],{stdio:"inherit"});
console.log(`Public boundary check passed for ${entries.length - privateDocs.size} tracked files; only pinned virgin USB firmware is allowed.`);
