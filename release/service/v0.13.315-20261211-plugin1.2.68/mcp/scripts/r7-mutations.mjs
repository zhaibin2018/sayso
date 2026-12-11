import assert from "node:assert/strict";
import {cpSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";

const output=process.argv[2];
assert.ok(output,"Usage: node scripts/r7-mutations.mjs <output.json>");
const scratch=mkdtempSync(join(tmpdir(),"sayso-r7-mutations-"));
const test=(file,pattern)=>["--test","--test-reporter=tap","--test-name-pattern="+pattern,"tests/"+file+".test.ts"];
const scenario=(id,variant)=>["scripts/r7.mjs","--tier=full","--only="+id,...(variant?["--variant="+variant]:[])];
const cases=[
    {id:1,guards:["VS06","INV2"],file:"lib/screen-release.ts",
        from:"s.capture_generation IS ? AS generation_ok",to:"(s.capture_generation IS ? OR 1) AS generation_ok",
        args:test("r7-actions-workerd","isolated_release_generation_fence")},
    {id:2,guards:["RD12","IN01"],file:"lib/static-input-freshness.ts",
        from:"AND json_extract(history.acceptance_json,'$.metadata.content_sha256') IS NOT f.sha256)",
        to:"AND 0 AND json_extract(history.acceptance_json,'$.metadata.content_sha256') IS NOT f.sha256)",
        extra:['`${m("_same_pixels_since_seq")}<=${p("frameSeq")}`','"1"'],
        args:test("bridge","R3/R5 static source requires one continuous run")},
    {id:3,guards:["AU03"],file:"lib/freshness-contract.ts",
        from:"staticChannelLivenessMS = 5000",to:"staticChannelLivenessMS = 6000",
        args:scenario("AU03","5000")},
    {id:4,guards:["IN09"],file:"lib/app-search-fence.ts",
        from:">original.phone_ack_mono_ms+300",to:">original.phone_ack_mono_ms+0",
        args:test("server-three","search input binds accepted capture")},
    {id:5,guards:["AU01"],file:"lib/screen-release.ts",
        from:"s.control_epoch=? AS epoch_ok",to:"(s.control_epoch=? OR 1) AS epoch_ok",
        args:test("r7-actions-workerd","isolated_release_control_epoch_fence")},
    {id:6,guards:["VS01"],file:"lib/bridge-engine.ts",
        from:'if(miss==="SAYSO_SCREEN_HIDDEN"&&!sourceReview&&!newerThan){',
        to:'if(miss==="SAYSO_SCREEN_HIDDEN"&&!sourceReview&&!newerThan)return finish({state:"unavailable",reason:miss});\n      if(false){',
        args:scenario("VS01","existing_timeline")},
    {id:12,gate:7,guards:["RD05"],file:"lib/freshness-contract.ts",from:"readFindBudgetMS = 2200",to:"readFindBudgetMS = 2900",
        args:scenario("RD05","2990")},
];
// The publication gate has three independent SQL consumers. Mutate one file per copy.
for(const [site,file,from,to] of [
    ["point","lib/visual-read-publication.ts"," AND p.published=1",""],
    ["static","lib/static-input-freshness.ts","FROM refs WHERE published=1 AND seq>","FROM refs WHERE seq>"],
    ["action","lib/action-admission.ts","WHERE ${scope} AND published=1","WHERE ${scope}"],
]){
    cases.push({id:"8-"+site,gate:8,guards:["D331"],file,from,to,
        args:test("bridge","D331 post-final clock reversal")});
}
cases.push(
    {id:"9-point-lookup",gate:9,guards:["D333"],file:"lib/point-input.ts",
        from:"  requirePublishedLookup(visualLookup.reason);",
        to:'  if(visualLookup.reason==="released_frame_not_found")return visualLookup;\n  requirePublishedLookup(visualLookup.reason);',
        args:test("bridge","D333 reference recovery after prune")},
    {id:"10-drag-dispatch",gate:10,guards:["D333"],file:"lib/point-input.ts",
        from:"AND ${pointOrigin} IS NOT NULL AND ${visualReadPointOriginSQL(pointOrigin,clock,[command+\".id\"])}",
        to:"AND (${pointOrigin} IS NULL OR ${visualReadPointOriginSQL(pointOrigin,clock,[command+\".id\"])} )",
        args:test("bridge","D333 drag dispatch requires")},
    {id:"11-internal-search",gate:11,guards:["D333B"],file:"lib/mouse-control.ts",
        from:"    ]),longPress?.proof);",to:"    ]),longPress?.proof,true);",
        args:test("bridge","D333 ordinary drag refuses the internal")},
    {id:"12-position-source",gate:12,guards:["D336"],file:"lib/mouse-control.ts",
        from:"source_frame_id:source?.frame??g.frame_id",to:"source_frame_id:g.frame_id",
        args:test("freshness-scenarios","D336 positioned input binds the delivered frame / park")},
    {id:"13-fresh-as-static",gate:13,guards:["D336"],file:"lib/mouse-control.ts",
        from:"const staticInput=source?.staticScreen?source:null;",to:"const staticInput=source;",
        args:test("freshness-scenarios","D336 positioned input binds the delivered frame / park")},
    {id:"14-preserve-published",gate:14,guards:["D339"],file:"lib/visual-read-publication.ts",
        from:"(published=1 AND delivery_seq<?)",to:"(0 AND delivery_seq<?)",
        args:test("bridge","D339 fresh then static delivery binds latest proof")},
    {id:"15-match-candidate",gate:15,guards:["D340"],file:"lib/visual-read-publication.ts",
        from:"AND (published=0 OR (published=1 AND delivery_seq<?))",to:"AND ((published=0 AND proof=?) OR (published=1 AND delivery_seq<?))",
        extra:["device,deliverySeq,deliverySeq).run()","device,deliverySeq,proof,deliverySeq).run()"],
        args:test("bridge","D340 same-frame dropped reread while first delivery awaits publication")},
    {id:"16-stage-as-published",gate:16,guards:["D341"],file:"lib/bridge-engine.ts",
        from:'Number(view.origin!=="visual_read")',to:"1",
        args:test("bridge","D331 post-final clock reversal")},
    {id:"17-before-final-review",gate:17,guards:["D341"],file:"lib/mcp-protocol.ts",
        from:"      const releasedAt=clockCurrent?now():null",to:"      if(images.length===1)options.onImageReleased?.();\n      const releasedAt=clockCurrent?now():null",
        extra:["try{options.onImageReleased();}","try{/* moved above the final age check */}"],
        args:test("bridge","D341 publication remains pending if the final database review ages out")},
    {id:"18-zero-image-proof",gate:18,guards:["D341"],file:"lib/mcp-protocol.ts",
        from:"delete clean.source_point_proof;",to:"/* retain the synthetic candidate in the zero-image projection */",
        extra:["makeResult({...fields,state:\"unavailable\",reason,metadata:undefined","makeResult({...fields,source_point_proof:summary.source_point_proof,state:\"unavailable\",reason,metadata:undefined"],
        args:test("bridge","D331 post-final clock reversal")},
    {id:"19-position-scope",gate:19,guards:["D341"],file:"lib/position-source.ts",
        from:"WHERE ${scope.original_scope} AND ${scope.visual_capability}",to:"WHERE ${scope.visual_capability}",
        args:test("bridge","D341 positioned input rejects a changed source hardware boot")},
    {id:20,guards:["covtests: broadcast identity"],file:"lib/bridge-engine.ts",
        from:'currentInput.broadcast!==metadata.broadcast_id',to:'currentInput.broadcast===metadata.broadcast_id',
        args:test("action-screen-guards","broadcast identity changes")},
    {id:21,guards:["covtests: static point"],file:"lib/screen-release.ts",
        from:"if(source&&ledger.length){",to:"if(source&&!ledger.length){",
        args:test("action-screen-guards","staged point from a different frame")},
    {id:22,guards:["covtests: cancellation on wake"],file:"lib/open-app-search.ts",
        from:'if (options.signal?.aborted) return finish("STOPPED");\n      if (expired())',
        to:'if (expired())',args:test("server-three","system search stops on poll wake")},
    {id:23,guards:["D365: old publication"],file:"drizzle/0048_invalidate_legacy_visual_reads.sql",
        from:"SET published=0",to:"SET published=published",
        args:test("bridge","D365 invalidates 0047")},
    {id:25,guards:["B1: read-only then internal search"],file:"lib/action-admission.ts",
        from:"frame && !allowInternalSearchWithoutRow",to:"frame",
        args:test("freshness-scenarios","B1 read-only delivery then allowed search")},
    {id:24,guards:["D365: other commands"],file:"drizzle/0048_invalidate_legacy_visual_reads.sql",
        from:" WHERE command_id='visual_read'",to:"",
        args:test("bridge","D365 resets every pre-existing")},
);
const commandArgs=entry=>entry.args[0]==="scripts/r7.mjs"?[...entry.args,"--output="+join(scratch,"scenario.json")]:entry.args;
function execute(directory,entry){
    const result=spawnSync(process.execPath,commandArgs(entry),{cwd:directory,encoding:"utf8",timeout:180_000,maxBuffer:8_000_000});
    const tests=Number(result.stdout?.match(/^# tests (\d+)/m)?.[1]??0);
    const failed=Number(result.stdout?.match(/^# fail (\d+)/m)?.[1]??0);
    const round=(result.stdout??"").split("\n").findLast(line=>line.startsWith("R7_ROUND "));
    let status="invalid";
    if(round){
        const value=JSON.parse(round.slice("R7_ROUND ".length));
        if(value.counts.environment===0)status=value.counts.fail>0?"fail":"pass";
    }else if(!result.error&&tests>0)status=failed?"fail":result.status===0?"pass":"invalid";
    return {status,exit:result.status,tests,failed};
}
const results=[];
for(const entry of cases){
    const start=performance.now();
    const directory=join(scratch,String(entry.id));
    mkdirSync(directory);
    for(const path of ["lib","db","worker","contracts","scripts","tests","drizzle","vendor","package.json"])
        cpSync(path,join(directory,path),{recursive:true});
    symlinkSync(resolve("node_modules"),join(directory,"node_modules"),"junction");
    const before=execute(directory,entry);
    const file=join(directory,entry.file),source=readFileSync(file,"utf8");
    assert.equal(source.split(entry.from).length,2,entry.file+" mutation anchor");
    let mutant=source.replace(entry.from,entry.to);
    if(entry.extra){
        assert.equal(mutant.split(entry.extra[0]).length,2,entry.file+" second mutation anchor");
        mutant=mutant.replace(...entry.extra);
    }
    writeFileSync(file,mutant);
    const after=execute(directory,entry);
    const verdict=before.status!=="pass"?"baseline_not_green":after.status==="fail"?"caught":after.status==="pass"?"survived":"invalid";
    results.push({id:entry.id,gate:entry.gate??entry.id,guards:entry.guards,file:entry.file,before,after,verdict,wall_ms:Math.round(performance.now()-start)});
    writeFileSync(output,JSON.stringify(results,null,2)+"\n");
    console.log("R7_MUTATION",JSON.stringify(results.at(-1)));
}
process.exitCode=results.some(row=>row.verdict!=="caught")?1:0;
