import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { requirements, requirementGroups, requirementRows } from "../src/requirements.js";
import { copy } from "../src/copy.js";

test("requirements have matching locale fields and one website/installer source", () => {
  assert.deepEqual(Object.keys(requirements.en), Object.keys(requirements.zh));
  assert.equal(readFileSync("src/requirements.js", "utf8"), readFileSync("sayso-install/src/requirements.js", "utf8"));
  for (const lang of ["en", "zh"]) {
    assert.deepEqual(copy[lang].requirementGroups, requirementGroups(lang));
    assert.deepEqual(requirementGroups(lang).screen, ["phone", "chatgpt", "network"].map(key => requirements[lang][key]));
    assert.deepEqual(requirementGroups(lang).tapping, ["tappingPhone", "accessory", "computer"].map(key => requirements[lang][key]));
    for (const key of ["account", "keyboardNote"]) assert.equal(copy[lang][key], requirements[lang][key]);
    // The earlier installer reads these three.
    assert.equal(requirements[lang].fees, requirements[lang].feeParagraphs.join(lang === "en" ? " " : ""));
    for (const key of ["compatibilityNote", "screenSummary"]) assert.equal(requirements[lang][key], requirements[lang].account);
  }
});

test("Home, Start and Requirements show the shared localized requirements", () => {
    const read = (file) => readFileSync(file, "utf8").replace(/<wbr\s*\/?>|<\/?span\b[^>]*>/g, "");
    // Only the content: the footer and the embedded configuration repeat nothing from here.
    const main = (html) => html.slice(html.indexOf("<main"), html.indexOf("</main>"));
    const escape = (value) => value.replaceAll("& ", "&amp; ").replaceAll(">", "&gt;");
    for (const lang of ["en", "zh"]) {
      const folder = lang === "en" ? "en/" : "";
      const home = main(read(lang === "en" ? "index.html" : "zh/index.html"));
      const start = main(read(`public/start/${folder}index.html`));
      const requirementsPage = main(read(`public/requirements/${folder}index.html`));
      const buy = main(read(`public/buy/${folder}index.html`));
      const { account, keyboardNote, feeParagraphs } = requirements[lang];
      for (const page of [start, requirementsPage, buy]) assert.equal(page.split(escape(account)).length, 2, account);
      for (const sentence of [keyboardNote, feeParagraphs[0]])
        assert.equal(home.split(escape(sentence)).length, 2, sentence);
      const fees = start.match(/class="costs".*?<\/section>/)?.[0];
      assert.equal(fees?.match(/<p>/g)?.length, 1);
      assert.match(start, lang === "en" ? /See prices in SaySo under Settings &gt; Subscription plans\./ : /价格在 SaySo 的“设置 → 订阅方案”里看。/);
      assert.match(fees, lang === "en" ? /10 tapping sessions a month/ : /每月有 10 次“帮你点”/);
      assert.ok(requirementsPage.includes(`<p class="requirements-keyboard">${keyboardNote}</p></section>`));
      for (const row of requirementRows(lang)) for (const value of row)
        assert.ok(requirementsPage.includes(escape(value)), value);
    }
});
