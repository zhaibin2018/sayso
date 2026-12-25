import { spawn, execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import { siteBase } from "./assemble-pages.mjs";
import { pageHref, pages } from "../src/pages.js";
const run = promisify(execFile);

// Opens every page of the assembled site in Chrome and hands over the page as scripts left it.
export async function visitFormalPages(inspect) {
  const probe = createServer();
  await new Promise((resolve,reject)=>probe.once("error",reject).listen(0,"127.0.0.1",resolve));
  const port = probe.address().port;
  await new Promise(resolve=>probe.close(resolve));
  const server = spawn(process.execPath,[fileURLToPath(new URL("preview-integrated.mjs",import.meta.url))], {
    env:{...process.env, PORT:String(port)},stdio:"pipe",windowsHide:true
  });
  const profile=await mkdtemp(join(tmpdir(),"sayso-visit-"));
  try {
    await new Promise((resolve,reject)=>{
      server.stdout.once("data",resolve);
      server.once("error",reject);
      server.once("exit",code=>reject(Error("Preview exited: "+code)));
    });
    const chrome = process.env.CHROME_PATH || (process.platform==="win32" ? join(process.env.ProgramFiles,"Google/Chrome/Application/chrome.exe") : "google-chrome");
    const base = "http://127.0.0.1:" + port + siteBase();
    for (const lang of ["en", "zh"]) {
      const locale = lang === "zh" ? "zh-CN" : "en-US";
      for (const page of Object.keys(pages)) {
        const { stdout } = await run(chrome, ["--headless","--disable-gpu","--disable-background-networking","--no-first-run","--user-data-dir="+profile,
          "--lang=" + locale, "--accept-lang=" + locale, "--virtual-time-budget=7000","--dump-dom",
          pageHref(page, lang, base)], {timeout:30000,maxBuffer:4000000,windowsHide:true});
        inspect(page + "/" + lang, stdout.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ""));
      }
    }
  } finally {
    server.kill();
    await rm(profile,{recursive:true,force:true,maxRetries:3});
  }
}
