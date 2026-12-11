import {quotaResultError} from "./quota-errors.ts";
import {noAccessoryStep, unsubmittedTappingDenialText} from "./tapping-next-step.ts";
type Fields = Record<string, unknown>;
type ActionGuidance = {
  text: string;
  fields: {action_outcome?: string; retry_input?: boolean; next_step?: string; observation_code?: string};
};
const object = (value: unknown): Fields => value && typeof value === "object" ? value as Fields : {};

const scripts = {
  "acked": "The accessory executed this action. Its effect on the screen is unconfirmed. Do not repeat the action. Call read_screen to check the current screen before the next step.",
  "readback": "The accessory executed this action. A current after-image is still unavailable. Do not repeat the action. Call read_screen to check the current screen before the next step.",
  "blocked": "The accessory acknowledged the original action. Stop here. Do not repeat it or use an earlier screenshot. The current screen or permission to continue could not be verified.",
  "unknown": "The action may already have been sent. Do not repeat it. Check the original command with get_mouse_result using command_id {command_id}.",
  "moveOnly": "The pointer moved. The click was not submitted. Do not repeat the move or click. Check the original move_command_id {move_command_id} and click_command_id {click_command_id} separately with get_mouse_result.",
  "paired": "The click outcome is unknown. Do not click again. Check the original click_command_id {click_command_id} with get_mouse_result.",
  "key": "The click outcome is unknown. Do not click again. Call get_mouse_result with the original click_at_idempotency_key and device_id.",
  "stop": "The action outcome could not be verified. Do not repeat the action. Stop and tell the user that it may already have occurred.",
  "partial": "Input may be incomplete. Do not repeat it or send Return. Check the original command with get_mouse_result using command_id {command_id}.",
  "searchUnknown": "The accessory executed the System Search shortcut. Text entry is unconfirmed. Do not reopen search, retype the name, or select a result. Check the original text command with get_mouse_result using command_id {type_command_id}.",
  "searchOnly": "The accessory executed the System Search shortcut. Text entry did not start. Do not repeat the shortcut. Stop and report the incomplete search.",
  "searchTyped": "The accessory executed the System Search shortcut and typed the name. The results screen is unconfirmed. Do not repeat either step or select a result. Call get_mouse_result once with command_id {type_command_id} and include_after_screen=true."
} as const;

export function verifiedAction(value: Fields) {
  const board = object(value.board_receipt);
  return value.state === "board_acked" && value.verification === "phone_verified_board_ack" &&
    typeof value.command_id === "string" && board.command_id === value.command_id &&
    typeof value.board_boot_id === "string" && board.board_boot_id === value.board_boot_id &&
    board.state === "executed" && value.retention_details_redacted !== true;
}

