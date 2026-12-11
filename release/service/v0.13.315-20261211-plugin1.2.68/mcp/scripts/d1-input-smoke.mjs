// Run after deployment on a dedicated phone with a disposable scrolling text field.
// The deployment operator supplies an existing owner-authenticated MCP transport.
import {randomUUID} from "node:crypto";
import {createInterface} from "node:readline/promises";

const steps = ["move_mouse_to", "scroll_mouse", "type_text_in_field", "click_at",
  "drag_at", "long_press_at", "open_app_search", "read-only then open_app_search"];

export async function runSmoke({device, call, ready, record}) {
  for (const step of steps) {
    const readonly = step === steps.at(-1);
    await ready(readonly ? "Turn tapping OFF and keep the test phone sharing." :
      "Prepare the disposable test field for " + step + ". Focus it for typing. Keep the center and lower-middle clear.");
    const read = await call("read_screen", {device_id:device, result_projection:"full", wait_for_new_ms:0});
    const fields = read.structuredContent;
    if (read.isError || fields?.runtime_version !== "0.13.315" ||
        read.content.filter(block=>block.type==="image").length !== 1)
      throw Error("315 screen read failed");
    const handoff = fields.image_handoff;
    if (readonly) {
      if (fields.metadata?.usable_for_input !== false || fields.source_point_proof)
        throw Error("Expected a read-only image");
      await ready("Allow tapping on the phone. Return to the test screen without calling read_screen.");
    } else if (!handoff || handoff.device_id !== device || !handoff.source_frame_id || fields.metadata?.usable_for_input === false) {
      throw Error("Missing test phone input handoff");
    }
    const name = readonly ? "open_app_search" : step;
    const args = {device_id:device, idempotency_key:randomUUID(), result_projection:"full"};
    if (name === "open_app_search") {
      args.app_name = "Maps";
    } else if (name === "type_text_in_field") {
      Object.assign(args, {text:"SaySo smoke", clear_before_input:false, wait_ms:3000});
    } else {
      const {image_width, image_height, orientation_epoch, source_frame_id} = handoff;
      const x = Math.floor(image_width / 2), y = Math.floor(image_height / 2);
      Object.assign(args, {image_width, image_height, orientation_epoch, wait_ms:3000});
      if (name === "drag_at") {
        Object.assign(args, {source_frame_id, from_x:x, from_y:y, to_x:x, to_y:Math.floor(image_height * 0.6)});
      } else {
        Object.assign(args, {x,y});
        if (name === "scroll_mouse") args.steps = 1;
        if (name === "click_at" || name === "long_press_at") args.source_frame_id = source_frame_id;
      }
    }
    const reply = await call(name, args);
    const value = reply.structuredContent;
    if (JSON.stringify(value).includes("D1_EXPRESSION_DEPTH")) throw Error("D1_EXPRESSION_DEPTH");
    if (reply.isError || !value || value.error || value.step_error || value.state !== "board_acked" ||
        (name === "open_app_search" && (value.code !== "NEEDS_TARGET_REVIEW" ||
         !value.search_command_id || value.type_command_id !== value.command_id || !value.type_command_id)))
      throw Error("Action receipt unconfirmed");
    record(step);
  }
}

async function main() {
  if (process.argv.includes("--help")) {
    console.log("Set SAYSO_SMOKE_MCP_URL (HTTPS /mcp), SAYSO_SMOKE_DEVICE_ID and an existing owner OAuth bearer in SAYSO_SMOKE_OWNER_BEARER. Run on the dedicated test phone after cutover. For a native owner connector, import runSmoke and supply its call(name, args) adapter.");
    return;
  }
  const endpoint = new URL(process.env.SAYSO_SMOKE_MCP_URL);
  const device = process.env.SAYSO_SMOKE_DEVICE_ID, token = process.env.SAYSO_SMOKE_OWNER_BEARER;
  if (endpoint.protocol !== "https:" || endpoint.pathname !== "/mcp" || endpoint.search || endpoint.hash ||
      endpoint.username || endpoint.password || !device || !token) throw Error("Missing private test configuration");
  const terminal = createInterface({input:process.stdin, output:process.stdout});
  try {
    await runSmoke({device, ready:async prompt=>{
      if ((await terminal.question(prompt+" Type ready to proceed: ")).trim() !== "ready") throw Error("Stopped");
    }, record:step=>console.log("PASS",step), call:async(name,args)=>{
      const id=randomUUID();
      const response=await fetch(endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(30000),
        headers:{Authorization:"Bearer "+token,"Content-Type":"application/json","MCP-Protocol-Version":"2026-07-28"},
        body:JSON.stringify({jsonrpc:"2.0",id,method:"tools/call",params:{name,arguments:args}})});
      if (!response.ok) throw Error("MCP request failed");
      const body=await response.json();
      if (body.id!==id || !body.result || body.error) throw Error("MCP response failed");
      return body.result;
    }});
  } finally { terminal.close(); }
}
if (import.meta.main) main().catch(error=>{
  console.error(error.message==="D1_EXPRESSION_DEPTH"?"FAIL D1_EXPRESSION_DEPTH":"FAIL smoke stopped; inspect the original operation privately before any retry");
  process.exitCode=1;
});
