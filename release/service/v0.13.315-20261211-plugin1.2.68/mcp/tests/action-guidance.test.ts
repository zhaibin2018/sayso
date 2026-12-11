import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {handleMcp} from "../lib/mcp-protocol.ts";
import {MouseControl,SYSTEM_SEARCH_KIND} from "../lib/mouse-control.ts";
import {UnsubmittedInputError} from "../lib/input-admission-error.ts";
import {unsubmittedTappingDenialText} from "../lib/tapping-next-step.ts";
import {BridgeError,type BridgeEngine} from "../lib/bridge-engine.ts";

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
  const service={now:Date.now,monotonicNow:()=>performance.now(),textRequestDigest:async()=>"digest",db:{},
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

test("tapping guidance preserves the warning when input could have been submitted",async t=>{
  const hint = 'Tapping has been stopped. Open SaySo and tap "Allow tapping".';
  const warning = "The action outcome could not be verified. Do not repeat the action. Stop and tell the user that it may already have occurred.";
  const service = {now:Date.now,db:{},textRequestDigest:async()=>"digest",
    stmt:()=>({first:async()=>({id:boot})}),batch:async()=>{throw Error("Unknown write outcome");},
    listDevices:async()=>[{home_status:{screen_sharing:"active",accessory:"connected",tapping_for_you:"stopped"}}],
  } as unknown as BridgeEngine;
  t.mock.method(MouseControl.prototype,"enqueueAuthorizedFieldObserved",async()=>{
    throw new BridgeError("FIELD_CONTROL_CHANGED_OR_BUSY");
  });
  for (const [name, args, expected] of [
    ["open_app_search", {app_name:"Settings"}, warning],
    ["type_text_in_field", {text:"hello"}, `${warning}\n${hint}`],
  ] as const) await t.test(name,async()=>{
    const response = await handleMcp(new Request("https://fixture.invalid/mcp",{
      method:"POST",headers:{"content-type":"application/json","MCP-Protocol-Version":"2026-07-28"},
      body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,
        arguments:{device_id:move,idempotency_key:"fixture",...args}}}),
    }),{engine:()=>service,retention:false,caller:()=>({id:"owner",label:"fixture"}),
      origin:"https://fixture.invalid",performance:{log:()=>{}}});
    const {result} = await response.json() as {result:{content:{type:string;text:string}[];structuredContent:Fields}};
    assert.deepEqual(result.content,[{type:"text",text:expected}]);
    assert.equal(result.structuredContent.input_not_submitted,undefined);
  });

  const {actionGuidance} = await import("../lib/action-guidance.ts");
  const denial = {state:"failed",code:"SEARCH_NOT_OPEN",step_error:"APP_SEARCH_CONTROL_CHANGED",
    input_not_submitted:true,input_not_submitted_proof:"no_row_for_key",command_id:null,search_command_id:null,type_command_id:null,user_next_step:hint};
  for (const field of ["command_id","search_command_id","type_command_id"]) {
    assert.equal(actionGuidance("open_app_search",{...denial,[field]:id},{},false)?.text,warning);
  }
});

test("an unproven admission error cannot suppress the uncertain outcome warning", async t => {
  const hint = 'Tapping has been stopped. Open SaySo and tap "Allow tapping".';
  const error = new UnsubmittedInputError("FIELD_CONTROL_CHANGED_OR_BUSY", "no_row_for_key");
  const service = {now:Date.now, listDevices:async () => [{home_status:{
    screen_sharing:"active", accessory:"connected", tapping_for_you:"stopped",
  }}]} as unknown as BridgeEngine;
  t.mock.method(MouseControl.prototype, "enqueueAuthorizedFieldObserved", async () => { throw error; });
  for (const proof of [undefined, "unreviewed"]) {
    Object.assign(error, {proof});
    assert.equal(unsubmittedTappingDenialText("type_text_in_field", {error:error.code, input_not_submitted:true,
      input_not_submitted_proof:proof, user_next_step:hint}), undefined);
    const response = await handleMcp(new Request("https://fixture.invalid/mcp", {method:"POST", headers:{"content-type":"application/json"},
      body:JSON.stringify({jsonrpc:"2.0", id:1, method:"tools/call", params:{name:"type_text_in_field",
        arguments:{text:"hello", device_id:move, idempotency_key:"fixture"}}}),
    }), {engine:() => service, retention:false, caller:() => ({id:"owner", label:"fixture"}),
      origin:"https://fixture.invalid", performance:{log:() => {}}});
    const {result} = await response.json() as {result:{content:{text:string}[], structuredContent:Fields}};
    assert.equal(result.structuredContent.error, error.code);
    assert.equal(result.structuredContent.input_not_submitted, undefined);
    assert.equal(result.structuredContent.input_not_submitted_proof, undefined);
    assert.match(result.content[0].text, /may already have occurred/);
  }
});

test("unsubmitted input errors have only the five reviewed throw sites", async () => {
  const ts = (await import("typescript")).default;
  const found: string[] = [];
  const excluded = ["node_modules", "tests", "dist", "outputs", "work", "**/.*"];
  for (const file of ts.sys.readDirectory(".", [".ts",".tsx",".mts",".js",".mjs",".cjs"], excluded)) {
    const source = readFileSync(file, "utf8");
    if (!/UnsubmittedInputError|InputAdmissionError/.test(source)) continue;
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    const visit = (node: import("typescript").Node) => {
      if (ts.isIdentifier(node) && ["UnsubmittedInputError","InputAdmissionError"].includes(node.text)) {
        const parent = node.parent;
        if (ts.isNewExpression(parent) && parent.expression === node && ts.isThrowStatement(parent.parent)) {
          let owner: import("typescript").Node | undefined = parent;
          while (owner && !ts.isMethodDeclaration(owner) && !ts.isFunctionDeclaration(owner)) owner = owner.parent;
          const args = parent.arguments ?? [];
          found.push([file, owner?.name?.getText(), node.text, args[0]?.getText(), args[1]?.getText()].join("|"));
        } else {
          // Forbid indirect construction via aliases, factories, or saved error instances.
          const declaration = (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) && !parent.propertyName ||
            ts.isClassDeclaration(parent) && parent.name === node ||
            ts.isExpressionWithTypeArguments(parent) &&
              ts.isClassDeclaration(parent.parent.parent) && parent.parent.parent.name?.text === "InputAdmissionError" ||
            ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword && parent.right === node;
          assert.ok(declaration, `Manual review required for unsubmitted input proof at ${file}:${1 + tree.getLineAndCharacterOfPosition(node.getStart()).line}`);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  const expected = [
    'enqueueAuthorizedFieldObserved|UnsubmittedInputError|search?"APP_SEARCH_ORIGINAL_CONTROL_CHANGED":"FIELD_CONTROL_CHANGED_OR_BUSY"|"no_row_for_key"',
    'enqueueDragObserved|InputAdmissionError|"DRAG_FRAME_OR_CONTROL_CHANGED"|"no_row_for_key"',
    'clickAtCore|InputAdmissionError|code|"no_row_for_key"',
    'enqueue|UnsubmittedInputError|"ALLOW_MOUSE_ON_PHONE"|"admission_before_insert"',
  ].map(site => "lib/mouse-control.ts|" + site);
  expected.push('lib/point-input.ts|resolvePointSource|InputAdmissionError|"VISUAL_READ_POINT_PROOF_INVALID"|"admission_before_insert"');
  assert.deepEqual(found.sort(), expected.sort(), "Manual review required for changes to unsubmitted input throw sites");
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
