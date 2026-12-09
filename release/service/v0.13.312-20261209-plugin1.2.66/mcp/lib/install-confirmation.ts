import {Buffer} from 'node:buffer';
import {BridgeError, hash, need, type User} from './bridge-engine.ts';
import {installPairingLifetimeMS, validatePairing, validatePairingKey} from './service-pairing.ts';

export type InstallEnv = {
  DB?: D1Database;
  SAYSO_SITE_GATE_TOKEN?: string;
  SAYSO_INSTALL_OWNER_ID?: string;
  SAYSO_INSTALL_REQUEST?: string;
};
type Seed = ReturnType<typeof validatePairing> & {created_at:number; instance_id:string};

export function installSeed(raw:string|undefined, requestId:unknown, now:number):Seed {
  need(raw && raw.length <= 1024, 'PAIR_NOT_FOUND',404);
  let fields;
  try { fields=JSON.parse(raw); } catch { throw new BridgeError('PAIR_INPUT',400); }
  need(fields && typeof fields==='object' &&
    Object.keys(fields).sort().join(',')==='created_at,instance_id,owner_only,public_key,request_id' &&
    fields.owner_only===true, 'PAIR_INPUT',400);
  const pair=validatePairing({request_id:fields.request_id,public_key:fields.public_key});
  need(pair.request_id===requestId,'PAIR_NOT_FOUND',404);
  const {created_at,instance_id}=fields;
  need(typeof instance_id==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(instance_id),'PAIR_INPUT',400);
  need(Number.isSafeInteger(created_at) && created_at>=0 && created_at<=now+120_000,'PAIR_CREATED_AT',400);
  need(created_at+installPairingLifetimeMS>now,'PAIR_EXPIRED',410);
  return {...pair,created_at,instance_id};
}

// A per-page random challenge signed for this browser identity, origin and immutable request.
async function challengeKey(env:InstallEnv) {
  need(env.SAYSO_SITE_GATE_TOKEN,'PAIR_UNAVAILABLE',503);
  return crypto.subtle.importKey('raw',new TextEncoder().encode(env.SAYSO_SITE_GATE_TOKEN),
    {name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
function challengeBytes(origin:string,user:User,seed:Seed,random:string) {
  return new TextEncoder().encode(JSON.stringify(['sayso.confirm.v1',origin,user.id,seed.request_id,seed.public_key,seed.created_at,random]));
}
export async function createChallenge(env:InstallEnv,origin:string,user:User,seed:Seed) {
  const random=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  const signature=await crypto.subtle.sign('HMAC',await challengeKey(env),challengeBytes(origin,user,seed,random));
  return random+'.'+Buffer.from(signature).toString('base64url');
}

export async function checkInstallOwner(env:InstallEnv,user:User) {
  need(env.DB,'PAIR_UNAVAILABLE',503);
  const bound=await env.DB.prepare('SELECT owner_id FROM sb_install_owner WHERE id=1').first<{owner_id:string}>();
  need((!env.SAYSO_INSTALL_OWNER_ID || env.SAYSO_INSTALL_OWNER_ID===user.id) && (!bound || bound.owner_id===user.id),'PAIR_OWNER_CONFLICT',403);
}

export async function confirmInstall(env:InstallEnv,origin:string,user:User,body:Record<string,unknown>,now:()=>number) {
  need(Object.keys(body).sort().join(',')==='nonce,request_id','PAIR_INPUT',400);
  const seed=installSeed(env.SAYSO_INSTALL_REQUEST,body.request_id,now());
  await checkInstallOwner(env,user);
  need(typeof body.nonce==='string' && /^[\w-]{43}\.[\w-]{43}$/.test(body.nonce),'PAIR_NONCE',403);
  const [random,signature]=body.nonce.split('.');
  need(await crypto.subtle.verify('HMAC',await challengeKey(env),Buffer.from(signature,'base64url'),
    challengeBytes(origin,user,seed,random)),'PAIR_NONCE',403);
  await validatePairingKey(seed.public_key);
  const {request_id:id,public_key:key,created_at:created,instance_id:instance}=seed;
  const [requestHash,pairHash]=await Promise.all([hash(id),hash(id+'.'+key)]);
  const expires=created+installPairingLifetimeMS, consumed=now();
  need(consumed<expires,'PAIR_EXPIRED',410);
  const db=env.DB!;
  // D1 executes the batch in one transaction. A unique attempt tag is unnecessary:
  // changes() belongs to the immediately preceding consumption insert on this connection.
  await db.batch([
    db.prepare(`INSERT INTO sb_install_owner(id,owner_id) SELECT 1,?
      WHERE NOT EXISTS (SELECT 1 FROM sb_pairing_requests WHERE request_id=?)
      AND NOT EXISTS (SELECT 1 FROM sb_install_consumptions WHERE request_hash=?) ON CONFLICT(id) DO NOTHING`).bind(user.id,id,requestHash),
    db.prepare(`INSERT INTO sb_install_consumptions(request_hash,pair_hash,created_at,instance_id,consumed_at)
      SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM sb_install_owner WHERE id=1 AND owner_id=?)
      AND NOT EXISTS (SELECT 1 FROM sb_pairing_requests WHERE request_id=?) ON CONFLICT(request_hash) DO NOTHING`).bind(requestHash,pairHash,created,instance,consumed,user.id,id),
    db.prepare(`INSERT INTO sb_pairing_requests(request_id,owner_id,owner_label,public_key,created_at,expires_at)
      SELECT ?,?,?,?,?,? WHERE changes()=1`).bind(id,user.id,user.label,key,created,expires),
  ]);
  await checkInstallOwner(env,user);
  const marker=await db.prepare('SELECT pair_hash,created_at FROM sb_install_consumptions WHERE request_hash=?').bind(requestHash).first<{pair_hash:string;created_at:number}>();
  need(marker && marker.pair_hash===pairHash && marker.created_at===created,'PAIR_REQUEST_MISMATCH',409);
  const row=await db.prepare('SELECT issued_at,used_at FROM sb_pairing_requests WHERE request_id=? AND owner_id=?').bind(id,user.id).first<{issued_at:number|null;used_at:number|null}>();
  const progress=!row?'consumed':row.used_at!==null?'redeemed':row.issued_at!==null?'issued':'registered';
  return {progress};
}
