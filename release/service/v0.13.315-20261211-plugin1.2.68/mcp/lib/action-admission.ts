import type { VisualReadPointProof } from "./compound-query-view-proof.ts";
import { sharingReplayKeySQL } from "./mouse-replay-key.ts";
import { scrollBaselineSQL } from "./scroll-operation.ts";
import { BridgeError, uid, uuid, type BridgeEngine, type User } from "./bridge-engine.ts";
import {
  releasedStaticInput,
  releasedInputSource,
  staticInputCurrent,
  staticInputSQL,
  screenChangedSinceImage,
} from "./static-input-freshness.ts";

/** source_json is written only after local signature verification, in the same
 * transaction/version as its proof. Legacy rows take the original verifier path.
 * Neither the context nor a signature can replace current admission authority. */
export async function staticAdmission<T>(
  e: BridgeEngine,
  user: User,
  device: string,
  frame: string | undefined,
  work: (context: {
    cte: string;
    values: unknown[];
    condition: (base: string) => string;
    gate: (clock: string) => string;
    proof: string;
    source: string;
  }) => Promise<T>,
  verifiedSource?: VisualReadPointProof | null,
  allowInternalSearchWithoutRow = false,
): Promise<T> {
  const signer = await e.visualInputSigner();
  const execute = (legacy?: string) => {
    const proof = "(SELECT proof FROM action_static)",
      raw = "(SELECT source_json FROM action_released)", source = "(SELECT source FROM action_source)";
    const scope = `owner_id=? AND device_id=? AND command_id='visual_read' ${frame ? "AND frame_id=?" : ""}`;
    // D335 consumes the receipt-bound intermediate frame inside the Worker.
    // Ordinary implicit inputs must still observe the latest read-only marker.
    const latestScope = frame && !allowInternalSearchWithoutRow
      ? scope.replace("AND frame_id=?", "AND (frame_id=? OR published=2)")
      : scope;
    const ids = [user.id, device, ...(frame ? [frame] : [])];
    const cte =
      legacy !== undefined
        ? "action_source AS (SELECT ? AS source)"
        : `action_released AS MATERIALIZED (SELECT rowid AS seq,CASE WHEN expires_at>max(?,${databaseClock}) AND json_extract(source_json,'$.context_signer')=? THEN json_remove(source_json,'$.context_signer') ELSE NULL END AS source_json FROM sb_released_system_search_field_proofs WHERE ${scope} AND published=1
        ORDER BY delivery_seq DESC,rowid DESC LIMIT 1),
       action_source AS MATERIALIZED (SELECT CASE WHEN (SELECT rowid FROM sb_released_system_search_field_proofs WHERE ${latestScope} ORDER BY delivery_seq DESC,rowid DESC LIMIT 1) IS NOT (SELECT seq FROM action_released)
         THEN json_extract('[]','$[SAYSO_STATIC_CONTEXT_REQUIRED')
         WHEN ${raw} IS NULL AND ${allowInternalSearchWithoutRow?"EXISTS(SELECT 1 FROM action_released)":"1"}
         THEN json_extract('[]','$[SAYSO_STATIC_CONTEXT_REQUIRED')
         ELSE ${raw} END AS source)`;
    return work({
      cte:cte+`,action_static AS (SELECT CASE WHEN json_extract(source,'$.staticScreen')=1 THEN source END AS proof FROM action_source)`,
      source,
      values:
        legacy !== undefined
          ? [legacy]
          : [e.now(), signer, ...ids, ...ids],
      proof,
      condition: (base) =>
        `NULLIF(json_patch(COALESCE(${base},'{}'),json_object('static_input',json(${proof}))),'{}')`,
      gate: (clock) => `((${allowInternalSearchWithoutRow?"1":source+" IS NOT NULL"}) AND (${proof} IS NULL OR ${staticInputSQL(clock, proof)}))`,
    });
  };
  if (!signer) throw new BridgeError("SIGNING_CONFIGURATION_INVALID");
  if (verifiedSource) return execute(JSON.stringify(verifiedSource));
  try {
    return await execute();
  } catch (error) {
    if (!String(error).includes("SAYSO_STATIC_CONTEXT_REQUIRED")) throw error;
    const proof = await releasedInputSource(e, user, device, frame);
    return execute(JSON.stringify(proof));
  }
}
export async function checkStaticAdmission(
  e: BridgeEngine,
  user: User,
  device: string,
  frame?: string,
  verifiedSource?: VisualReadPointProof | null,
) {
  const proof = verifiedSource ?? await releasedStaticInput(e, user, device, frame);
  if (proof?.staticScreen && !(await staticInputCurrent(e, user, proof)))
    throw new BridgeError(screenChangedSinceImage);
}