export function actionGuidance(tool: string, v: Fields, args: Fields, isError: boolean): ActionGuidance | undefined {
  if(isError&&(v.error==="source_frame_not_published"||v.error==="ABSOLUTE_GEOMETRY_CHANGED"||v.error==="SCREEN_CHANGED_SINCE_IMAGE"&&["move_mouse_to","move_mouse","click_mouse","scroll_mouse"].includes(tool)))return {text:"Call read_screen for a new image before using this input tool.",fields:{next_step:"read_screen",retry_input:false}};
  const denial = unsubmittedTappingDenialText(tool, v);
  if (denial) return {text:denial,fields:tool==="long_press_at" && v.reason==="accessory_disconnected"
    ? {action_outcome:"not_submitted",retry_input:false,next_step:"stop"} : {}};
  if (tool === "long_press_at" && isError) {
    const text = v.error === "START_MOUSE_SHARING" && v.reason === "accessory_disconnected"
      ? v.user_next_step === noAccessoryStep ? noAccessoryStep : "配件没连好。请把配件插好，等 SaySo 的配件显示“已连接”后再试。\nYour accessory isn't connected. Plug it in, wait until SaySo shows the accessory as Connected, then try again."
      : v.error === "DRAG_NOT_READY"
        ? "请更新 SaySo 配件或 App，然后再试。\nUpdate your SaySo accessory or app, then try again."
        : undefined;
    if (text) return {text, fields: {action_outcome:"not_submitted", retry_input:false, next_step:"stop"}};
  }
  const after = object(v.after_screen), board = object(v.board_receipt), effect = object(board.effect);
  const queried = tool === "get_mouse_result", id = v.command_id;
  const result = (line: keyof typeof scripts, action_outcome: string, next_step: string, observation_code?: string) => ({
    text: scripts[line].replace(/\{(command_id|move_command_id|click_command_id|type_command_id)\}/g, (_, key: string) => String(v[key])),
    fields: {action_outcome, retry_input:false, next_step, ...(observation_code ? {observation_code} : {})},
  });
  if (quotaResultError(v) || (isError && v.input_not_submitted === true &&
      !(tool === "type_text_in_field" && v.error === "FIELD_CONTROL_CHANGED_OR_BUSY"))) return;
  if (after.state === "not_requested" || after.state === "repeated") return;
  if (queried && args.include_after_screen !== true && v.reason !== "CLICK_AT_RECEIPT_NOT_FOUND") return;
  const ack = verifiedAction(v);
  const safetyStop = v.code === "STOPPED" || v.cancellation_receipt != null || v.state === "cancelled" ||
    v.verification === "retained_outcome_only" || after.release_failure === "authority_changed" ||
    [after.reason,v.error,v.step_error].some(code => typeof code === "string" &&
      /HIDDEN|PROTECTED|PERMISSION|REVOK|SCOPE|BOOT|STOPPED|CONTROL_CHANGED|WAITING_FOR_NEW_SCREEN|CAPTURE_PAUSED|FRAME_OR_SESSION_CHANGED|COMMAND_NOT_FOUND|COMMAND_NOT_CONFIRMED|RELEASE_UNCONFIRMED/.test(code));
  if (safetyStop) return ack ? result("blocked","board_acked","stop","ACTION_ACKED_AFTER_IMAGE_UNAVAILABLE") : result("stop","unknown","stop");
  if (v.click_submitted === false && verifiedAction(object(v.move_result)) && v.click_command_id && v.move_command_id)
    return result("moveOnly","move_only","observe_original_once");
  if (tool === "open_app_search") {
    const searchAck = v.search_ack_verified === true || (ack && id === v.search_command_id);
    if (searchAck && ack && id === v.type_command_id)
      return result("searchTyped","board_acked","observe_original_once","ACTION_ACKED_AFTER_IMAGE_UNAVAILABLE");
    if (searchAck && v.type_command_id) return result("searchUnknown","partial","observe_original_once");
    if (searchAck && v.type_command_id == null && v.code !== "OPERATION_ALREADY_STARTED") return result("searchOnly","partial","stop");
  }
  if (v.input_not_submitted === true) return;
  if (ack && !after.state && tool !== "open_app_search") return;
  if (ack && after.state && tool !== "open_app_search") {
    const observable = ["OBSERVATION_BUDGET_EXHAUSTED","COMMAND_CLOCK_UNAVAILABLE","AFTER_IMAGE_PROOF_MISSING",
      "OBSERVATION_UNAVAILABLE","LIVE_FRAME_FRESHNESS_UNPROVEN_AT_RELEASE","NO_FRESH_FRAME",
      "WAITING_POST_COMMAND_FRAME","WAITING_FOR_NEXT_FRAME","FRAME_TOO_OLD","CLOCK_UNCERTAIN","CAPTURE_CLOCK_UNAVAILABLE",
      "WAITING_READY_CUE","FRAME_NOT_IN_FAST_CACHE","MAINTENANCE_BACKLOG"];
    if (effect.all_released === false || !observable.includes(String(after.reason))) return result("blocked","board_acked","stop","ACTION_ACKED_AFTER_IMAGE_UNAVAILABLE");
    return result(queried ? "readback":"acked","board_acked","read_screen","ACTION_ACKED_AFTER_IMAGE_UNAVAILABLE");
  }
  if (queried) return result("stop","unknown","stop");
  if (v.click_command_id && v.click_submitted !== true) return result("paired","unknown","observe_original_once");
  if (tool === "click_at" && !id && args.idempotency_key && args.device_id && (v.reason === "CLICK_AT_RECEIPT_NOT_FOUND" || v.error === "INTERNAL_ERROR"))
    return result("key","unknown","observe_original_once");
  if (id && (effect.typed_count != null || effect.hid_reports_sent === true || effect.all_released === false))
    return result("partial","partial","observe_original_once");
  if (id && (!isError || v.input_attempted === true)) return result("unknown","unknown","observe_original_once");
  if (v.state === "outcome_unknown" || v.error === "INTERNAL_ERROR") return result("stop","unknown","stop");
}
