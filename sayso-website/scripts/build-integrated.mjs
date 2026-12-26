import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assemblePages } from "./assemble-pages.mjs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
if (!process.env.npm_execpath)
  throw new Error("Run with npm run build:integrated.");
function run(...args) {
  const result = spawnSync(
    process.execPath,
    [process.env.npm_execpath, ...args],
    { cwd: root, stdio: "inherit", env: process.env },
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`npm ${args.join(" ")} failed`);
}
run("test");
run("run", "build");
const result = await assemblePages(root);
console.log(
  `Integrated Pages artifact: ${result.directory} (${result.files} files, ${result.bytes} bytes)`,
);
