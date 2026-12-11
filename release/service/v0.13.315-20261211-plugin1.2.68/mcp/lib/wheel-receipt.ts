import {isQuotaError} from "./quota-errors.ts";
import {need,record} from "./bridge-engine.ts";

/** Older firmware only supplied the generic HID success flag. */
export function hasPacedWheelEvidence(receipt:Record<string,unknown>) {
  const effect=receipt.effect;
  return effect!==null&&typeof effect==="object"&&!Array.isArray(effect)&&
    (Object.hasOwn(effect,"wheel_reports_sent")||Object.hasOwn(effect,"wheel_units_sent"));
}

export function validatePacedWheelReceipt(receipt:Record<string,unknown>,command:string,boot:string,steps:unknown,executed:boolean,index=0) {
  const effect=record(receipt.effect),start=receipt.started_uptime_ms,finish=receipt.finished_uptime_ms;
  const units=effect.wheel_units_sent,reports=effect.wheel_reports_sent,hidReportsSent=effect.hid_reports_sent;
  const integer=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value);
  need(receipt.command_id===command&&receipt.board_boot_id===boot&&receipt.subcommand_index===index&&
    integer(start)&&start>=0&&integer(finish)&&finish>=start&&integer(steps)&&steps!==0&&Math.abs(steps)<=8&&
    Object.keys(effect).length===3&&typeof hidReportsSent==="boolean"&&integer(units)&&integer(reports)&&
    reports===Math.abs(units)&&Math.abs(units)<=Math.abs(steps)&&(units===0||Math.sign(units)===Math.sign(steps)),
    "INVALID_WHEEL_RECEIPT",422);
  if(executed)need(receipt.state==="executed"&&receipt.error==null&&hidReportsSent&&units===steps,"INVALID_WHEEL_RECEIPT",422);
  // The executor can finish the full wheel sequence before Guard loses
  // authority at terminal commit. Only the signed terminal state proves ACK.
  else if(hidReportsSent)need(receipt.state==="outcome_unknown"&&receipt.error===null&&units===steps,"INVALID_WHEEL_RECEIPT",422);
  else need((receipt.state==="failed"||receipt.state==="outcome_unknown")&&
    (receipt.error==null||typeof receipt.error==="string"&&receipt.error.length<=120),"INVALID_WHEEL_RECEIPT",422);
}

export function validateLocalWheelReceipt(receipt: Record<string,unknown>, command: string, boot: string, steps: number, body: Record<string,unknown>) {
  const batch=record(receipt.local_batch), effect=record(receipt.effect), rows=batch.segments;
  const ack=body.state==="board_acked", noInput=body.state==="failed";
  const valid=(ok: unknown)=>need(ok,"INVALID_WHEEL_RECEIPT",422);
  need(Array.isArray(rows) && rows.length>0 && rows.length<=Math.ceil(Math.abs(steps)/8),"INVALID_WHEEL_RECEIPT",422);
  valid(Number.isInteger(steps) && Math.abs(steps)>8 && Math.abs(steps)<=40 && batch.requested_steps===steps);
  valid(receipt.command_id===command && receipt.board_boot_id===boot && receipt.state===(ack?"executed":"outcome_unknown"));
  valid(body.input_submitted===!noInput && (ack?body.error==null:noInput||body.error==="USB_OUTCOME_UNKNOWN"));
  valid(!ack || rows.length===Math.ceil(Math.abs(steps)/8));
  valid(ack || body.finished_client_mono_ms==null);
  valid(!noInput || (rows.length===1 && (isQuotaError(body.error) ||
    body.error==="MOUSE_DISPATCH_BUDGET_EXPIRED" || body.error==="MOUSE_PRECONDITION_FAILED" || body.error==="ROTATE_TO_PORTRAIT")));
  valid(Object.keys(batch).length===3 && Object.keys(effect).length===2);
  let units=0;
  for(const [i,item] of rows.entries()){
    const row=record(item), amount=Math.sign(steps)*Math.min(8,Math.abs(steps)-8*i);
    valid(Object.keys(row).length===3 && Object.hasOwn(row,"receipt") && row.steps===amount && (ack || i<rows.length-1 ? row.state==="executed" : row.state!=="executed"));
    if(row.receipt!=null){
      const part=record(row.receipt);
      valid(!noInput && part.state===row.state);
      validatePacedWheelReceipt(part,command,boot,amount,row.state==="executed",i);
      units+=Number(record(part.effect).wheel_units_sent);
    }else valid(row.state==="not_sent" || row.state==="rejected_expired" || !noInput && row.state==="outcome_unknown");
  }
  valid(effect.wheel_units_sent===units && batch.confirmed_steps===units && effect.hid_reports_sent===(units!==0));
}


type WheelCommand = {id:string; kind:string; payload:string; board_boot_id:string};
function isLocalBatch(row: WheelCommand) {
  return row.kind==="pointer.scroll" && Math.abs(JSON.parse(row.payload).steps)>8;
}
export function localWheelNoInput(row: WheelCommand,body:Record<string,unknown>,receipt:Record<string,unknown>) {
  return isLocalBatch(row) && body.state==="failed" && body.input_submitted===false && receipt.local_batch!=null;
}
export function validateScrollResult(row: WheelCommand, precondition:Record<string,unknown>,body:Record<string,unknown>,originalReceipt:Record<string,unknown>) {
    if(precondition.scroll_group&&body.state==="board_acked")
      need(body.error==null&&originalReceipt.error==null,"INVALID_BOARD_RECEIPT",422);
    if(isLocalBatch(row) && (body.state==="board_acked" || Object.keys(originalReceipt).length>0)){
      validateLocalWheelReceipt(originalReceipt,row.id,row.board_boot_id,JSON.parse(row.payload).steps,body);
    }else if(row.kind==="pointer.scroll"&&hasPacedWheelEvidence(originalReceipt)){
      const executed=body.state==="board_acked";
      need(executed?body.error==null:body.state==="outcome_unknown"&&body.error==="USB_OUTCOME_UNKNOWN"&&body.input_submitted===true,
        "INVALID_WHEEL_RECEIPT",422);
      validatePacedWheelReceipt(originalReceipt,row.id,row.board_boot_id,JSON.parse(row.payload).steps,executed);
    }
}
