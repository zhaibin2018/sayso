import {checkInstallOwner, confirmInstall, createChallenge, installSeed, type InstallEnv} from './install-confirmation.ts';
import {BridgeError,type User} from './bridge-engine.ts';
import {boundedBody} from './bounded-body.ts';
import {ServicePairing} from './service-pairing.ts';

export const pairingHeaders={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const ownerConflictCopy = [
  '这个服务已绑定到另一个 ChatGPT 账号。请用安装服务时的账号登录，再打开这个链接。如果仍然不行，请联系我们：saysoapp.help@gmail.com。',
  'This service is linked to a different ChatGPT account. Sign in with the account that installed the service, then open this link again. If that doesn’t work, contact us at saysoapp.help@gmail.com.',
];
export const pairingScript=`const zh=document.documentElement.lang==='zh-Hans',t=(a,b)=>zh?a:b;
const button=document.querySelector('button'),intro=document.querySelector('#intro'),status=document.querySelector('[role=status]'),link=document.querySelector('#open-sayso');
const nonce=document.querySelector('meta[name="sayso-challenge"]')?.content;
const usedLink=t('这个链接已经用过了。如果 SaySo 还没显示“SaySo 服务：已连接”，请回到 SaySo 点“重新开始”。','This link has already been used. If SaySo doesn’t show “SaySo service: Connected”, go back to SaySo and tap “Start again”.');
const messages={
PAIR_OWNER_CONFLICT:t(...${JSON.stringify(ownerConflictCopy)}),
PAIR_NONCE:t('请重新打开确认链接。','Reopen the confirmation link.'),
PAIR_REQUEST_MISMATCH:t('这个链接和 SaySo 里的连接请求对不上。请回到 SaySo 点“重新开始”。','This link doesn’t match the connection request in SaySo. Go back to SaySo and tap “Start again”.'),
PAIR_ALREADY_ISSUED:usedLink,
PAIR_EXPIRED:t('这个连接请求已过期。请回到 SaySo 点“重新开始”。','This request expired. Return to SaySo and tap “Start again”.'),
PAIR_NOT_FOUND:t('找不到这个请求，请回 SaySo 重新开始。','Request not found. Start again in SaySo.'),
PAIR_IDENTITY:t('请用安装 SaySo 的 ChatGPT 账号打开。','Open with the ChatGPT account that installed SaySo.'),
PAIR_KEY_MISMATCH:t('这个链接不是这台手机发起的，请回 SaySo 重新开始。','This link belongs to another request. Start again in SaySo.'),
PAIR_INPUT:t('连接链接无效，请回 SaySo 重新开始。','Invalid link. Start again in SaySo.'),
PAIR_KEY:t('连接请求无效，请回 SaySo 重新开始。','Invalid request. Start again in SaySo.'),
PAIR_ORIGIN:t('请从 ChatGPT 重新打开连接页面。','Reopen this page from ChatGPT.'),
PAIR_UNAVAILABLE:t('连接服务尚未准备好，请稍后重试。','The connection service is not ready. Try later.')};
const hideConfirm=()=>{button.hidden=true;intro.hidden=true;};
const terminalErrors=new Set(['PAIR_OWNER_CONFLICT','PAIR_REQUEST_MISMATCH','PAIR_ALREADY_ISSUED']);
const showError=(code,fallback)=>{if(terminalErrors.has(code))hideConfirm();status.textContent=messages[code]??fallback;};
let closed=false,issued=false,timer;
const clear=()=>{link.removeAttribute('href');link.hidden=true;clearTimeout(timer);};
window.addEventListener('pagehide',()=>{closed=true;clear();});
button.addEventListener('click',async()=>{
if(closed)return;if(issued){status.textContent=t('已经生成过了，请点下面的链接；如果没回到 SaySo，回 App 重新开始。','Already generated. Tap the link below, or start again in SaySo.');return;}if(button.disabled)return;
button.disabled=true;status.textContent=t('正在生成连接…','Generating connection…');
try{const q=new URL(location.href).searchParams;
if(nonce){
 const confirmed=await fetch('/api/pairing/confirm',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({request_id:q.get('req'),nonce})});
 const result=await confirmed.json();if(closed)return;
 if(!confirmed.ok){showError(result.error,messages.PAIR_UNAVAILABLE);return;}
 if(result.progress!=='registered'){hideConfirm();status.textContent=result.progress==='redeemed'?t('这台 iPhone 已经连好了。回到 SaySo 就能看到“SaySo 服务：已连接”。','This iPhone is already connected. Go back to SaySo to see “SaySo service: Connected”.'):usedLink;return;}
}
const response=await fetch('/api/pairing/capsule',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({request_id:q.get('req'),...(q.has('pk')?{public_key:q.get('pk')}:{})})});
const data=await response.json();if(closed)return;
if(!response.ok){showError(data.error,t('连接未完成，请回 SaySo 重新开始。','Could not connect. Start again in SaySo.'));return;}
if(typeof data.capsule!=='string'||!/^[A-Za-z0-9_-]{1,22000}$/.test(data.capsule)||!Number.isFinite(data.expires_at))throw 0;
issued=true;hideConfirm();link.href='sayso://connect#'+data.capsule;link.hidden=false;
timer=setTimeout(()=>{clear();status.textContent=messages.PAIR_EXPIRED;},Math.max(0,data.expires_at*1000-Date.now()));
status.textContent=t('点“回到 SaySo 完成连接”。','Tap “Return to SaySo to connect”.');
}catch{if(!closed)status.textContent=t('网络未连上。可以再试一次，或回 SaySo 重新开始。','Connection failed. Try again, or start again in SaySo.');}
finally{if(!closed)button.disabled=false;}});`;
const pairingStyles=`body{font:1rem system-ui;margin:0;min-height:100svh;display:grid;place-items:center;background:#f6f7fb;color:#20233c}main{padding:2rem 1.5rem;max-width:34rem}h1{font-size:1.8rem;line-height:1.25}p{line-height:1.65}button,#open-sayso{display:inline-flex;align-items:center;box-sizing:border-box;font:inherit;min-height:48px;padding:.85rem 1.2rem;border:0;border-radius:1rem;background:#5243a8;color:white;text-decoration:none}[hidden]{display:none!important}button:disabled{opacity:.65}:focus-visible{outline:3px solid #37266f;outline-offset:4px}#notice{color:#50516c}`;

function pairingDocument(zh:boolean,title:string,content:string,head='') {
  return `<!doctype html><html lang="${zh?'zh-Hans':'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${pairingStyles}</style>${head}</head><body>${content}</body></html>`;
}

function pairingPage(zh:boolean,challenge?:{nonce:string;hostname:string}) {
  const t=(cn:string,en:string)=>zh?cn:en;
  const intro=challenge
    ?t('请用安装 SaySo 服务的 ChatGPT 账号打开这个页面，然后点下面的按钮连接这台 iPhone。','Open this page with the ChatGPT account that installed your SaySo service. Then tap the button below to connect this iPhone.')
    :t('请用安装 SaySo 的 ChatGPT 账号打开。','Open with the ChatGPT account that installed SaySo.');
  const confirm=challenge?t('确认连接这台 iPhone','Confirm connection on this iPhone'):t('生成连接','Generate connection');
  return pairingDocument(zh,t('连接 SaySo','Connect SaySo'),`<main><h1>${t('连接这台 iPhone','Connect this iPhone')}</h1>
<p id="intro">${intro}</p>${challenge?`<p>SaySo · ${challenge.hostname}</p>`:''}
<button type="button">${confirm}</button><a id="open-sayso" hidden>${t('回到 SaySo 完成连接','Return to SaySo to connect')}</a>
<p role="status" aria-live="polite"></p><p id="notice">${t('这个页面只给你自己用，请不要转发或截图。','This page is only for you. Don’t share it or take screenshots.')}</p></main><script src="/pair.js" defer></script>`,
    challenge?`<meta name="sayso-challenge" content="${challenge.nonce}">`:'');
}

function owner(request:Request):User {
  const id=request.headers.get('oai-authenticated-user-id');
  if(!id?.trim()||id.length>256)throw new BridgeError('PAIR_IDENTITY',401);
  return {id,label:(request.headers.get('oai-authenticated-user-email')??'SaySo').slice(0,120)};
}
export async function pairingRoute(request:Request,env:InstallEnv,now:()=>number=Date.now):Promise<Response|null> {
  const url=new URL(request.url),path=url.pathname;
  if(!['/pair/confirm','/api/pairing/confirm','/pair','/pair.js','/api/pairing/capsule','/api/pairing/redeem','/api/pairing/install'].includes(path))return null;
  const zh=/^zh(?:[-;,\s]|$)/i.test(request.headers.get('Accept-Language')??'');
  const json=(value:unknown,status=200)=>Response.json(value,{status,headers:pairingHeaders});
  try {
    // Read-only identity discovery for the installer, behind owner-only Sites dispatch.
    // Reading never sets an owner; the installer pins it separately after checking Site access.
    if(path==='/api/pairing/install'&&request.method==='GET') {
      const user=owner(request);
      if(env.SAYSO_INSTALL_OWNER_ID&&user.id!==env.SAYSO_INSTALL_OWNER_ID)throw new BridgeError('PAIR_IDENTITY',403);
      return json(user);
    }
    if(path==='/pair/confirm') {
      if(!['GET','HEAD'].includes(request.method))throw new BridgeError('PAIR_METHOD',405);
      const user=owner(request);
      if(url.searchParams.size!==1)throw new BridgeError('PAIR_INPUT',400);
      const seed=installSeed(env.SAYSO_INSTALL_REQUEST,url.searchParams.get('req'),now());
      await checkInstallOwner(env,user);
      const nonce=await createChallenge(env,url.origin,user,seed);
      return new Response(request.method==='HEAD'?null:pairingPage(zh,{nonce,hostname:url.hostname}),{headers:{...pairingHeaders,'Content-Type':'text/html; charset=utf-8'}});
    }
    if(path==='/pair'||path==='/pair.js') {
      if(!['GET','HEAD'].includes(request.method))throw new BridgeError('PAIR_METHOD',405);
      const user=owner(request); // A dispatch access token alone is not a browser identity.
      if(path==='/pair') {
        if(!env.DB)throw new BridgeError('PAIR_UNAVAILABLE',503);
        await new ServicePairing(env.DB,url.origin,env.SAYSO_SITE_GATE_TOKEN,now).inspect(user,{request_id:url.searchParams.get('req'),...(url.searchParams.has('pk')?{public_key:url.searchParams.get('pk')}:{})});
      }
      return new Response(request.method==='HEAD'?null:path==='/pair'?pairingPage(zh):pairingScript,{headers:{...pairingHeaders,'Content-Type':path==='/pair'?'text/html; charset=utf-8':'text/javascript; charset=utf-8'}});
    }
    if(request.method!=='POST')throw new BridgeError('PAIR_METHOD',405);
    if((path.endsWith('/capsule')||path.endsWith('/install')||path.endsWith('/confirm'))&&request.headers.get('Origin')!==url.origin)throw new BridgeError('PAIR_ORIGIN',403);
    const user=path.endsWith('/redeem')?null:owner(request);
    if(path.endsWith('/install')) {
      if(!env.SAYSO_INSTALL_OWNER_ID)throw new BridgeError('PAIR_OWNER_UNCONFIGURED',503);
      if(user!.id!==env.SAYSO_INSTALL_OWNER_ID)throw new BridgeError('PAIR_IDENTITY',403);
    }
    if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')throw new BridgeError('PAIR_CONTENT',415);
    let body:Record<string,unknown>;
    try {body=JSON.parse(new TextDecoder().decode(await boundedBody(request,4096,10_000)));}
    catch(error){if(error instanceof BridgeError)throw error;throw new BridgeError('PAIR_INPUT',400);}
    if(!body||typeof body!=='object'||Array.isArray(body))throw new BridgeError('PAIR_INPUT',400);
    if(!env.DB)throw new BridgeError('PAIR_UNAVAILABLE',503);
    if(path==='/api/pairing/confirm')return json(await confirmInstall(env,url.origin,user!,body,now));
    const service=new ServicePairing(env.DB,url.origin,env.SAYSO_SITE_GATE_TOKEN,now);
    // Redeem requires dispatch's private Site gate; dispatch consumes that header.
    if(path.endsWith('/install'))return json(await service.install(user!,env.SAYSO_INSTALL_OWNER_ID,body));
    return json(user?await service.issue(user,body):await service.redeem(body,request.headers.get('CF-Connecting-IP')??'unknown'));
  }catch(error){
    const code=error instanceof BridgeError?error.code:'PAIR_UNAVAILABLE',status=error instanceof BridgeError?error.status:503;
    if(path==='/pair'||path==='/pair/confirm') {
      const t=(cn:string,en:string)=>zh?cn:en;
      const message=code==='PAIR_OWNER_CONFLICT'?t(ownerConflictCopy[0],ownerConflictCopy[1]):
        code==='PAIR_EXPIRED'?t('这个连接请求已过期。','This connection request expired.'):
        code==='PAIR_IDENTITY'?t('请用安装 SaySo 的 ChatGPT 账号打开。','Use the ChatGPT account that installed SaySo.'):
        t('连接请求无效或暂时不可用。','This connection request is invalid or unavailable.');
      const retry=code==='PAIR_OWNER_CONFLICT'?'':code==='PAIR_EXPIRED'
        ? `<p>${t('请回到 SaySo 点“重新开始”。','Return to SaySo and tap “Start again”.')}</p>`
        :`<p>${t('回到 SaySo，重新点“连接 ChatGPT”。','Return to SaySo and tap Connect ChatGPT again.')}</p>`;
      return new Response(request.method==='HEAD'?null:pairingDocument(zh,'SaySo',`<main><h1>${message}</h1>${retry}<p>${code}</p></main>`),{status,headers:{...pairingHeaders,'Content-Type':'text/html; charset=utf-8'}});
    }
    return json({error:code},status);
  }
}
