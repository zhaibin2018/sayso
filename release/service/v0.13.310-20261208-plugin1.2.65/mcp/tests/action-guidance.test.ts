import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {handleMcp} from "../lib/mcp-protocol.ts";
import {MouseControl,SYSTEM_SEARCH_KIND} from "../lib/mouse-control.ts";
import type {BridgeEngine} from "../lib/bridge-engine.ts";

const expected:string[]=JSON.parse(readFileSync(new URL("./fixtures/t127-model-text.json",import.meta.url),"utf8"));
const id="11111111-1111-4111-8111-111111111111", move="22222222-2222-4222-8222-222222222222";
const boot="33333333-3333-4333-8333-333333333333";
const verified=(command_id:string)=>({state:"board_acked",command_id,board_boot_id:boot,
  verification:"phone_verified_board_ack",board_receipt:{command_id,board_boot_id:boot,state:"executed"},
  after_screen:{state:"unavailable",reason:"OBSERVATION_BUDGET_EXHAUSTED"}});
type Fields=Record<string,unknown>;
const cases:[string,Fields][]=[
  ["click_at",verified(id)],["get_mouse_result",verified(id)],
  ["click_at",{...verified(id),after_screen:{state:"unavailable",reason:"PROTECTED_SCREEN_HIDDEN"}}],
  ["click_at",{state:"executing",command_id:id}],
  ["click_at",{move_result:verified(move),move_command_id:move,click_command_id:id,click_submitted:false,input_not_submitted:true}],
  ["click_at",{state:"outcome_unknown",click_command_id:id,click_submitted:null}],
  ["click_at",{state:"outcome_unknown",reason:"CLICK_AT_RECEIPT_NOT_FOUND"}],
  ["get_mouse_result",{state:"outcome_unknown",command_id:id}],
  ["type_text_in_field",{state:"outcome_unknown",command_id:id,board_receipt:{effect:{typed_count:2,typed_count_exact:true,all_released:false}}}],
  ["open_app_search",{state:"outcome_unknown",command_id:id}],["open_app_search",verified(move)],["open_app_search",verified(id)],
];

test("T127 final MCP text is identical across full, default, compact and legacy clients",async t=>{
  let current:Fields={}, children:Fields[]=[];
  t.mock.method(MouseControl.prototype,"clickAt",async()=>current);
  t.mock.method(MouseControl.prototype,"enqueueAuthorizedFieldObserved",async()=>current);
  t.mock.method(MouseControl.prototype,"getSpotlightObserved",async()=>current);
  t.mock.method(MouseControl.prototype,"get",async()=>verified(move));
  const service={now:Date.now,textRequestDigest:async()=>"digest",db:{},
    batch:async()=>[{meta:{changes:0}},{results:[{digest:"digest",finished_at:1,reason:"TEXT_UNCONFIRMED"}]}],
    stmt:()=>({first:async()=>({id:boot}),all:async()=>({results:children})})} as unknown as BridgeEngine;
  const snapshots:{line:number;projection:string;text:string}[]=[];
  for (const [index,[name,value]] of cases.entries()) {
    current=value;
    children=[{id:move,kind:SYSTEM_SEARCH_KIND},...(index===10 ? [] : [{id,kind:"keyboard.focused_text"}])];
    for(const projection of ["full","default","compact_v1","legacy"]){
      const args:Fields=name==="open_app_search"?{device_id:move,app_name:"Settings",idempotency_key:"fixture"}:
        name==="get_mouse_result"?{command_id:id,include_after_screen:true}:
        name==="type_text_in_field"?{device_id:move,text:"abc",idempotency_key:"fixture"}:
        {device_id:move,source_frame_id:id,x:10,y:12,image_width:20,image_height:40,orientation_epoch:0,idempotency_key:"fixture"};
      if(projection==="full"||projection==="compact_v1")args.result_projection=projection;
      const response=await handleMcp(new Request("https://fixture.invalid/mcp",{
        method:"POST",headers:{"Content-Type":"application/json",...(projection==="legacy"?{}:{"MCP-Protocol-Version":"2026-07-28"})},
        body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}}),
      }),{engine:()=>service,retention:false,caller:()=>({id:"owner",label:"fixture"}),origin:"https://fixture.invalid",performance:{log:()=>{}}});
      const {result}=await response.json() as {result:{isError:boolean;content:{type:string;text:string}[];structuredContent:Fields}};
      assert.equal(result.content[0].text,expected[index],name+" / "+projection+" / "+(index+1));
      assert.equal(result.content.length,1);assert.equal(result.isError,false);assert.equal(result.structuredContent.retry_input,false);
      snapshots.push({line:index+1,projection,text:result.content[0].text});
    }
  }
  if(process.env.T127_SNAPSHOT_FILE)writeFileSync(process.env.T127_SNAPSHOT_FILE,JSON.stringify(snapshots,null,2));
});

test("T127 unknown boot and redacted evidence cannot become new execution proof",async()=>{
  const {actionGuidance}=await import("../lib/action-guidance.ts");
  for (const changed of [{board_boot_id:"other"},{verification:"retained_outcome_only"},{command_id:move}]) {
    const result=actionGuidance("get_mouse_result",{...verified(id),...changed},{include_after_screen:true},false);
    assert.equal(result?.fields.action_outcome,"unknown");assert.equal(result?.fields.next_step,"stop");
  }
  for (const reason of ["WAITING_FOR_NEW_SCREEN","CAPTURE_PAUSED","AFTER_COMMAND_SCOPE_CHANGED","COMMAND_NOT_FOUND"]) {
    const result=actionGuidance("open_app_search",{...verified(id),search_ack_verified:true,type_command_id:id,
      after_screen:{state:"unavailable",reason}},{},false);
    assert.equal(result?.fields.next_step,"stop");
  }
});

test("T127 release exception after an original receipt drops all pixels and never dispatches a second command",async t=>{
  let writes=0;
  t.mock.method(MouseControl.prototype,"clickAt",async()=>{
    writes++;
    return {...verified(id),image:"fixture",after_screen:{state:"available",metadata:{capture_lower_server_utc_ms:0}}};
  });
  const service={now:()=>{throw Error("release clock unavailable");},db:{}} as unknown as BridgeEngine;
  const response=await handleMcp(new Request("https://fixture.invalid/mcp",{method:"POST",
    headers:{"content-type":"application/json","MCP-Protocol-Version":"2026-07-28"},
    body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"click_at",arguments:{
      device_id:move,source_frame_id:id,x:10,y:12,image_width:20,image_height:40,orientation_epoch:0,idempotency_key:"fixture"}}})
  }),{engine:()=>service,retention:false,caller:()=>({id:"owner",label:"fixture"}),origin:"https://fixture.invalid",performance:{log:()=>{}}});
  const {result}=await response.json() as {result:{isError:boolean;content:{type:string;text:string}[];structuredContent:Fields}};
  assert.equal(writes,1);assert.equal(response.status,200);assert.equal(result.isError,false);
  assert.deepEqual(result.content,[{type:"text",text:expected[2]}]);
  assert.equal(result.structuredContent.command_id,id);assert.equal(result.structuredContent.next_step,"stop");
  assert.ok(!Object.hasOwn(result.structuredContent,"image_handoff"));
});
