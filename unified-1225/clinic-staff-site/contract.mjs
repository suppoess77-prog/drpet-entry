import {STAFF_SITE_ROOT} from '../login/staff-homepage-contract.mjs';
import {normalizeSiteSave,validateSiteDraft,stableJson} from '../r3-owner/runtime/homepage-site-draft-domain.mjs';
export {stableJson};
export const STAFF_SITE_API=STAFF_SITE_ROOT+'/site';
export const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const revision=x=>Number.isSafeInteger(x)&&x>=1&&x<=2147483647;
const keys=(x,names)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===[...names].sort().join(',');
const fail=(code='STAFF_SITE_CONTRACT_INVALID',status=403)=>{throw Object.assign(new Error(code),{code,status});};
const scopeKeys=['approvalId','actorPersonId','ownerPersonId','hospitalId','roomId','siteId','hospitalName','permissions'];
const identityKeys=['actorAuthId','actorPersonId','ownerPersonId','approvalId','hospitalId','roomId','siteId'];
const saveWitnessKeys=[...identityKeys,'requestKey','expectedRevision','inputHash'];
const publicationWitnessKeys=[...saveWitnessKeys,'operation','managementId'];
const receiptKeys=['schema','outcome','operation','requestKey','inputHash',...identityKeys,'revision','eventId','publicationSequence','state'];
const snapshot=x=>JSON.parse(stableJson(x));

export function readStaffEntry(search=''){
 const query=new URLSearchParams(search),names=[...query.keys()];
 if(names.some(k=>!['hospitalId','roomId','approvalId'].includes(k)||query.getAll(k).length!==1))fail('STAFF_SITE_ENTRY_INVALID',400);
 if(!names.length)return Object.freeze({});
 const value=Object.fromEntries([...query].map(([k,v])=>[k,v.toLowerCase()]));
 if(!uuid(value.hospitalId)||!uuid(value.roomId)||value.approvalId!==undefined&&!uuid(value.approvalId))fail('STAFF_SITE_ENTRY_INVALID',400);
 return Object.freeze(value);
}
export function staffSitePath(entry={}){const q=new URLSearchParams(entry);return '/unified-1225/clinic-staff-site/'+(q.size?'?'+q:'');}
export function staffSiteLogin(entry={}){return '/unified-1225/login/?'+new URLSearchParams({community:'1',view:'clinic-staff-site',...entry});}

export function readStaffContexts(response,{actorPersonId,hint={}}={}){
 if(!uuid(actorPersonId)||!keys(response,['schema','contexts'])||response.schema!=='DP_STAFF_SITE_CONTEXT_V1'
  ||!Array.isArray(response.contexts)||response.contexts.length>50)fail();
 const approvals=new Set(),assets=new Set();
 return Object.freeze(response.contexts.map(raw=>{
  if(!keys(raw,scopeKeys)||!scopeKeys.filter(k=>!['hospitalName','permissions'].includes(k)).every(k=>uuid(raw[k]))
   ||raw.actorPersonId!==actorPersonId||raw.actorPersonId===raw.ownerPersonId||typeof raw.hospitalName!=='string'||!raw.hospitalName.trim()
   ||!keys(raw.permissions,['edit','publish'])||Object.values(raw.permissions).some(x=>typeof x!=='boolean')
   ||!raw.permissions.edit&&!raw.permissions.publish||hint.hospitalId&&raw.hospitalId!==hint.hospitalId||hint.roomId&&raw.roomId!==hint.roomId)fail();
  const asset=raw.hospitalId+':'+raw.roomId;
  if(approvals.has(raw.approvalId)||assets.has(asset))fail('STAFF_SITE_SCOPE_AMBIGUOUS');
  approvals.add(raw.approvalId);assets.add(asset);
  return Object.freeze({...snapshot(raw),permissions:Object.freeze({...raw.permissions})});
 }));
}
export function selectStaffContext(contexts,entry={}){
 const matched=contexts.filter(x=>(!entry.hospitalId||x.hospitalId===entry.hospitalId)&&(!entry.roomId||x.roomId===entry.roomId)&&(!entry.approvalId||x.approvalId===entry.approvalId));
 if(matched.length!==1)fail(matched.length?'STAFF_SITE_SCOPE_AMBIGUOUS':'STAFF_SITE_NOT_ADMITTED');
 return matched[0];
}
export function assertSameStaffContext(value,expected){if(stableJson(value)!==stableJson(expected))fail('STAFF_SITE_SCOPE_CHANGED');return value;}
export const staffScopeQuery=scope=>({approvalId:scope.approvalId,hospitalId:scope.hospitalId,roomId:scope.roomId});
const identity=(scope,actorAuthId)=>Object.fromEntries(identityKeys.map(k=>[k,k==='actorAuthId'?actorAuthId:scope[k]]));
const witnessIdentity=(value,scope,actorAuthId)=>identityKeys.every(k=>value[k]===(k==='actorAuthId'?actorAuthId:scope[k]));
export const staffPendingKey=(scope,actorAuthId,kind='save')=>`doctorpet:staff-homepage:${kind}:v1:${actorAuthId}:${scope.actorPersonId}:${scope.approvalId}:${scope.hospitalId}:${scope.roomId}:${scope.siteId}`;

