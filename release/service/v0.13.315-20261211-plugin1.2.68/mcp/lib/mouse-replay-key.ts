import {createHash} from "node:crypto";
import {text,uuid,type BridgeEngine,type User} from "./bridge-engine.ts";
import {pointSpec} from "./mouse-point.ts";
import type {Command} from "./mouse-control.ts";

const sha256=(value:string)=>createHash("sha256").update(value,"utf8").digest("hex");

export function mouseReplayKey(kind:string,value:unknown) {
  return "rk2:"+sha256(JSON.stringify([kind,text(value,120)]));
}

export const clickAtKey=(value:unknown)=>"click-at:"+sha256(text(value,120));

// Scope the key in the same SQL snapshot that selects the sharing session.
export const sharingReplayKeySQL=(session:string,key="?")=>"("+key+"||':'||"+session+")";

export async function findClickAtReplay(e:BridgeEngine,user:User,device:string,value:unknown) {
  const key=clickAtKey(value),moveKey=key+":move",clickKey=key+":click";
  const {results}=await e.stmt(`SELECT c.*,d.name AS device_name FROM sb_mouse_commands c
    JOIN sb_devices d ON d.id=c.device_id AND d.owner_id=c.owner_id AND c.session_id=d.current_session
    WHERE c.owner_id=? AND c.device_id=? AND c.idempotency_key IN
      (${sharingReplayKeySQL("d.current_session")},${sharingReplayKeySQL("d.current_session")}) AND d.revoked=0`,
    user.id,uuid(device),moveKey,clickKey).all<Command & {idempotency_key:string}>();
  const move=results.find(row=>row.idempotency_key===moveKey+":"+row.session_id&&row.kind==="pointer.move_absolute");
  const click=results.find(row=>row.idempotency_key===clickKey+":"+row.session_id&&row.kind==="pointer.click");
  const matched=move&&click&&click.predecessor_id===move.id&&
    pointSpec(move.precondition)?.click_command_id===click.id&&
    (["session_id","worker_id","lease_epoch","control_epoch","hardware_id","board_boot_id","expires_at"] as const)
      .every(field=>move[field]===click[field]);
  return {move,click,matched};
}
