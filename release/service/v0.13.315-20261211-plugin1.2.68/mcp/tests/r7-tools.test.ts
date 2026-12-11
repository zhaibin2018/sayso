import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {test} from "node:test";
import {environment,epoch,PhoneSim,replaceSimClock} from "./sim/phone-sim.ts";
import {runConcurrent} from "./sim/r7-concurrent.ts";
import {loadR7,phase,validateEvent} from "./sim/r7-data.ts";

test("R7 schema rejects misspelled fields, unsafe expectations, and unknown actions",()=>{
  loadR7();
  assert.throws(()=>validateEvent({t:0,type:"rotate"},"test"),/unknown event/);
  assert.throws(()=>validateEvent({t:0,type:"control",action:"rotte"},"test"),/invalid control/);
  assert.throws(()=>validateEvent({t:0,type:"upload",unexpected:true} as never,"test"),/unknown field/);
  assert.throws(()=>validateEvent({t:0,type:"input",unsafe:true,expect:{first_write:true}},"test"),/unsafe write/);
});

test("R7 replaces both SQL clocks and leaves unrelated SQL intact",()=>{
  const rounded="CAST(ROUND((julianday('now')-2440587.5)*86400000) AS INTEGER)";
  const plain="CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)";
  assert.equal(replaceSimClock("SELECT "+rounded+","+plain+",CAST(3 AS INTEGER)"),
    "SELECT (SELECT now FROM sim_clock),(SELECT now FROM sim_clock),CAST(3 AS INTEGER)");
  const offsets=Array.from({length:10},(_,i)=>phase(42,i,333));
  assert.deepEqual(offsets,Array.from({length:10},(_,i)=>phase(42,i,333)));
  assert.ok(new Set(offsets).size>8);
});

test("R7 overlapping phone I/O does not absorb a Worker query or move its clock backwards",async t=>{
  const env=await environment();
  let release!:()=>void,entered!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  const started=new Promise<void>(resolve=>{entered=resolve;});
  try{
    const sim=await PhoneSim.start(env,{d1Delay:100});
    const post=sim.post.bind(sim);
    t.mock.method(sim,"post",async(...args:Parameters<typeof post>)=>{
      entered();
      await gate;
      return post(...args);
    });
    sim.load({id:"overlap",events:[{t:0,type:"callback",pixels:"A"},{t:0,type:"upload"}]});
    const device=sim.runUntil(0);
    await started;
    const worker=sim.service.stmt("SELECT 1 AS present").first<{present:number}>();
    release();
    await device;
    assert.equal((await worker)?.present,1);
    assert.equal(sim.time,100);
  }finally{
    release();
    await env.runtime.dispose();
  }
});

test("R7 virtual time is monotonic and preserves FIFO uploads with the same timestamp",async()=>{
  const env=await environment();
  try {
    const uploads:string[]=[];
    const sim=await PhoneSim.start(env,{observeResponse:record=>{
      if(record.route==="/v1/device/frame")uploads.push(String(record.request?.frame_seq));
    }});
    sim.load({id:"scheduler",events:[
      {t:50,type:"callback",pixels:"A"},{t:50,type:"upload"},
      {t:50,type:"callback",pixels:"B"},{t:50,type:"upload",expect_status:409,expect_code:"OLD_FRAME"}
    ]});
    await sim.runUntil(49);
    assert.deepEqual(uploads,[]);
    await sim.runUntil(50);
    assert.deepEqual(uploads,["1","2"]);
    await sim.runUntil(25);
    assert.equal(sim.time,50);
    assert.equal(await env.raw.prepare("SELECT now FROM sim_clock").first("now"),epoch+50);
  } finally {await env.runtime.dispose();}
});

test("R7 D1 faults go through the real device error mapping and are consumed once",async()=>{
  const env=await environment();
  try {
    const sim=await PhoneSim.start(env,{faults:[{device:true,number:1,delay:32,fail:true}]});
    sim.load({id:"injected-heartbeat",events:[
      {t:40,type:"heartbeat",expect_status:500,expect_code:"INTERNAL_ERROR"},
      {t:80,type:"heartbeat"}
    ]});
    await sim.runUntil(80);
    assert.equal(sim.time,80);
    assert.deepEqual(sim.trace.filter(row=>row.route==="/v1/device/worker/heartbeat").map(row=>[row.at,row.status]),
      [[72,500],[80,200]]);
  } finally {await env.runtime.dispose();}
});

test("R7 concurrent scheduler advances only at explicit barriers and keeps equal-time ordering",async()=>{
  const clock={time:0,runUntil:async function(at:number){this.time=at;}};
  const trace:string[]=[];
  const original=clock.runUntil;
  const result=await runConcurrent(clock,["A","B"].map((name,index)=>({at:index*100,run:async()=>{
    trace.push(name+"/start/"+clock.time);
    await clock.runUntil(200);
    trace.push(name+"/end/"+clock.time);
    return name;
  }})));
  assert.deepEqual(trace,["A/start/0","B/start/100","A/end/200","B/end/200"]);
  assert.deepEqual(result,["A","B"]);
  assert.equal(clock.runUntil,original);
});

