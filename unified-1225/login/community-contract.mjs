import {groupV2Spec} from './groups-v2.mjs?v=20261225';
import {networkMembershipPayload,workspaceMediaRequestSpec} from './network-workspace-contract.mjs?v=20261124-workspace2';
import {hospitalWorkMembershipPayload} from './hospital-work-contract.mjs?v=20261124-productivity2';
import {vetNetworkMembershipPayload} from './vet-network-contract.mjs?v=20261124-productivity2';
import {enterpriseSalesMembershipPayload} from './enterprise-sales-contract.mjs?v=20261124-productivity2';
import {productivityMembershipPayload} from './productivity-contract.mjs?v=20261124-productivity2';
import {expansionMembershipPayload} from './expansion-contract.mjs?v=20261124-productivity2';
import {businessMembershipPayload,enterpriseMediaRequestSpec} from './business-contract.mjs?v=20261124-expansion1';
// Explicit allowlist for the existing Cloudflare chat service. No caller can
// choose an origin, forward credentials elsewhere, or select a sender identity.
import {workspaceCommandPayload,safeExternalUrl} from './workspace-contract.mjs?v=20261124-community3';
import {extraMembershipPayload,engagementRequestSpec} from './community-extra-contract.mjs?v=20261124-community3';
import {trialRequestSpec} from './trial-contract.mjs?v=20261124-community3';
export const COMMUNITY_ORIGIN = 'https://drpet.kr';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const inputError = () => Object.assign(new Error('소모임 요청 내용을 확인해 주세요.'), {status:400,code:'COMMUNITY_INVALID_INPUT'});
function exact(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !keys.includes(key))) throw inputError();
}
function room(value) { if (!uuid.test(value ?? '')) throw inputError(); return value.toLowerCase(); }
function reason(value){if(typeof value!=='string'||!value.trim()||[...value.trim()].length>1000)throw inputError();return value.trim();}
function expiry(value){if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))throw inputError();return new Date(value).toISOString();}
export function communityMembershipPayload(operation, payload = {}) {
  if(!payload||typeof payload!=='object'||Array.isArray(payload))throw inputError();
  for(const validate of [hospitalWorkMembershipPayload,vetNetworkMembershipPayload,enterpriseSalesMembershipPayload,productivityMembershipPayload]){const result=validate(operation,payload);if(result!==undefined)return result;}
  const expansion=expansionMembershipPayload(operation,payload);if(expansion!==undefined)return expansion;
  const network=networkMembershipPayload(operation,payload);if(network!==undefined)return network;
  const business=businessMembershipPayload(operation,payload);if(business!==undefined)return business;
  const extra=extraMembershipPayload(operation,payload);if(extra!==undefined)return extra;
  if(operation==='commerce_overview'){exact(payload,[]);return {};}
  if(operation==='admin_commercial_overview'){exact(payload,['cursor']);return payload.cursor===undefined?{}:{cursor:room(payload.cursor)};}
  if(operation==='commercial_board'){exact(payload,['roomId']);return {roomId:room(payload.roomId)};}
  if (!uuid.test(payload.requestId ?? '')) throw inputError();
  if(operation==='decide_commercial'){
    exact(payload,['requestId','applicationId','decision','reason','expiresAt']);
    if(!['APPROVE','REJECT'].includes(payload.decision)||payload.decision==='REJECT'&&payload.expiresAt!==undefined)throw inputError();
    return {requestId:payload.requestId,applicationId:room(payload.applicationId),decision:payload.decision,reason:reason(payload.reason),...(payload.decision==='APPROVE'?{expiresAt:expiry(payload.expiresAt)}:{})};
  }
  if(operation==='grant_commercial'){
    exact(payload,['requestId','enterpriseId','kind','scope','roomId','reason','expiresAt']);
    if(!['GROUP_BUY','ADVERTISING','SPONSOR'].includes(payload.kind)||!['ROOM','PLATFORM'].includes(payload.scope)||['GROUP_BUY','SPONSOR'].includes(payload.kind)&&payload.scope!=='ROOM'||payload.scope==='PLATFORM'&&payload.roomId!==undefined)throw inputError();
    return {requestId:payload.requestId,enterpriseId:room(payload.enterpriseId),kind:payload.kind,scope:payload.scope,...(payload.scope==='ROOM'?{roomId:room(payload.roomId)}:{}),reason:reason(payload.reason),expiresAt:expiry(payload.expiresAt)};
  }
  if(operation==='revoke_commercial'){exact(payload,['requestId','grantId','reason']);return {requestId:payload.requestId,grantId:room(payload.grantId),reason:reason(payload.reason)};}
  if(operation==='create_contact_invitation'){exact(payload,['requestId']);return {requestId:payload.requestId};}
  if (operation === 'create_group') {
    exact(payload, ['requestId','name','description','roomKind','parentRoomId','organizationId']);
    if (typeof payload.name !== 'string' || (payload.description !== undefined && typeof payload.description !== 'string')) throw inputError();
    const name=payload.name.trim(), description=(payload.description ?? '').trim();
    if (!name || [...name].length>80 || [...description].length>500 || /[\u0000-\u001f\u007f]/u.test(name) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(description)) throw inputError();
    if(payload.roomKind!==undefined&&!['CLINICAL_COMMUNITY','ENTERPRISE_COMMUNITY','CLINICAL_ENTERPRISE_PAIR','STAFF_COMMUNITY'].includes(payload.roomKind))throw inputError();
    return {requestId:payload.requestId,name,description,...(payload.roomKind?{roomKind:payload.roomKind}:{}),...(payload.parentRoomId!==undefined?{parentRoomId:room(payload.parentRoomId)}:{}),...(payload.organizationId!==undefined?{organizationId:room(payload.organizationId)}:{})};
  }
  if(operation==='request_commercial'){
    exact(payload,['requestId','enterpriseId','kind','scope','roomId','title','description','destinationUrl']);
    if(!['GROUP_BUY','ADVERTISING','SPONSOR'].includes(payload.kind)||!['ROOM','PLATFORM'].includes(payload.scope)||['GROUP_BUY','SPONSOR'].includes(payload.kind)&&payload.scope!=='ROOM')throw inputError();
    if(payload.scope==='PLATFORM'&&payload.roomId!==undefined)throw inputError();
    if(typeof payload.title!=='string'||typeof payload.description!=='string')throw inputError();
    const title=payload.title.trim(),description=payload.description.trim();
    if(!title||[...title].length>120||!description||[...description].length>3000)throw inputError();
    if(payload.destinationUrl!==undefined&&(typeof payload.destinationUrl!=='string'||payload.destinationUrl.length>2048||payload.destinationUrl&&!safeExternalUrl(payload.destinationUrl)))throw inputError();
    return {requestId:payload.requestId,enterpriseId:room(payload.enterpriseId),kind:payload.kind,scope:payload.scope,...(payload.scope==='ROOM'?{roomId:room(payload.roomId)}:{}),title,description,...(payload.destinationUrl?{destinationUrl:payload.destinationUrl}:{})};
  }
  if(operation==='publish_commercial'){
    exact(payload,['requestId','grantId','title','description','destinationUrl']);
    if(typeof payload.title!=='string'||typeof payload.description!=='string')throw inputError();
    const title=payload.title.trim(),description=payload.description.trim();
    if(!title||[...title].length>120||!description||[...description].length>3000)throw inputError();
    if(payload.destinationUrl!==undefined&&(typeof payload.destinationUrl!=='string'||payload.destinationUrl.length>2048||payload.destinationUrl&&!safeExternalUrl(payload.destinationUrl)))throw inputError();
    return {requestId:payload.requestId,grantId:room(payload.grantId),title,description,...(payload.destinationUrl?{destinationUrl:payload.destinationUrl}:{})};
  }
  if (operation === 'accept_invitation') {
    exact(payload, ['requestId','inviteToken']);
    if (typeof payload.inviteToken !== 'string' || !/^[a-f0-9]{64}$/u.test(payload.inviteToken)) throw inputError();
    return {requestId:payload.requestId,inviteToken:payload.inviteToken};
  }
  if (['create_invitation','leave_group','archive_group'].includes(operation)) {
    exact(payload, ['requestId','roomId','admissionId']);
    return {requestId:payload.requestId,roomId:room(payload.roomId),admissionId:room(payload.admissionId)};
  }
  throw inputError();
}
import {marketplaceRequestSpec} from '../marketplace/market-contract.mjs';
export function communityRequestSpec(operation, payload = {}) {
  const groupSpec=groupV2Spec(operation,payload);if(groupSpec!==undefined)return groupSpec;
  const marketplace=marketplaceRequestSpec(operation,payload);if(marketplace!==undefined)return marketplace;
  const workspaceMedia=workspaceMediaRequestSpec(operation,payload);if(workspaceMedia!==undefined)return workspaceMedia;
  const enterpriseMedia=enterpriseMediaRequestSpec(operation,payload);if(enterpriseMedia!==undefined)return enterpriseMedia;
  const trial=trialRequestSpec(operation,payload);if(trial!==undefined)return trial;
  const extra=engagementRequestSpec(operation,payload);if(extra!==undefined)return extra;
  if (operation === 'bootstrap') { exact(payload, []); return {path:'/api/community/bootstrap',method:'GET'}; }
  if(operation==='room_list'){
    exact(payload,['before','q','filter']);const query=new URLSearchParams();
    if(payload.before!==undefined&&payload.before!==null){if(typeof payload.before!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(payload.before))throw inputError();let decoded;try{decoded=atob(payload.before.replace(/-/g,'+').replace(/_/g,'/'));}catch{throw inputError();}const match=/^(0|[1-9][0-9]*)\|([0-9a-f-]+)$/.exec(decoded);if(!match||!Number.isSafeInteger(Number(match[1]))||!uuid.test(match[2]))throw inputError();query.set('before',payload.before);}
    if(payload.q!==undefined){if(typeof payload.q!=='string'||[...payload.q.trim()].length>100)throw inputError();if(payload.q.trim())query.set('q',payload.q.trim());}
    if(payload.filter!==undefined){if(!['all','contacts','groups','unread'].includes(payload.filter))throw inputError();query.set('filter',payload.filter);}
    return {path:'/api/community/rooms'+(query.size?'?'+query:''),method:'GET'};
  }
  const admissionId=payload.admissionId;
  if(!uuid.test(admissionId??''))throw inputError();
  const scopeHeaders={'x-community-admission':admissionId};
  if(operation==='workspace'){
    exact(payload,['roomId','admissionId','section','before','itemId']);
    if(!['notices','events','polls','materials'].includes(payload.section))throw inputError();
    const query=new URLSearchParams({roomId:room(payload.roomId),section:payload.section});
    if(payload.before!==undefined&&payload.before!==null){if(!Number.isSafeInteger(Number(payload.before))||Number(payload.before)<1)throw inputError();query.set('before',String(payload.before));}
    if(payload.itemId!==undefined){if(payload.before!==undefined&&payload.before!==null)throw inputError();query.set('itemId',room(payload.itemId));}
    return {path:'/api/community/workspace?'+query,method:'GET',headers:scopeHeaders};
  }
  if(operation==='workspace_command'){
    exact(payload,['roomId','admissionId','requestId','operation','payload']);
    if(!uuid.test(payload.requestId||''))throw inputError();
    return {path:'/api/community/workspace',method:'POST',headers:scopeHeaders,json:{roomId:room(payload.roomId),requestId:payload.requestId,operation:payload.operation,payload:workspaceCommandPayload(payload.operation,payload.payload)}};
  }
  if (operation === 'list') {
    exact(payload, ['roomId','admissionId','before','around']);
    const query = new URLSearchParams({roomId:room(payload.roomId)});
    if (payload.before !== undefined && payload.before !== null) {
      if (!Number.isSafeInteger(Number(payload.before)) || Number(payload.before) < 1) throw inputError();
      query.set('before', String(payload.before));
    }
    if(payload.around!==undefined){if(payload.before!==undefined&&payload.before!==null)throw inputError();query.set('around',room(payload.around));}
    return {path:'/api/community/messages?'+query,method:'GET',headers:scopeHeaders};
  }
  if (operation === 'send') {
    exact(payload, ['roomId','admissionId','id','text','attachments','resourceRefs']);
    const attachments = payload.attachments ?? [],resourceRefs=payload.resourceRefs??[];
    if(!Array.isArray(resourceRefs)||resourceRefs.length>10)throw inputError();const shares=new Set();
    for(const ref of resourceRefs){exact(ref,['kind','shareId']);if(ref.kind!=='LIBRARY'||!uuid.test(ref.shareId||'')||shares.has(ref.shareId))throw inputError();shares.add(ref.shareId);}
    if (!uuid.test(payload.id ?? '') || typeof payload.text !== 'string' || [...payload.text].length > 1200 ||
        !Array.isArray(attachments) || attachments.length > 10 || attachments.some(id => !uuid.test(id)) ||
        new Set(attachments).size !== attachments.length || (!payload.text.trim() && !attachments.length && !resourceRefs.length)) throw inputError();
    return {path:'/api/community/messages',method:'POST',headers:scopeHeaders,json:{roomId:room(payload.roomId),id:payload.id,text:payload.text,attachments,...(resourceRefs.length?{resourceRefs}: {})}};
  }
  if (operation === 'upload') {
    exact(payload, ['roomId','admissionId','id','file']);
    const file = payload.file;
    if (!uuid.test(payload.id ?? '') || !(file instanceof Blob) || !file.size || file.size > 90*1024*1024) throw inputError();
    const type = file.type.split(';')[0].toLowerCase();
    const name = String(file.name || (type.startsWith('audio/')?'음성 메시지':'첨부 파일')).slice(0,180);
    return {path:'/api/community/media?'+new URLSearchParams({roomId:room(payload.roomId)}),method:'POST',body:file,
      headers:{...scopeHeaders,'content-type':file.type || 'application/octet-stream','x-media-id':payload.id,'x-media-bytes':String(file.size),'x-media-name':encodeURIComponent(name)}};
  }
  if (operation === 'download') {
    exact(payload, ['roomId','admissionId','id']);
    if (!uuid.test(payload.id ?? '')) throw inputError();
    return {path:'/api/community/media/'+payload.id+'?'+new URLSearchParams({roomId:room(payload.roomId)}),method:'GET',headers:scopeHeaders,blob:true};
  }
  throw inputError();
}
