import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
// Match the shipped build's journal profile. The diagnostic build additionally
// writes verbose call rows which are outside the D330 production contract.
globalThis.__SAYSO_DIAGNOSTICS__ = false;
const {environment,epoch,localRuntime,PhoneSim,scenarios,writeSimClock}=await import("../tests/sim/phone-sim.ts");
const {loadR7,phase}=await import("../tests/sim/r7-data.ts");
const {latencyScenario,legacyVisibilityTimeline}=await import("../tests/sim/latency-scenarios.ts");

const options = Object.fromEntries(process.argv.slice(2).map(arg => {
    const i = arg.indexOf("=");
    if (!arg.startsWith("--") || i < 0) throw Error("Expected --option=value: " + arg);
    return [arg.slice(2, i), arg.slice(i + 1)];
}));
const tier = options.tier ?? "quick";
assert.ok(["quick", "full"].includes(tier));
const seed = Number(options.seed ?? 42);
assert.ok(Number.isSafeInteger(seed) && seed >= 0);
const repeats = Number(options.repeat ?? 1);
assert.ok(Number.isSafeInteger(repeats) && repeats >= 1);
const hash = value => createHash("sha256").update(value).digest("hex");
const fixture = JSON.parse(readFileSync("contracts/sim-calibration.v1.json", "utf8"));

const fetchLocal = globalThis.fetch;
globalThis.fetch = (resource, ...args) => {
    const url = new URL(resource instanceof Request ? resource.url : resource);
    if (!["offline.invalid", "127.0.0.1", "[::1]"].includes(url.hostname)) {
        throw Error("Offline R7 blocked a non-loopback request");
    }
    return fetchLocal(resource, ...args);
};

const stableValue = value => typeof value === "string"
    ? value.replaceAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,":id")
    : value;
const output = options.output;
const elapsed = started => Math.round(performance.now() - started);
async function inLab(run) {
    const env = await environment();
    try {
        return await run(env);
    } finally {
        await env.runtime.dispose();
    }
}

async function preflight() {
    for (const [path, expected] of Object.entries(fixture.fixtures)) {
        assert.equal(hash(readFileSync(path)), expected, path);
    }
    const contract = loadR7();
    await inLab(async env => {
        const residual = await env.raw.prepare("SELECT name FROM sqlite_master WHERE lower(sql) LIKE ?")
            .bind("%julianday('now')%").all();
        assert.deepEqual(residual.results, []);
        assert.equal(await env.raw.prepare("SELECT now FROM sim_clock").first("now"), epoch);
        await writeSimClock(env.raw, epoch + 1000);
        assert.equal(await env.raw.prepare("SELECT now FROM sim_clock").first("now"), epoch + 1000);
        const sim = await PhoneSim.start(env);
        sim.load({ id:"preflight", events: [
            { t:0, type:"callback", pixels:"A" }, { t:0, type:"upload" },
            { t:0, type:"read", expect:{ result:"image", max_ms:3000, reason:null, usable_for_input:true } }
        ]});
        await sim.play();
        assert.equal(sim.readMetrics.length, 1);
    });
    return contract;
}

