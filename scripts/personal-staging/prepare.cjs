'use strict';
const fs=require('node:fs'),path=require('node:path');
const {prepare}=require('../prepare-cloud-rehearsal.cjs');
const PROJECT='aura-rehearsal-20261011', NUMBER='1087494190017';
function stageRules(text,storage) {
  const predicate='return request.auth != null;';
  if(text.split(predicate).length!==2) throw Error('Review the changed sign-in rule before packaging');
  const member=storage?'firestore.get(/databases/(default)/documents/stagingMembers/$(request.auth.uid))':'get(/databases/$(database)/documents/stagingMembers/$(request.auth.uid))';
  let scoped=text.replace(predicate,'return request.auth != null && '+member+'.data.enabled == true;');
  if(storage){
    // Storage may consult two distinct Firestore documents. For item creates,
    // keep account upload eligibility on the membership and retain the item fence.
    const itemCheck = 'isOwner(uid) && itemActive(uid,';
    const anchor = 'function itemActive(uid, itemId) {';
    if (scoped.split(itemCheck).length !== 3 || scoped.split(anchor).length !== 2) {
      throw Error('Review the changed item upload rules before packaging');
    }
    scoped = scoped.replaceAll(itemCheck, 'canUploadItem(uid) && itemActive(uid,')
      .replace(anchor, `function canUploadItem(uid) {
      let member = firestore.get(/databases/(default)/documents/stagingMembers/$(uid)).data;
      return request.auth != null && request.auth.uid == uid
        && member.enabled == true && member.itemUploadsEnabled == true;
    }
    ${anchor}`);
    // Short-circuit the overlapping wildcard before it reads the account fence.
    const other = "isOwner(uid) && folder != 'items'";
    if (scoped.split(other).length !== 2) throw Error('Review the changed wildcard upload rule');
    scoped = scoped.replace(other, "folder != 'items' && isOwner(uid)");
  } else {
    const publicControl='match /releaseControl/{id} { allow read: if true; allow write: if false; }';
    if(scoped.split(publicControl).length!==2) throw Error('Review the changed release-control rules before packaging');
    // The signed-out app only needs the client policy. Budget balances and operating switches are private.
    scoped=scoped.replace(publicControl,'match /releaseControl/client { allow get: if true; allow list, write: if false; }');
  }
  return scoped;
}
function preparePersonal(id,no,dir) {
  if(id!==PROJECT || no!==NUMBER)throw Error('Unexpected staging target');
  const manifest=prepare(id,dir);
  for(const name of ['firestore.rules','storage.rules']){
    const p=path.join(dir,name);fs.writeFileSync(p,stageRules(fs.readFileSync(p,'utf8'),name==='storage.rules'));
  }
  fs.writeFileSync(path.join(dir,'functions','.env.'+id),'AURA_PERSONAL_STAGING=1\nAURA_STAGING_APPLE_REVOCATION=0\nCHANNEL3_ENABLED=true\nCHANNEL3_USE_API_KEY=true\nCHANNEL3_VISUAL_SEARCH_ENABLED=true\nPRODUCT_LINK_PRIMARY_PROVIDER=channel3\nPRODUCT_SEARCH_ENABLED=true\nPRODUCT_SEARCH_PROVIDER=channel3\nAURA_STYLIST_SHOPPING_ENABLED=true\nCHANNEL3_IMAGE_RIGHTS_CONFIRMED=false\nPRODUCT_LINK_AI_ENRICHMENT=false\nCHANNEL3_LEGACY_UCP_FALLBACK=false\nPRODUCT_SEARCH_SERPAPI_FALLBACK=false\nWISHLIST_MONITORING_ENABLED=false\n');
  fs.writeFileSync(path.join(dir,'personal-staging.json'),JSON.stringify({project:id,number:no,source:manifest.sourceRevision,mode:'personal-staging',runtime:'aura-personal-runtime@'+id+'.iam.gserviceaccount.com'},null,2));
}
module.exports={PROJECT,NUMBER,stageRules,preparePersonal};
if(require.main===module)preparePersonal(...process.argv.slice(2));
