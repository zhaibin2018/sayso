import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {randomBytes,randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {environment,epoch,PhoneSim,scenarios} from "../tests/sim/phone-sim.ts";
import {latencyScenario,legacyVisibilityTimeline} from "../tests/sim/latency-scenarios.ts";

const [checkout,output] = process.argv.slice(2);
assert.ok(checkout && output, "Usage: node scripts/r7-baseline.mjs <0.13.314 checkout> <output.json>");
const workerRoot=resolve(checkout);
assert.equal(JSON.parse(readFileSync(resolve(workerRoot,"package.json"),"utf8")).version,"0.13.314");
const {r7_cases:expanded}=JSON.parse(readFileSync("contracts/freshness-scenarios.v1.json","utf8"));
const rows=[];
const redact=message=>message.replaceAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,":id");
async function run(matrix,id,app,worker,driver){
    const env=await environment(worker==="314"?{workerRoot}:{});
    const started=performance.now();
    try {
        const sim=await PhoneSim.start(env,{app,d1Delay:100,journal:worker==="315"});
        let error;
        try {
            await driver(sim);
            await sim.checkInvariants();
        } catch(cause) {
            error=redact(String(cause.message)).slice(0,600);
        }
        rows.push({matrix,id,app,worker,status:error?"fail":"pass",error,read:sim.readMetrics,
            wall_ms:Math.round(performance.now()-started)});
    } finally {
        await env.runtime.dispose();
    }
    writeFileSync(output,JSON.stringify({rows},null,2)+"\n");
}
function timeline(sim,scenario,app,legacy){
    const data=latencyScenario(scenario,100);
    if(scenario.id==="leave_sayso"){
        if(app==="3465")legacyVisibilityTimeline(data);
        else if(legacy){
            // 314 still returns immediately while hidden (design 0.4/R2).
            // After the 3466 visibility wake, reads use the new generation.
            data.events.find(event=>event.type==="read").expect={
                result:"no_image",reason:"SAYSO_SCREEN_HIDDEN",max_ms:3000
            };
        }
    }
    if(legacy||app==="3465"){
        for(const event of data.events){
            if(event.receiptError==="SCREEN_CHANGED_SINCE_IMAGE"){
                event.legacyReceiptError=event.expect.mode==="static"?"ABSOLUTE_GEOMETRY_TOO_OLD":"MOUSE_PRECONDITION_FAILED";
            }
        }
        if(app==="3465"&&scenario.variant==="callback_jitter_after_read"){
            for(const event of data.events)if(event.t>=2200)event.t+=500;
        }
    }
    sim.load(data);
    return sim.play();
}
const baseline=["flowing_wifi","static_120s","leave_sayso","open_app_continuous","change_before_click","stop_everything"];
for(const app of ["3465","3466"])for(const id of baseline){
    await run("MX02",id,app,"314",sim=>id==="open_app_continuous"?
        sim.openApp(3,100,100):timeline(sim,scenarios.find(item=>item.id===id),app,true));
}
const unsafe=[...scenarios,...expanded].filter(item=>item.events.some(event=>event.unsafe));
for(const worker of ["314","315"])for(const app of ["3465","3466"]){
    for(const scenario of unsafe)await run("MX03",scenario.variant??scenario.id,app,worker,
        sim=>timeline(sim,scenario,app,worker==="314"));
}
for(const app of ["3465","3466"])for(const advertise of [false,true]){
    await run("MX04",advertise?"new_upload_header":"ordinary_upload",app,"314",async sim=>{
        sim.load({id:"legacy_accepts_upload",expected_pixels:"A",events:[
            {t:0,type:"callback",pixels:"A"},{t:0,type:"upload",advertise_refresh_upload:advertise},
            {t:100,type:"read",expect:{result:"image",max_ms:3000}},
        ]});
        await sim.play();
    });
}
await run("MX05","rollback_same_d1","3466","315",async phone=>{
    const legacy=await environment({workerRoot});
    try{
        phone.load({id:"rollback",events:[
            {t:0,type:"callback",pixels:"A"},{t:0,type:"upload"},
            {t:1200,type:"heartbeat",replay:true},
        ]});
        await phone.runUntil(2200);
        const before=await phone.mcp("read_screen",{wait_for_new_ms:0});
        assert.equal(before.structuredContent.state,"repeated");
        const db=phone.service.db;
        await phone.checkInvariants();
        phone.env.worker=legacy.worker;
        phone.env.legacy=true;
        phone.service=new legacy.worker.BridgeEngine({db,bucket:phone.env.bucket,schedule:()=>{},
            now:()=>epoch+phone.time,
            readTiming:{now:()=>phone.time,sleep:ms=>phone.runUntil(phone.time+ms)},
            framePermits:new legacy.worker.FrameUploadPermits(randomBytes(32).toString("hex"))
        });
        phone.captureJournal=false;
        await phone.beat();
        assert.equal(phone.protocols.source_binding,undefined);
        await phone.callback("B");
        await phone.upload(phone.source,{t:phone.time,type:"upload"});
        const {structuredContent:after}=await phone.mcp("read_screen",{wait_for_new_ms:0});
        assert.equal(after.state,"available");
        assert.equal(after.metadata.frame_id,phone.source.id);
        const point=await phone.mcp("click_at",{source_frame_id:after.metadata.frame_id,source_point_proof:after.source_point_proof,
            x:5,y:12,image_width:16,image_height:32,orientation_epoch:0,wait_ms:0,observe_after:false,idempotency_key:randomUUID()});
        const grant=await phone.claim();
        assert.ok(grant.command_id);
        assert.equal(grant.paired_click_command.command_id,point.structuredContent.command_id);
        assert.equal(grant.source_binding,undefined);
        await phone.reportPoint(grant,null);
    }finally{
        await legacy.runtime.dispose();
    }
});
for(const matrix of ["MX02","MX03","MX04","MX05"]){
    const selected=rows.filter(row=>row.matrix===matrix);
    console.log(matrix,selected.filter(row=>row.status==="pass").length+"/"+selected.length);
}
process.exitCode=rows.some(row=>row.status==="fail")?1:0;