test("R7 correlates a minimal no-image result with the actual deferred journal",async()=>{
  const env=await environment();
  try{
    const phone=await PhoneSim.start(env,{d1Delay:100,journal:true});
    phone.load({id:"hidden-journal",events:[{t:0,type:"ui",state:"sayso"},{t:0,type:"heartbeat"}]});
    await phone.runUntil(0);
    const read=await phone.mcp("read_screen");
    assert.equal(read.structuredContent.reason,"SAYSO_SCREEN_HIDDEN");
    await phone.checkInvariants();
  }finally{await env.runtime.dispose();}
});


test("R7 isolates a scheduled phone assertion from the in-flight MCP response",async()=>{
  const env=await environment();
  try{
    const phone=await PhoneSim.start(env,{d1Delay:100,journal:true});
    phone.load({id:"bad_phone_expectation",events:[
      {t:10,type:"callback",pixels:"A"},
      {t:20,type:"upload",expect_status:409,expect_code:"OLD_FRAME"},
    ]});
    await assert.rejects(phone.mcp("read_screen",{wait_for_new_ms:0}),error=>{
      assert.ok(error instanceof AggregateError);
      assert.equal(error.errors.length,1);
      assert.match(error.message,/Phone events failed/);
      return true;
    });
    assert.equal(phone.readMetrics[0].images,1,"the Worker completed its real read");
    assert.equal(phone.readMetrics[0].reason,null);
    await phone.checkInvariants();
  }finally{await env.runtime.dispose();}
});

for(const app of ["3465","3466"] as const)test("R7 automatic heartbeat cadence "+app,async()=>{
  const env=await environment();
  try{
    const phone=await PhoneSim.start(env,{app,d1Delay:100});
    phone.load({id:"wake_cadence",events:[
      {t:0,type:"ui",state:"sayso"},{t:0,type:"heartbeat"},
      {t:200,type:"ui",state:"other"},
      ...(app==="3466"?[{t:450,type:"callback",pixels:"A"},{t:450,type:"upload"}]:[]),
    ]});
    await phone.play();
    await phone.runUntil(5100);
    phone.assertPhoneEvents();
    const sent=phone.trace.filter(row=>row.route==="/v1/device/worker/heartbeat").map(row=>row.at);
    assert.deepEqual(sent,app==="3466"?[0,400,1500,4000]:[0,2500,5000]);
  }finally{await env.runtime.dispose();}
});


test("R7 OB01 shipped read and point journals track the public outcomes",async()=>{
  const env=await environment();
  try{
    const phone=await PhoneSim.start(env,{d1Delay:100,journal:true});
    phone.load({id:"journal_observation",events:[
      {t:320,type:"callback",pixels:"A"},
      {t:320,type:"upload"},
    ]});
    const read=await phone.mcp("read_screen",{include_read_timing:true});
    assert.equal(read.content.filter(block=>block.type==="image").length,1);
    const project=read.structuredContent;
    const source=project.metadata as Record<string,unknown>;
    const args={source_frame_id:source.frame_id,source_point_proof:project.source_point_proof,
      x:5,y:12,image_width:16,image_height:32,orientation_epoch:0,wait_ms:0,observe_after:false};
    const accepted=await phone.mcp("click_at",{...args,idempotency_key:randomUUID()});
    assert.ok(accepted.structuredContent.command_id,String(accepted.structuredContent.reason??accepted.structuredContent.error));
    await phone["grant"](false);
    await phone["beat"]();
    const rejected=await phone.mcp("click_at",{...args,idempotency_key:randomUUID()});
    assert.equal(rejected.structuredContent.command_id,undefined);
    const journal=await phone.journal();
    assert.ok(journal.results.every(row=>!String(row.data_json).includes(phone["token"])),"OB02 found an authorization value");
    const rows=journal.results.map(row=>JSON.parse(String(row.data_json)))
      .filter(row=>row.record_kind==="complete_call");
    const observed=rows.find(row=>row.tool==="read_screen");
    assert.ok(observed);
    assert.equal(observed.read.result,"image");
    assert.equal(observed.read.reason,null);
    assert.equal(observed.read.miss,"no_frame");
    assert.equal(observed.read.attempts,3,"two snapshots before the upload becomes visible, then one with a frame");
    assert.equal(observed.read.wait_ms,200,"two 100 ms virtual poll waits");
    assert.equal(observed.read.refresh.via,"upload");
    assert.deepEqual(observed.read.release_drop,[]);
    const admission=rows.filter(row=>row.tool==="click_at");
    assert.equal(admission.length,2);
    assert.equal(admission[0].admit.verdict,"allowed");
    assert.equal(admission[0].admit.reject,null);
    assert.equal(admission[1].admit.verdict,"rejected");
    assert.equal(admission[1].admit.reject,rejected.structuredContent.reason??rejected.structuredContent.error);
    await phone.checkInvariants();
  }finally{await env.runtime.dispose();}
});


test("R7 negotiated refresh wakes immediately then uses the one-second retry rhythm",async()=>{
  const env=await environment();
  try{
    const phone=await PhoneSim.start(env,{d1Delay:100});
    phone.load({id:"pending_read_refresh",events:[]});
    // Inject the already parsed synthetic response to isolate scheduling.
    await phone.runUntil(100);
    phone["rememberRefresh"]({read_refresh:{refresh_request_id:randomUUID(),remaining_ms:2200}});
    await phone.runUntil(1700);
    phone.assertPhoneEvents();
    assert.deepEqual(phone.trace.filter(row=>row.route==="/v1/device/worker/heartbeat").map(row=>row.at),[400,1400]);
  }finally{await env.runtime.dispose();}
});
