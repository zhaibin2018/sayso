import type { BridgeEngine, User } from "./bridge-engine.ts";

import { isUnsubmittedInputProof } from "./input-admission-error.ts";

const tappingRecovery = {
  stopped: 'Tapping has been stopped. Open SaySo and tap "Allow tapping".',
  not_allowed: 'Tapping is not enabled. Open SaySo and tap "Allow tapping".',
  paused: 'Tapping is paused. Open SaySo and tap "Allow tapping".',
};
const plugInAccessory = 'Plug in the SaySo accessory, then open SaySo and tap "Allow tapping".';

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
      !isAdmissionDenial(tool, failure) ||
      [failure.command_id, failure.search_command_id, failure.type_command_id, failure.step_command_id,
        failure.move_command_id, failure.click_command_id].some(id => id != null)) return;
  return Object.values(tappingRecovery).find(hint => hint === failure.user_next_step);
}

export async function tappingNextStep(
  engine: BridgeEngine | undefined,
  user: User,
  selected: unknown,
  tool: string,
  failure: Record<string, unknown>,
) {
  if (!engine || !isAdmissionDenial(tool, failure)) return;

  // These codes also cover other failures. Use the existing owner-scoped
  // home status on this rejected request before suggesting a button.
  try {
    const devices = await engine.listDevices(user, typeof selected === "string" ? selected.toLowerCase() : undefined);
    const sharing = devices.filter(({ home_status }) => home_status.screen_sharing === "active");
    if (sharing.length !== 1) return;
    const { accessory, tapping_for_you } = sharing[0].home_status;
    if (accessory === "not_connected") return { user_next_step: plugInAccessory };
    if (accessory === "connected" &&
        (tapping_for_you === "not_allowed" || tapping_for_you === "stopped" || tapping_for_you === "paused"))
      return { user_next_step: tappingRecovery[tapping_for_you] };
  } catch {
    // Keep the original action result if supplementary status is unavailable.
  }
}
