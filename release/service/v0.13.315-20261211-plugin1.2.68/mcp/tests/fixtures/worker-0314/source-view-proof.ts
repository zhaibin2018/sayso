// Verbatim dependencies of appSearchFence from de98ce3:lib/source-view-proof.ts.
export function allOf(...conditions:string[]):string {
  if(conditions.length===1)return conditions[0];
  const mid=Math.floor(conditions.length/2);
  return "("+allOf(...conditions.slice(0,mid))+" AND "+allOf(...conditions.slice(mid))+")";
}

export function confirmedSystemSearchReceiptSQL(command:string) {
  return allOf(command+".kind='keyboard.open_search'",command+".state='board_acked'",
    command+".result_digest IS NOT NULL",command+".predecessor_id IS NULL",command+".input_attempted IS NOT 0",
    "json_extract("+command+".receipt,'$.command_id')="+command+".id",
    "json_extract("+command+".receipt,'$.board_boot_id')="+command+".board_boot_id",
    "json_extract("+command+".receipt,'$.state')='executed'",
    "json_extract("+command+".receipt,'$.subcommand_index')=0",
    "json_extract("+command+".receipt,'$.error') IS NULL",command+".error IS NULL",
    ...["hid_reports_sent","system_search_stable","all_released"].map(
      field=>"json_type("+command+".receipt,'$.effect."+field+"')='true'"));
}

export function noLaterSearchInputSQL(original:string,excluding:string[]=[],rowID=original+".rowid"){
  const exceptions=excluding.length?" AND later.id NOT IN ("+excluding.join(",")+")":"";
  return "NOT EXISTS(SELECT 1 FROM sb_mouse_commands later WHERE later.device_id=d.id AND later.owner_id=d.owner_id"+
    " AND later.rowid>"+rowID+exceptions+" AND (later.input_attempted=1 OR later.state IN"+
    " ('queued','claimed','executing','embedded','board_acked','outcome_unknown','succeeded')))"+
    " AND NOT EXISTS(SELECT 1 FROM sb_browse_runs later WHERE later.device_id=d.id AND later.owner_id=d.owner_id"+
    " AND later.session_id=s.id AND later.control_epoch=s.control_epoch AND later.created_at>="+original+".created_at AND later.lease_seq>0)";
}
