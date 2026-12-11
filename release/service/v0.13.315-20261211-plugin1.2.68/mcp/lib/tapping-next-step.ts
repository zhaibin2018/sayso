import type { BridgeEngine, User } from "./bridge-engine.ts";

import {clickAtKey,mouseReplayKey,sharingReplayKeySQL} from "./mouse-replay-key.ts";
import { isUnsubmittedInputProof } from "./input-admission-error.ts";

const tappingRecovery = {
  stopped: 'Tapping has been stopped. Open SaySo and tap "Allow tapping".',
  not_allowed: 'Tapping is not enabled. Open SaySo and tap "Allow tapping".',
  paused: 'Tapping is paused. Open SaySo and tap "Allow tapping".',
};
const plugInAccessory = 'Plug in the SaySo accessory, then open SaySo and tap "Allow tapping".';

export const noAccessoryStep = "我能看你的屏幕，但要替你点，需要 SaySo 配件。我可以一步步告诉你点哪里。\nI can see your screen, but tapping for you needs the SaySo accessory. I can walk you through where to tap.";

const admissionErrors: Record<string, readonly string[]> = {
  click_at: ["REVIEWED_POINT_NOT_READY", "REVIEWED_POINT_FRAME_OR_CONTROL_CHANGED"],
  long_press_at: ["DRAG_FRAME_OR_CONTROL_CHANGED"],
  drag_at: ["DRAG_FRAME_OR_CONTROL_CHANGED"],
  type_text_in_field: ["FIELD_CONTROL_CHANGED_OR_BUSY"],
  click_mouse: ["ALLOW_MOUSE_ON_PHONE"],
  move_mouse: ["ALLOW_MOUSE_ON_PHONE"],
  move_mouse_to: ["ALLOW_MOUSE_ON_PHONE"],
  scroll_mouse: ["ALLOW_MOUSE_ON_PHONE"],
  open_system_search: ["ALLOW_MOUSE_ON_PHONE"],
};

function isAdmissionDenial(tool: string, failure: Record<string, unknown>) {
  if (tool === "open_app_search") {
    return failure.code === "SEARCH_NOT_OPEN" && failure.step_error === "APP_SEARCH_CONTROL_CHANGED" &&
      failure.state === "failed" && failure.input_not_submitted === true &&
      failure.search_command_id === null && failure.type_command_id === null;
  }
  return typeof failure.error === "string" && Object.hasOwn(admissionErrors, tool) &&
    admissionErrors[tool].includes(failure.error);
}

export function unsubmittedTappingDenialText(tool: string, failure: Record<string, unknown>) {
  if (failure.input_not_submitted !== true || !isUnsubmittedInputProof(failure.input_not_submitted_proof) ||
      !(isAdmissionDenial(tool,failure) || tool==="long_press_at" && failure.error==="START_MOUSE_SHARING" &&
        failure.reason==="accessory_disconnected") ||
      [failure.command_id, failure.search_command_id, failure.type_command_id, failure.step_command_id,
        failure.move_command_id, failure.click_command_id].some(id => id != null)) return;
  return [...Object.values(tappingRecovery),plugInAccessory].find(hint => hint === failure.user_next_step);
}

export async function tappingNextStep(
  engine: BridgeEngine | undefined,
  user: User,
  selected: unknown,
  tool: string,
  failure: Record<string, unknown>,
  key?:unknown,
) {
  const missingSource = (failure.error === "source_frame_not_published" || failure.error === "SIGNING_CONFIGURATION_INVALID") && Object.hasOwn(admissionErrors,tool);
  const needsHardware = failure.error === "START_MOUSE_SHARING" && Object.hasOwn(admissionErrors, tool);
  if (!engine || !(missingSource || needsHardware || isAdmissionDenial(tool, failure))) return;

  // These codes also cover other failures. Use the existing owner-scoped
  // home status on this rejected request before suggesting a button.
  try {
    const devices = await engine.listDevices(user, typeof selected === "string" ? selected.toLowerCase() : undefined);
    const sharing = devices.filter(({ home_status }) => home_status.screen_sharing === "active");
    if (sharing.length !== 1) return;
    const { accessory, tapping_for_you } = sharing[0].home_status;
    if (needsHardware && accessory === "not_needed") return {user_next_step: noAccessoryStep};
    if (needsHardware && tool !== "long_press_at") return;
    const denied=accessory==="not_connected" || accessory==="connected" && Object.hasOwn(tappingRecovery,tapping_for_you);
    if(!denied)return;
    let originalCode:Record<string,unknown>={};
    if(missingSource){
      const compound=tool==="click_at"||tool==="type_text_in_field"||tool==="drag_at"||tool==="long_press_at";
      if(compound){
        if(typeof key!=="string")return;
        const prefix=tool==="click_at"?clickAtKey(key):mouseReplayKey(tool==="type_text_in_field"?"keyboard.type_text":"pointer.drag_absolute",key);
        const keys=tool==="click_at"?[prefix+":move",prefix+":click"]:[prefix];
        const prior=await engine.stmt(`SELECT 1 FROM sb_mouse_commands c JOIN sb_devices d ON d.id=c.device_id AND d.owner_id=c.owner_id
          WHERE c.owner_id=? AND c.device_id=? AND c.idempotency_key IN (${keys.map(()=>sharingReplayKeySQL("d.current_session")).join(",")}) LIMIT 1`,
          user.id,sharing[0].device_id,...keys).first();
        if(prior)return;
      }
      originalCode={error:admissionErrors[tool][0],input_not_submitted:true,
        input_not_submitted_proof:compound?"no_row_for_key":"admission_before_insert"};
    }
    if (accessory === "not_connected") return {
      ...originalCode,...(tool==="long_press_at"?{error:"START_MOUSE_SHARING",reason:"accessory_disconnected"}:{}),
      user_next_step:plugInAccessory,
    };
    if (accessory === "connected" &&
        (tapping_for_you === "not_allowed" || tapping_for_you === "stopped" || tapping_for_you === "paused"))
      return { ...originalCode,user_next_step: tappingRecovery[tapping_for_you] };
  } catch {
    // Keep the original action result if supplementary status is unavailable.
  }
}