function plan(contract) {
    const jobs = [];
    const registry = Object.fromEntries(contract.r7_inventory.map(row => [row.id, row]));
    for (const row of contract.r7_cases) {
        if (tier === "quick" && registry[row.id].tier === "full" && !(row.id==="SV02"&&row.variant.startsWith("read_query_1")) && !options.only) continue;
        if (tier === "quick" && !options.only && row.id === "NW04" && row.variant !== "1600") continue;
        const delays = tier === "quick" && row.id !== "RD04" ? row.d1_delay_ms.slice(0, 1) : row.d1_delay_ms;
        for (const delay of delays) {
            jobs.push({ ...row, delay, run: async sim => {
                if (row.backlog) {
                    await sim.env.raw.prepare("UPDATE sb_maintenance_state SET telemetry_overloaded=1 WHERE id=1").run();
                }
                if (row.handler === "heartbeat_boundary") return sim.heartbeatBoundary(row.age);
                if (row.handler === "replug") return sim.replug();
                if (row.handler === "blink_changed_at_input") return sim.blinkChangedAtInput();
                if (row.handler === "static_kind") return sim.staticKind(row.tool,row.quiet_ms,row.callbacks);
                if (row.handler === "retention_mid_session") return sim.retentionDuringShare();
                sim.load(row);
                return sim.play();
            }});
        }
    }
    for (const scenario of scenarios) {
        const row = contract.r7_inventory.find(row => row.name === scenario.id || (scenario.id === "upload_response_refresh" && row.id === "RD18"));
        assert.ok(row, scenario.id + " missing from review");
        if (scenario.id === "open_app_continuous") {
            for (const fps of scenario.fps) for (const delay of scenario.d1_latency_ms) {
                if (tier === "quick" && delay !== 100) continue;
                const count = tier === "quick" ? 1 : scenario.phase_count;
                for (let i = 0; i < count; i++) {
                    const offset = i ? phase(seed, i, Math.round(1000 / fps)) : 0;
                    jobs.push({ id:row.id, variant:"fps"+fps+"-phase"+i, delay,
                        run: sim => sim.openApp(fps, delay, delay, offset) });
                }
            }
            continue;
        }
        const delays = tier === "quick" ? [100] : [100, 300, 500];
        for (const delay of delays) {
            jobs.push({ id:row.id, variant:"existing_timeline", delay, run: async sim => {
                sim.load(latencyScenario(scenario, delay));
                return sim.play();
            }});
        }
        if (tier === "quick" && ["flowing_wifi", "leave_sayso", "upload_response_refresh"].includes(scenario.id)) {
            jobs.push({ id:row.id, variant:"measured_d1_samples", delay:100, calibrated:true, run: async sim => {
                sim.load(scenario);
                return sim.play();
            }});
        }
        if (scenario.id === "stop_everything") {
            for (const interruption of scenario.interruptions) for (const stage of scenario.stages) {
                jobs.push({ id:row.id, variant:interruption+"-"+stage, delay:100,
                    run: sim => sim.interrupted(stage, interruption) });
            }
        }
    }
    for (const id of ["flowing_wifi", "static_120s", "upload_response_refresh", "leave_sayso", "change_before_click", "stop_everything"]) {
        const scenario = scenarios.find(row => row.id === id);
        jobs.push({ id:"MX01", variant:id+"-3465", delay:100, app:"3465", run: async sim => {
            const timeline=latencyScenario(scenario,100);
            sim.load(id==="leave_sayso"?legacyVisibilityTimeline(timeline):timeline);
            return sim.play();
        }});
    }
    return jobs.filter(job => !options.only || [job.id, registry[job.id]?.name].includes(options.only))
        .filter(job => !options.variant || job.variant === options.variant)
        .filter(job => !options.delay || job.delay === Number(options.delay));
}

async function run(job, lab) {
    const started = performance.now();
    let error;
    let read = [], discrepancies = [];
    try {
        await lab(async env => {
            const sim = await PhoneSim.start(env, { app:job.app, d1Delay:job.calibrated?undefined:job.delay, seed, faults:job.faults, journal:true });
            try {
                await job.run(sim);
            } catch (cause) {
                const expected = cause.expected, actual = cause.actual;
                error = {
                    message:cause.generatedMessage ? cause.code : String(cause.message).slice(0, 600),
                    expected:typeof expected === "object" ? JSON.stringify(expected).slice(0, 400) : expected,
                    actual:typeof actual === "object" ? JSON.stringify(actual).slice(0, 400) : actual,
                    reason:sim.trace.at(-1)?.reason,
                    reproduce:"node scripts/r7.mjs --tier="+tier+" --only="+job.id+" --variant="+job.variant+" --delay="+job.delay+" --seed="+seed,
                    timeline:sim.trace.filter(event => event.at >= sim.time - 1000).slice(-20),
                };
            }
            try { await sim.checkInvariants(); } catch (cause) {
                if (Array.isArray(cause.actual)) discrepancies = cause.actual;
                else throw cause;
            }
            read = sim.readMetrics;
        });
    } catch (cause) {
        error = { message:"environment failure: " + String(cause.message), detail:cause.cause?.code };
    }
    let status = error?.message.startsWith("environment failure: ") ? "environment" : error || discrepancies.length ? "fail" : "pass";
    if(status==="fail"){
        const missingFalse=job.id==="AU01"&&!error&&discrepancies.length>0&&discrepancies.every(item=>item.startsWith("INV6 "));
        const snapshotError=job.id==="SV02"&&job.variant.startsWith("read_query_1")&&read.some(row=>row.reason==="INTERNAL_ERROR"&&row.images===0);
        if(missingFalse||snapshotError)status="pending_merge";
    }
    return {id:job.id,variant:job.variant,delay:job.delay,status,read,discrepancies,error,wall_ms:elapsed(started)};
}