export async function existingAdmission<T>(error:unknown,readback:()=>D1PreparedStatement):Promise<T>{
  if(!(error instanceof BridgeError) || !["SIGNING_CONFIGURATION_INVALID","source_frame_not_published","VISUAL_READ_POINT_PROOF_INVALID"].includes(error.code))throw error;
  const command=await readback().first<T>();
  if(!command)throw error;
  return command;
}

/** Direct wheel and system-search admission does not need a JS readiness
 * snapshot. Scope/capabilities are selected and fenced inside the INSERT. */
export async function admitPrimitive<T>(
  e: BridgeEngine,
  user: User,
  kind: string,
  device: string,
  payload: string,
  key: string,
  digest: string,
  gap: number | undefined,
  policy: {
    join: string;
    authority: (clock: string) => string;
    available: string;
    expiration: () => D1PreparedStatement;
    readback: () => D1PreparedStatement;
    commandID?:string;
    parentScoped:boolean;
  },
) {
  const search = kind === "keyboard.open_search",
    id = policy.commandID===undefined?uid():uuid(policy.commandID),
    clock = "action_clock.now",
    now = e.now();
  const capabilities = search
    ? ["hid.keyboard.system_search", "sayso.system_search", "sayso.system_search.scope_only.v1"]
    : ["hid.mouse.scroll"];
  const condition = JSON.stringify(
    search
      ? { system_search_mode: "scope_only.v1", capture_min_gap_ms: gap }
      : gap === undefined
        ? null
        : { capture_min_gap_ms: gap },
  );
  const insert = async (ctx: {cte:string;values:unknown[];condition:(base:string)=>string;gate:(clock:string)=>string}) => {
    const result = await e.batch<T>([
      policy.expiration(),
      e.stmt(
        `WITH ${ctx.cte ? ctx.cte+"," : ""}action_clock AS (SELECT max(?,${databaseClock}) AS now)
      INSERT INTO sb_mouse_commands(id,owner_id,device_id,session_id,hardware_id,board_boot_id,kind,payload,digest,idempotency_key,precondition,state,control_epoch,created_at,expires_at,worker_id,lease_epoch,replay_key_version)
      SELECT ?,d.owner_id,d.id,s.id,h.hardware_id,h.board_boot_id,?,?,?,${policy.parentScoped?"?":sharingReplayKeySQL("s.id")},${search ? "?" : scrollBaselineSQL(ctx.condition("?"),clock)},'queued',s.control_epoch,${clock},${clock}+5000,d.worker_id,d.lease_epoch,1
      ${policy.join} CROSS JOIN action_clock WHERE d.id=? AND d.owner_id=? AND ${policy.authority(clock)}
      AND ${capabilities.map((c) => `json_type(h.metadata,'$.capabilities."${c}"')='true'`).join(" AND ")}
      ${policy.available} ${search ? "" : "AND " + ctx.gate(clock)}
      ON CONFLICT(owner_id,device_id,idempotency_key) DO NOTHING`,
        ...ctx.values,
        now,
        id,
        kind,
        payload,
        digest,
        key,
        condition,
        device,
        user.id,
      ),
      policy.readback(),
    ]);
    return result[2].results[0] ?? null;
  };
  // Opening System Search is a scope-only shortcut and consumes no image.
  if(search)return insert({cte:"",values:[],condition:base=>base,gate:()=>"1"});
  try {
    return await staticAdmission(e,user,uuid(device),undefined,insert);
  } catch(error) {
    // Digest verification stays with the caller for new and saved commands.
    return existingAdmission<T>(error,policy.readback);
  }
}
const databaseClock = "CAST(ROUND((julianday('now')-2440587.5)*86400000) AS INTEGER)";
