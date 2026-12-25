import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("all direct workflow actions are pinned to immutable commit IDs", async () => {
  const workflow = await readFile(
    new URL("../../.github/workflows/pages.yml", import.meta.url),
    "utf8",
  );
  const template = await readFile(new URL("../integration/pages.yml", import.meta.url), "utf8");
  const releaseStep = value => value.replaceAll("\r\n","\n").match(/- name: Verify the integrated formal release[^]*?(?=      - uses: actions\/upload-pages-artifact)/)?.[0];
  assert.ok(releaseStep(template));
  assert.equal(releaseStep(template), releaseStep(workflow));
  const refs = [...workflow.matchAll(/uses:\s+([^@\s]+)@([^\s#]+)/g)];
  assert.equal(refs.length, 4);
  for (const [, action, ref] of refs)
    assert.match(ref, /^[a-f0-9]{40}$/, `${action} must be pinned`);
  const gate = workflow.indexOf("check-release.mjs --integrated --channel=release");
  assert.ok(gate > 0 && gate < workflow.indexOf("uses: actions/upload-pages-artifact@"));
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /inputs\.deploy/);
  for (const value of [workflow, template]) {
    assert.doesNotMatch(value, /--channel=(?:pre-)?beta/);
    assert.match(value, /options: \[release, preview\]\s+default: release\b/);
    assert.ok(value.includes("SAYSO_PREVIEW: ${{ inputs.channel != 'release' && '1' || '' }}"));
    assert.match(releaseStep(value), /if: github\.event_name == 'workflow_dispatch' && inputs\.channel == 'release'\s/);
    assert.match(releaseStep(value), /check-release\.mjs --integrated --channel=release/);
    assert.match(value, /deploy:\s+if: .*inputs\.deploy.*default_branch.*\s+needs: build/);
    assert.match(value, /environment:\s+name: github-pages\b/);
  }
});
