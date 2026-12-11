import type {Scenario} from "./phone-sim.ts";

// Keep the producer events on their own clock. The shared contract includes
// sub-100 ms race windows. Place those windows around the D1 snapshot/commit
// for each delay so that the same race is actually exercised at every tier.
export function latencyScenario(original:Scenario, delay:number):Scenario {
  const scenario=structuredClone(original);
  const at=(from:number,to:number)=>{
    for(const e of scenario.events)if(e.t===from)e.t=to;
  };
  switch(scenario.id){
    case "flowing_5g_jitter":
      // Read while the indicated frame still has a full release RTT available.
      at(2500,2000);at(5450,4800);at(9000,8400);
      for(const e of scenario.events)if(e.t>=12800)e.t+=2*delay;
      break;
    case "low_frequency":
      at(3950,4350);at(5700,5560);
      scenario.events.push({t:5400,type:"callback",pixels:"C"},{t:5400,type:"upload"});
      break;
    case "leave_sayso":
      // Keep new shared frames flowing during the four sequential calls.
      for(const t of [1400,2100,2800,3500])
        scenario.events.push({t,type:"callback",pixels:"B"},{t,type:"upload"});
      break;
    case "find_then_expire":
      // Register the reader, then claim on a heartbeat. A arrives aged;
      // At 100/300 ms B arrives during release of A; at 500 ms the retry already sees B.
      scenario.events=[
        {t:600,type:"read",expect:{result:"image",max_ms:3000}},
        {t:0,type:"callback",pixels:"A"},{t:0,type:"upload",latency_ms:1250},
        {t:600+2*delay+5,type:"heartbeat"},
        {t:1950,type:"callback",pixels:"B"},{t:1950,type:"upload"},
      ];
      scenario.release_delay_ms=delay===100?650:delay===300?300:0;
      break;
    case "static_120s":
      // The same-pixel callbacks follow the point result, including when the
      // input and its source read start in the same slot.
      for(const e of scenario.events)
        if((e.type==="callback"||e.type==="upload")&&e.t>0)e.t+=4*delay;
      break;
    case "same_image_callbacks":
      // Finish the static read before the first same-pixel successor.
      for(const e of scenario.events)if(e.t>=2300)e.t+=2*delay;
      break;
    case "cursor_blink":
      at(3600,3010);at(3700,3020);
      break;
    case "change_before_click":{
      // Two separate pre-upload refusals, then a Worker rejection after B.
      // A heartbeat keeps the grant current while the device reports refusals.
      // Keep the old proof in force until the two local refusals. This
      // transport variant omits the regular beat that would supersede it.
      scenario.auto_heartbeat=false;
      const t=2600+2*delay;
      at(2700,t+20);at(2701,t+30);at(2800,t+delay+80);
      at(2750,t+2*delay+120);
      scenario.events.find(e=>e.type==="upload"&&e.t>0)!.latency_ms=150;
      at(3200,t+2*delay+300);
      break;
    }
    case "stop_everything":
      for(const e of scenario.events)if(e.t>=50)e.t+=2*delay;
      break;
    case "epoch_flip_read":
      // Each transition lands strictly after the corresponding snapshot.
      at(100,50+delay+30);at(150,3550);at(200,6000);at(250,7050);at(300,7050+delay+30);
      for(const t of [3500,7000])
        scenario.events.push({t,type:"callback",pixels:"A"},{t,type:"upload"});
      if(delay===500){
        // The rollback, read-only recheck and reserialization span the live
        // frame's 2 s window. The MCP must withhold both old proofs and pixels.
        for(const e of scenario.events.filter(e=>e.type==="read"&&e.t!==3550))
          e.expect={result:"no_image",reason:"LIVE_FRAME_FRESHNESS_UNPROVEN_AT_RELEASE",max_ms:3500};
      }
      break;
  }
  return scenario;
}


export function legacyVisibilityTimeline(scenario:Scenario){
  // The old phone may transmit before its next regular heartbeat. A stale
  // generation must be rejected, and a post-heartbeat capture must work.
  for(const event of scenario.events){
    if(event.type==="upload"&&event.t<2521){
      event.expect_status=409;
      event.expect_code="STALE_CAPTURE_GENERATION";
    }
    if(event.type==="read"){
      event.expect={...event.expect,result:["image","static_image","no_image"],no_image_reason:"SAYSO_SCREEN_HIDDEN"};
    }
  }
  scenario.events.push({t:3900,type:"read",expect:{result:"image",max_ms:3000}});
  return scenario;
}
