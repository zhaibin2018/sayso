import assert from 'node:assert/strict';
import {createDecipheriv,createPublicKey,diffieHellman,generateKeyPairSync,hkdfSync,randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {readFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Miniflare} from 'miniflare';

const root=resolve('dist/server');
const paths=readdirSync(root,{recursive:true}).filter(p=>p.endsWith('.js') && p!=='index.js');
const keys=generateKeyPairSync('x25519');
const seed={request_id:randomUUID(),public_key:Buffer.from(keys.publicKey.export({format:'jwk'}).x,'base64url').toString('base64'),
  created_at:Date.now(),instance_id:randomUUID(),owner_only:true};
const origin='https://fixture.invalid',gate='offline-confirmation-fixture';
const storage=await mkdtemp(join(tmpdir(),'sayso-confirmation-'));
let runtime;
function start(config) {
  return new Miniflare({modulesRoot:root,modules:['index.js',...paths].map(p=>({type:'ESModule',path:join(root,p),contents:readFileSync(join(root,p),'utf8')})),
    compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:'t118'},d1Persist:storage,
    r2Buckets:{BUCKET:'t118'},bindings:{SAYSO_SITE_GATE_TOKEN:gate,SAYSO_INSTALL_REQUEST:JSON.stringify(config)},outboundService:()=>{throw Error('unexpected outbound');}});
}
async function post(path,data) {
  const response=await runtime.dispatchFetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':'installer'},body:JSON.stringify(data)});
  assert.equal(response.status,200,path);
  return response.json();
}
async function page() {
  return runtime.dispatchFetch(origin+'/pair/confirm?req='+seed.request_id,{headers:{'oai-authenticated-user-id':'installer'}});
}
async function confirm() {
  const response=await page();assert.equal(response.status,200);
  const nonce=(await response.text()).match(/name="sayso-challenge" content="([^"]+)"/)[1];
  return post('/api/pairing/confirm',{request_id:seed.request_id,nonce});
}
try {
  runtime=start(seed);
  const db=await runtime.getD1Database('DB');
  const sql=readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort().flatMap(n=>readFileSync(join('drizzle',n),'utf8').split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean));
  await db.batch(sql.map(s=>db.prepare(s)));
  assert.deepEqual(await confirm(),{progress:'registered'});
  const {capsule}=await post('/api/pairing/capsule',{request_id:seed.request_id});
  const envelope=JSON.parse(Buffer.from(capsule,'base64url'));
  const peer=createPublicKey({format:'jwk',key:{kty:'OKP',crv:'X25519',x:Buffer.from(envelope.ephemeral_public_key,'base64').toString('base64url')}});
  const info=Buffer.from('ScreenBridge developer bootstrap v1');
  const key=hkdfSync('sha256',diffieHellman({privateKey:keys.privateKey,publicKey:peer}),Buffer.from(envelope.salt,'base64'),info,32);
  const data=Buffer.from(envelope.ciphertext,'base64'),decoder=createDecipheriv('aes-256-gcm',key,Buffer.from(envelope.nonce,'base64'));
  decoder.setAAD(info);decoder.setAuthTag(data.subarray(-16));
  const payload=JSON.parse(Buffer.concat([decoder.update(data.subarray(0,-16)),decoder.final()]));
  const device=await post('/api/pairing/redeem',{request_id:seed.request_id,pairing_code:payload.pairing_code,name:'local fixture'});
  assert.equal(device.request_id,seed.request_id);
  await runtime.dispose();runtime=start({...seed,instance_id:randomUUID()});
  assert.deepEqual(await confirm(),{progress:'redeemed'});
  const replay=await runtime.dispatchFetch(origin+'/api/pairing/capsule',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','oai-authenticated-user-id':'installer'},body:JSON.stringify({request_id:seed.request_id})});
  assert.equal(replay.status,409);
  await runtime.dispose();runtime=start({...seed,created_at:Date.now()-900_001});
  assert.equal((await page()).status,410);
  console.log('PASS private seed, browser confirmation, capsule, original key redemption, consumed and expired republish on persistent D1');
} finally {
  if(runtime) await runtime.dispose();
  await rm(storage,{recursive:true,force:true});
}