function compare(old, current) {
    const previous = new Map(old.map(row => [row.id+"/"+row.variant+"/"+row.delay, row]));
    const warnings = [];
    for (const row of current) {
        const key = row.id+"/"+row.variant+"/"+row.delay, baseline = previous.get(key);
        if (!baseline || !baseline.read.length || !row.read.length) continue;
        const p90 = values => values.toSorted((a,b) => a-b)[Math.ceil(values.length*.9)-1];
        const before = p90(baseline.read.map(r => r.elapsed)), after = p90(row.read.map(r => r.elapsed));
        if (after > before * 1.2) warnings.push({key,before,after,metric:"p90_virtual_ms"});
        const qBefore = p90(baseline.read.map(r => r.queries)), qAfter = p90(row.read.map(r => r.queries));
        if (qAfter > qBefore) warnings.push({key,before:qBefore,after:qAfter,metric:"p90_d1_round_trips"});
    }
    return warnings;
}

const report = { tier, seed, rounds:[], matrix:{}, warnings:[] };
let failed = false;
for (let i = 0; i < repeats; i++) {
    const started = performance.now();
    let contract;
    try {
        try { contract = await preflight(); }
        catch { contract = await preflight(); }
    } catch (cause) {
        report.rounds.push({ status:"environment", error:String(cause.message), wall_ms:elapsed(started) });
        failed = true;
        break;
    }
    const jobs = plan(contract);
    assert.ok(jobs.length, "No R7 jobs matched the requested filter");
    for (const row of contract.r7_inventory) for (const guard of row.guards) {
        const ids = report.matrix[guard] ??= [];
        if (!ids.includes(row.id)) ids.push(row.id);
    }
    const rows = [];
    // Separate D1 and R2 namespaces per case, with one serial workerd process per batch.
    const batchSize = 12;
    for (let start = 0; start < jobs.length; start += batchSize) {
        const batch = jobs.slice(start, start + batchSize);
        const runtime = localRuntime(batch.length);
        try {
            for (const [slot, job] of batch.entries()) {
                rows.push(await run(job, async action => action(await environment({runtime,slot}))));
            }
        } finally {
            await runtime.dispose();
        }
    }
    const stable = rows.map(({wall_ms, error, ...row}) => ({
        ...row, error:error && {message:stableValue(error.message),expected:stableValue(error.expected),
            actual:stableValue(error.actual),reason:error.reason},
    }));
    const counts = Object.fromEntries(["pass","fail","pending_merge","environment"].map(status=>[status, rows.filter(row=>row.status===status).length]));
    const round = {status:counts.environment?"environment":counts.fail?"fail":counts.pending_merge?"pending_merge":"pass",
        sha256:hash(JSON.stringify(stable)),wall_ms:elapsed(started),counts,rows};
    report.rounds.push(round);
    const prior = report.rounds.at(-2)?.rows ?? (i===0 && options.previous
        ? JSON.parse(readFileSync(options.previous,"utf8")).rounds.at(-1)?.rows : null);
    if (prior) report.warnings.push(...compare(prior, rows));
    if (round.status !== "pass") failed = true;
    if (output) writeFileSync(output, JSON.stringify(report, null, 2)+"\n");
    console.log("R7_ROUND", JSON.stringify({index:i+1, ...round, rows:undefined}));
}
if (repeats>1) {
    report.stable = report.rounds.length === repeats && report.rounds.every(row => row.status !== "environment"
        && row.sha256 === report.rounds[0].sha256);
    if (!report.stable) failed = true;
}
if (output) writeFileSync(output, JSON.stringify(report,null,2)+"\n");
else for (const round of report.rounds) for (const row of round.rows ?? []) {
    if (row.status !== "pass") console.error(JSON.stringify(row));
}
for (const warning of report.warnings) console.warn("R7_PERF_REGRESSION",JSON.stringify(warning));
process.exitCode=failed?1:0;