export function normalizeStaffSave(input){
 const value=snapshot(input),{approvalId,...base}=value;
 if(!uuid(approvalId)||!revision(base.expectedRevision)||base.expectedRevision===2147483647)fail('SITE_REVISION_INVALID',400);
 return Object.freeze({operation:'SAVE',approvalId,...normalizeSiteSave(base)});
}
export async function staffCommandHash(command){
 const bytes=new TextEncoder().encode(stableJson(command));
 if(bytes.byteLength>34000)fail('SITE_COMMAND_TOO_LARGE',400);
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
}

function envelope(response){if(!keys(response,['schema','data','receipt'])||response.schema!=='DP_STAFF_SITE_RESPONSE_V1')fail('STAFF_SITE_RESPONSE_INVALID');return response;}
export function readStaffDraft(response,scope){
 envelope(response);
 // The asset remains owned by the real owner. The staff actor is never relabeled
 // as that owner and the server response / receipt is not converted to CG14.
 if(response.data===null)fail('STAFF_SITE_OWNER_DRAFT_REQUIRED');
 const draft=validateSiteDraft(response.data,{hospitalId:scope.hospitalId,personId:scope.ownerPersonId});
 if(draft.id!==scope.siteId)fail('STAFF_SITE_ASSET_MISMATCH');
 return draft;
}
function checkWitness(value,scope,actorAuthId,{publication=false,managementId}={}){
 if(!keys(value,publication?publicationWitnessKeys:saveWitnessKeys)||!witnessIdentity(value,scope,actorAuthId)
  ||!uuid(value.requestKey)||!revision(value.expectedRevision)||!sha(value.inputHash)
  ||publication&&(!['PUBLISH','WITHDRAW'].includes(value.operation)||value.managementId!==managementId||!/^[0-9]{18}$/.test(value.managementId)))fail('STAFF_SITE_PENDING_MISMATCH');
 return Object.freeze(snapshot(value));
}
function checkReceipt(response,witness,scope,actorAuthId,operation){
 envelope(response);const receipt=response.receipt;
 if(!keys(receipt,receiptKeys)||receipt.schema!=='DP_STAFF_SITE_RECEIPT_V1'||receipt.outcome!=='COMMITTED'
  ||!witnessIdentity(receipt,scope,actorAuthId)||receipt.operation!==operation||receipt.requestKey!==witness.requestKey
  ||receipt.inputHash!==witness.inputHash||!sha(receipt.inputHash)||!revision(receipt.revision))fail('STAFF_SITE_RECEIPT_MISMATCH');
 if(operation==='SAVE'){
  if(receipt.revision!==witness.expectedRevision+1||!uuid(receipt.eventId)||receipt.publicationSequence!==null||receipt.state!=='DRAFT')fail('STAFF_SITE_RECEIPT_MISMATCH');
 }else if(response.data!==null||receipt.revision!==witness.expectedRevision||receipt.eventId!==null
  ||typeof receipt.publicationSequence!=='string'||!/^[1-9][0-9]*$/.test(receipt.publicationSequence)
  ||receipt.state!==(operation==='PUBLISH'?'PUBLISHED':'WITHDRAWN'))fail('STAFF_SITE_RECEIPT_MISMATCH');
 return receipt;
}

export function createStaffScopeGuard(client,{onDenied=()=>{}}={}){
 let alive=true;
 const invalidate=()=>{if(alive){alive=false;onDenied();}};
 const active=()=>alive&&client.loggedIn;
 return {active,invalidate,adapter:Object.freeze({get loggedIn(){if(alive&&!client.loggedIn)invalidate();return active();},async request(path,options){
  if(!active()){invalidate();fail('STAFF_SITE_SCOPE_INACTIVE',401);}
  try{const value=await client.request(path,options);if(!active()){invalidate();fail('STAFF_SITE_SCOPE_INACTIVE',401);}return value;}
  catch(error){if(error.status===401||error.status===403&&error.retainStaffEditor!==true||!active())invalidate();throw error;}
 }})};
}

