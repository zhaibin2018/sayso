import assert from "node:assert/strict";
import test from "node:test";
import {
  databaseSample,
  withRequestLatency,
  latencyStage,
  uploadAdmission,
  frameWriteStarted,
  frameWriteAck,
  readStaticEvidence,
  heartbeatProof,
  readOutcome,
  measureDatabase,
} from "../lib/request-latency.ts";

test("latency splits only complete SQL metadata and never inspects application rows", () => {
  const meta = { timings: { sql_duration_ms: 2 }, served_by_colo: "SIN", served_by_region: "APAC" };
  const result = { meta, results: [{ secret: "PRIVATE" }] };
  const sample = databaseSample("batch", [result, result], 11, 2, false);
  assert.equal(sample.sql_duration_ms, 4);
  assert.equal(sample.non_sql_ms, 7);
  assert.deepEqual(sample.served_by_colo, ["SIN"]);
  for (const [op, value] of [
    ["first", result],
    ["raw", [result]],
    ["batch", [result]],
    ["run", { meta: { duration: 2 } }],
  ] as const) {
    const partial = databaseSample(op, value, 11, op === "batch" ? 2 : 1, false);
    assert.equal(partial.sql_duration_ms, null);
    assert.equal(partial.non_sql_ms, null);
    assert.ok(!JSON.stringify(partial).includes("PRIVATE"));
  }
});

test("upload abort snapshots the actual in-flight stage separately from a later commit acknowledgement", async (t) => {
  const rows: Record<string, any>[] = [];
  t.mock.method(console, "info", (line: string) => rows.push(JSON.parse(line)));
  const controller = new AbortController();
  const request = new Request("https://local/v1/device/frame?private=PRIVATE", {
    signal: controller.signal,
    headers: { authorization: "PRIVATE" },
  });
  const expected = new Response(null, { status: 202 });
  assert.equal(
    await withRequestLatency(request, async () => {
      uploadAdmission("signed_permit");
      latencyStage("FRAME_TRANSACTION_BATCH");
      frameWriteStarted();
      await measureDatabase("run", 1, async () => {
        controller.abort();
        return { meta: { duration: 1 } };
      });
      frameWriteAck(true);
      return expected;
    }),
    expected,
  );
  assert.equal(rows[0].event, "upload_aborted");
  assert.equal(rows[0].stage, "FRAME_TRANSACTION_BATCH");
  assert.equal(rows[0].commit_state, "awaiting_ack");
  assert.equal(rows[1].commit_state, "confirmed");
  assert.equal(rows[1].d1.length, 1);
  assert.ok(!JSON.stringify(rows).includes("PRIVATE"));
});

test("read diagnostics keep no-image outcomes distinct and preserve thrown errors", async (t) => {
  const rows: Record<string, any>[] = [];
  t.mock.method(console, "info", (line: string) => rows.push(JSON.parse(line)));
  for (const [miss, reason, expected] of [
    ["no_frame", "NO_FRESH_FRAME", "no_frame"],
    ["frame_too_old", "NO_FRESH_FRAME", "frame_too_old"],
    ["frame_expired", "NO_FRESH_FRAME", "frame_expired"],
    ["frame_too_old", "static", "static_proof_expired"],
    ["frame_too_old", "action_barrier", "action_barrier"],
    ["frame_too_old", "callback_sequence_mismatch", "callback_sequence_mismatch"],
    ["", "CAPTURE_PAUSED", "sharing_stopped"],
    ["private", "PRIVATE", "other"],
  ]) {
    await withRequestLatency(new Request("https://local/mcp"), async () => {
      if (reason === "static") readStaticEvidence(true, 1, 1, 6001, 5000, false, true);
      if (reason === "action_barrier" || reason === "callback_sequence_mismatch")
        readStaticEvidence(true, 1, 1, 100, 5000, false, true, reason);
      readOutcome("unavailable", reason, miss, 2, 150);
      return new Response();
    });
    assert.equal(rows.at(-1)?.read_reason, expected);
  }
  const err = new Error("PRIVATE");
  await assert.rejects(
    withRequestLatency(new Request("https://local/mcp"), () =>
      measureDatabase("first", 1, async () => {
        throw err;
      }),
    ),
    (e) => e === err,
  );
  assert.equal(rows.at(-1)?.d1[0].failed, true);
  assert.ok(!JSON.stringify(rows).includes("PRIVATE"));
});

test("heartbeat diagnostics distinguish an absent presentation, clock rejection and renewal", async t => {
  const rows: Record<string,unknown>[] = [];
  t.mock.method(console, "info", (line: string) => rows.push(JSON.parse(line)));
  for (const [supplied,matched] of [[false,false],[true,false],[true,true]]) {
    await withRequestLatency(new Request("https://local/v1/device/worker/heartbeat"),async()=>{
      heartbeatProof(supplied,true,matched,"presentation_clock_window");
      return new Response();
    });
    assert.equal(rows.at(-1)?.repeat_supplied,supplied);
    assert.equal(rows.at(-1)?.renewal_matched,matched);
    assert.equal(rows.at(-1)?.renewal_miss,supplied&&!matched?"presentation_clock_window":undefined);
  }
});
