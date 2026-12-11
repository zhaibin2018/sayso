import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import type {D1Fault, Event, Scenario} from "./phone-sim.ts";

export type Inventory = {id:string;name:string;priority:"required"|"recommended";tier:"quick"|"full";
  side:string;guards:string[];assertion:string};
export type R7Case = Scenario & {variant:string;d1_delay_ms:number[];handler?:"heartbeat_boundary"|"replug"|"blink_changed_at_input"|"static_kind"|"retention_mid_session";
  tool?:string; quiet_ms?:number; callbacks?:boolean;
  age?:number;backlog?:boolean;faults?:D1Fault[];app?:"3465"|"3466"};
type Contract={scenarios:Scenario[];r7_inventory:Inventory[];r7_cases:R7Case[]};
const eventFields:Record<string,string[]>={
  callback:["pixels","after_refresh"], upload:["after_refresh","latency_ms","fail","expect_status","expect_code","expect_refresh","expect_refresh_tag","advertise_refresh_upload"],
  heartbeat:["rtt_ms","lost","wake","replay","expect_status","expect_code"], drop:[], local_input:[],
  ui:["state"], control:["action"], geometry:["orientation","width","height","epoch"], lifecycle:["action"],
  read:["args","expect"],input:["kind","source","args","expect","unsafe","serverReject","receiptError","legacyReceiptError"],
};
const pick=(value:object,allowed:string[],path:string)=>{
  for(const key of Object.keys(value))assert.ok(allowed.includes(key),path+" unknown field "+key);
};

export function validateEvent(event:Event,path:string){
  assert.ok(Object.hasOwn(eventFields,event.type),path+" unknown event "+event.type);
  pick(event,["t","type",...eventFields[event.type]],path);
  assert.ok(Number.isSafeInteger(event.t)&&event.t>=0,path+" invalid time");
  if(event.type==="control")assert.ok(["allow","stop","unplug","rotate"].includes(event.action??""),path+" invalid control action");
  if(event.type==="lifecycle")assert.ok(["lock","end_share","pause","resume","extension_restart"].includes(event.action??""),path+" invalid lifecycle");
  if(event.type==="ui")assert.ok(["other","sayso","protected"].includes(event.state??""),path+" invalid visibility");
  if(event.type==="callback")assert.match(event.pixels??"",/^(?:[ABC]|flow:\d+)$/);
  if(event.expect_status!==undefined){
    assert.ok([200,204,409,500].includes(event.expect_status),path+" invalid HTTP expectation");
    if(event.expect_status>=400){
      const codes=Array.isArray(event.expect_code)?event.expect_code:[event.expect_code??""];
      assert.ok(codes.length>0);
      for(const code of codes)assert.match(code,/^[A-Z_][A-Z0-9_]+$/);
    }
  }
  if(event.type==="read"){
    assert.ok(event.expect,path+" missing read expectation");
    pick(event.expect,["result","reason","no_image_reason","usable_for_input","min_ms","max_ms"],path+".expect");
    const results=Array.isArray(event.expect.result)?event.expect.result:[event.expect.result];
    assert.ok(results.length&&results.every(result=>["image","static_image","no_image","unchanged"].includes(result)),path+" invalid read result");
    assert.ok(Number(event.expect.max_ms)>0&&Number(event.expect.max_ms)<=3000,path+" invalid read budget");
  }
  if(event.type==="input"){
    assert.ok(event.expect,path+" missing input expectation");
    pick(event.expect,["verdict","first_write","mode","error"],path+".expect");
    if(event.unsafe)assert.equal(event.expect.first_write,false,path+" unsafe write");
  }
}
export function loadR7(){
  const contract=JSON.parse(readFileSync("contracts/freshness-scenarios.v1.json","utf8")) as Contract;
  const ids=new Set<string>(), variants=new Set<string>();
  for(const row of contract.r7_inventory){
    assert.ok(!ids.has(row.id)&&row.guards.length>0,row.id+" missing traceability or duplicate");
    ids.add(row.id);
  }
  for(const row of [...contract.scenarios,...contract.r7_cases]){
    pick(row,["id","events","variant","d1_delay_ms","handler","age","backlog","faults","app","tool","quiet_ms","callbacks",
      "release_delay_ms","expected_pixels","auto_heartbeat","no_journal","fps","phase_count","d1_latency_ms","stages","interruptions"],row.id);
    for(const event of row.events)validateEvent(event,row.id+" at "+event.t);
    if("variant" in row){
      const key=row.id+"/"+row.variant;
      assert.ok(ids.has(row.id)&&!variants.has(key),key+" unknown or duplicate");
      const expanded=row as R7Case;
      assert.ok(expanded.d1_delay_ms.length>0&&expanded.d1_delay_ms.every(ms=>Number.isSafeInteger(ms)&&ms>0),key+" invalid latency");
      if(expanded.handler!==undefined)assert.ok(["heartbeat_boundary","replug","blink_changed_at_input","static_kind","retention_mid_session"].includes(expanded.handler),key+" unknown handler");
      variants.add(key);
      assert.deepEqual(row.events.map(e=>e.t),row.events.map(e=>e.t).sort((a,b)=>a-b),key+" events out of order");
    }
  }
  return contract;
}

export function phase(seed:number,index:number,period:number){
  let value=(seed+Math.imul(index+1,0x9e3779b9))>>>0;
  value ^= value>>>16;
  value=Math.imul(value,0x21f0aaad);
  value ^= value>>>15;
  return (value>>>0)%period;
}
