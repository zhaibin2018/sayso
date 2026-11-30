// The installer supplies target-scoped Sites adapters. deployPrivate waits for terminal
// success and returns the applied environment revision. readSite normalizes the
// complete explicit policy from get_site; preserve missing fields as undefined.
import {randomUUID} from 'node:crypto';
import {installSeed} from '../lib/install-confirmation.ts';
import {validatePairingKey} from '../lib/service-pairing.ts';

export async function installConfirmation(api,request,now=Date.now) {
  const fallback=reason=>({state:'continue_in_work',reason});
  if (!request || api.knownNewOwnerOnlySite!==true) return fallback('private_install_unverified');
  const seed={...request,owner_only:true,instance_id:randomUUID()};
  try {
    installSeed(JSON.stringify(seed),request.request_id,now());
    await validatePairingKey(seed.public_key);
  } catch { return fallback('invalid_or_expired_request'); }
  let reason="config_write_unverified";
  try {
    const revision=await api.writeConfig(JSON.stringify(seed));
    reason='private_publication_unverified';
    const deployment=await api.deployPrivate();
    if(deployment.status!=='succeeded' || deployment.project!==api.project) throw Error();
    reason='private_readback_unverified';
    const site=await api.readSite();
    const {ownerIds,editorIds,groupIds,visitorIds}=site;
    if (site.project!==api.project || site.private!==true || !api.account ||
        !Array.isArray(ownerIds) || ownerIds.length!==1 || ownerIds[0]!==api.account ||
        ![editorIds,groupIds,visitorIds].every(ids=>Array.isArray(ids) && ids.length===0)) throw Error();
    reason='applied_config_unverified';
    const applied=await api.readConfig();
    if (!revision || deployment.appliedRevision!==revision || applied.revision!==revision ||
        applied.value!==JSON.stringify(seed)) throw Error();
    reason='origin_unverified';
    const origin=new URL(site.origin);
    if (origin.protocol!=='https:' || origin.origin!==site.origin || origin.origin!==deployment.origin)
      throw Error('origin_unverified');
    reason="request_expired";
    installSeed(applied.value,request.request_id,now());
    const link=new URL('/pair/confirm',origin);link.searchParams.set('req',request.request_id);
    return {state:'pending_confirmation',url:link.href};
  } catch {
    // A timed-out write/deployment may already have taken effect. Reconcile it
    // before clearing, publish the cleared revision and verify the actual runtime.
    try {
      const revision=await api.clearConfig();
      const deployment=await api.deployCleared();
      const applied=await api.readConfig();
      if(!revision || deployment.status!=='succeeded' || deployment.project!==api.project || deployment.appliedRevision!==revision ||
          applied.revision!==revision || applied.value!==null) throw Error();
    } catch { return {state:'cleanup_pending',reason:'cleared_revision_unverified'}; }
    return fallback(reason);
  }
}