export function createStaffEditorContract({scope:selected,actorAuthId}){
 if(!uuid(actorAuthId)||!selected||!uuid(selected.approvalId))fail();
 const scope=Object.freeze({...selected,permissions:Object.freeze({...selected.permissions})});
 const requireScope=value=>assertSameStaffContext(value,scope);
 const readWitness=(raw,current)=>checkWitness(JSON.parse(raw),requireScope(current),actorAuthId);
 const publicationCommand=(current,witness,{reconcile=false}={})=>{
  requireScope(current);
  return {operation:reconcile?'RECONCILE_PUBLICATION':witness.operation,...staffScopeQuery(current),requestKey:witness.requestKey,
   ...(reconcile?{}:{expectedRevision:witness.expectedRevision,confirmed:true})};
 };
 const publicationContract=Object.freeze({
  canPublish:current=>Boolean(current&&requireScope(current).permissions.publish),
  storageKey:current=>staffPendingKey(requireScope(current),actorAuthId,'publication'),
  publicationQuery:current=>({...staffScopeQuery(requireScope(current)),publication:'1'}),
  retainPendingOnError:true,
  checkedWitness:(value,current,managementId)=>checkWitness(value,requireScope(current),actorAuthId,{publication:true,managementId}),
  async makeWitness(current,base){
   requireScope(current);const command=publicationCommand(current,base),inputHash=await staffCommandHash(command);
   return checkWitness({...identity(current,actorAuthId),...base,inputHash},current,actorAuthId,{publication:true,managementId:base.managementId});
  },
  command:publicationCommand,
  async checkedReceipt(response,witness,current){
   requireScope(current);checkWitness(witness,current,actorAuthId,{publication:true,managementId:witness.managementId});
   checkReceipt(response,witness,current,actorAuthId,witness.operation);
   if(await staffCommandHash(publicationCommand(current,witness))!==witness.inputHash)fail('STAFF_SITE_RECEIPT_MISMATCH');
  },
  verifyStoredWitness(raw,witness,current){
   const stored=checkWitness(JSON.parse(raw),requireScope(current),actorAuthId,{publication:true,managementId:witness.managementId});
   if(stableJson(stored)!==stableJson(witness))fail('STAFF_SITE_PENDING_MISMATCH');
  },
 });
 return Object.freeze({
  api:STAFF_SITE_API,publicationEnabled:true,publicationContract,createGuard:createStaffScopeGuard,
  readHint:()=>({hospitalId:scope.hospitalId,roomId:scope.roomId}),
  checkedContext:response=>requireScope(selectStaffContext(readStaffContexts(response,{actorPersonId:scope.actorPersonId,hint:scope}),scope)),
  scopeQuery:current=>staffScopeQuery(requireScope(current)),
  journalKey:current=>staffPendingKey(requireScope(current),actorAuthId),
  canEdit:current=>Boolean(current&&requireScope(current).permissions.edit),
  canPreviewSaved:({scope:current,draft,active,ready,dirty,busy,pending,journalFailed})=>Boolean(active&&ready&&!dirty&&!busy&&!pending&&!journalFailed
   &&current&&requireScope(current)&&draft?.id===scope.siteId&&draft.ownerId===scope.ownerPersonId&&draft.body.hospitalId===scope.hospitalId),
  parseWitness:readWitness,
  scopedDraft:(response,current)=>readStaffDraft(response,requireScope(current)),
  normalizeSave:normalizeStaffSave,requestHash:staffCommandHash,
  makeWitness(current,command,inputHash){return checkWitness({...identity(requireScope(current),actorAuthId),requestKey:command.requestKey,expectedRevision:command.expectedRevision,inputHash},current,actorAuthId);},
  reconcileSave:(current,pending)=>({operation:'RECONCILE_SAVE',...staffScopeQuery(requireScope(current)),requestKey:pending.requestKey}),
  async verifySave({response,scope:current,pending,draft}){
   requireScope(current);checkWitness(pending,current,actorAuthId);
   const receipt=checkReceipt(response,pending,current,actorAuthId,'SAVE');
   if(!draft||receipt.revision!==draft.revision)fail('STAFF_SITE_RECEIPT_MISMATCH');
   const command=normalizeStaffSave({...staffScopeQuery(current),requestKey:pending.requestKey,expectedRevision:pending.expectedRevision,content:draft.body.content});
   if(await staffCommandHash(command)!==pending.inputHash)fail('STAFF_SITE_RECEIPT_MISMATCH');
   return true;
  },
 });
}
