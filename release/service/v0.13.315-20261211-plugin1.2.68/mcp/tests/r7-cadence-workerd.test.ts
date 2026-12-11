import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {environment,localRuntime,PhoneSim,type Event} from "./sim/phone-sim.ts";
import {phase} from "./sim/r7-data.ts";

type Profile = {
  id:string; mode:"wifi"|"5g_gap"|"static_wake"|"low_frequency";settings:number[];
  phases:number;read_at_ms:number;d1_ms:number;upload_ms?:number[];
};
const {r7_cadence:profiles}=JSON.parse(readFileSync("contracts/freshness-scenarios.v1.json","utf8")) as {r7_cadence:Profile[]};
const calibration=JSON.parse(readFileSync("contracts/sim-calibration.v1.json","utf8")).profiles;
const seed=42;
const sampled=(samples:number[],index:number)=>samples[phase(seed,index,samples.length)];
const frame=(t:number,pixels:string,latency_ms:number):Event[]=>[
  {t,type:"callback",pixels},{t,type:"upload",latency_ms}
];

for(const profile of profiles){
  const parameters=profile.settings.flatMap(setting=>Array.from({length:profile.phases},(_,index)=>({setting,index})));
  // Keep the suite's 60 s wall-clock timeout on bounded serial groups. Each
  // case still runs every virtual step and has its own 3000 ms read budget.
  for(let base=0;base<parameters.length;base+=5){
    const batch=parameters.slice(base,base+5);
    test("R7 "+profile.id+" calibrated timeline / cases "+(base+1)+"–"+(base+batch.length),async context=>{
      const runtime=localRuntime(batch.length);
      try{
        for(const [slot,{setting,index}] of batch.entries()){
          await context.test("setting="+setting+" phase="+index+" seed="+seed,async()=>{
            const lab=await environment({runtime,slot});
            const sim=await PhoneSim.start(lab,{d1Delay:profile.d1_ms,seed,journal:true});
            const offset=phase(seed,index,333),events:Event[]=[];
            let readAt=profile.read_at_ms+offset,expectsImage=true;
            switch(profile.mode){
              case "wifi":{
                const interval=1000/setting;
                for(let n=0;n<6*setting;n++){
                  events.push(...frame(Math.round(n*interval)+offset,"flow:"+n,sampled(profile.upload_ms!,index+n)));
                }
                break;
              }
              case "5g_gap":
                events.push(...frame(0,"A",sampled(calibration.upload_5g_ms,index)),
                  ...frame(setting+offset,"B",sampled(calibration.upload_5g_ms,index+1)));
                // The network stalls, but ReplayKit continues to receive
                // new callbacks. Dropped uploads cannot certify a still frame.
                for(let t=900;t<setting+offset;t+=700)events.push({t,type:"drop"});
                readAt=profile.read_at_ms;
                expectsImage=setting<5000;
                break;
              case "static_wake":
                events.push(...frame(offset,"A",200),{t:offset+1050,type:"heartbeat",replay:true,
                  rtt_ms:sampled(calibration.heartbeat_rtt_ms.slice(0,2),index)});
                readAt=offset+setting;
                break;
              case "low_frequency":
                events.push(...frame(0,"A",200),...frame(setting+offset,"B",300));
                break;
            }
            sim.load({id:profile.id,events});
            await sim.runUntil(readAt);
            const started=sim.time,read=await sim.mcp("read_screen");
            const summary=read.structuredContent,images=read.content.filter(item=>item.type==="image");
            assert.equal(images.length,expectsImage?1:0,JSON.stringify(sim.readMetrics));
            assert.equal(summary.reason??null,expectsImage?null:"NO_FRESH_FRAME");
            const meta=summary.metadata as Record<string,unknown>|undefined;
            assert.equal(meta?.usable_for_input??Boolean(summary.source_point_proof),expectsImage);
            assert.ok(sim.time-started<=3000,JSON.stringify(sim.readMetrics));
            await sim.checkInvariants();
          });
        }
      }finally{await runtime.dispose();}
    });
  }
}
