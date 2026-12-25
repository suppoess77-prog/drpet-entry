import {safeExternalUrl} from './workspace-contract.mjs?v=20261124-community3';
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail=()=>{throw Object.assign(Error('요청 내용을 확인해 주세요.'),{status:400,code:'COMMUNITY_INVALID_INPUT'});};
const exact=(v,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!keys.includes(k)))fail();};
const uuid=v=>{if(!UUID.test(v||''))fail();return v.toLowerCase();};
const text=(v,max,optional=false)=>{if(optional&&v===undefined)return undefined;if(typeof v!=='string'||!v.trim()||[...v.trim()].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v))fail();return v.trim();};
const choice=(v,values)=>{if(!values.includes(v))fail();return v;};
const scope=v=>v.roomId!==undefined?{roomId:uuid(v.roomId),admissionId:uuid(v.admissionId)}:v.admissionId===undefined?{}:fail();
const cursor=v=>v.cursor!==undefined?{cursor:uuid(v.cursor)}:{};
const request=v=>({requestId:uuid(v.requestId)});
const optionalText=(value,max)=>{if(value===undefined||value==='')return undefined;return text(value,max);};
const states=['OPEN','IN_PROGRESS','RESOLVED','CLOSED'];
export function extraMembershipPayload(operation,p={}){
  if(operation==='enterprise_profile'){exact(p,['enterpriseId']);return {enterpriseId:uuid(p.enterpriseId)};}
  if(operation==='enterprise_profile_save'){
    exact(p,['requestId','enterpriseId','displayName','summary','products','websiteUrl','contactUrl']);
    if(typeof p.summary!=='string'||[...p.summary].length>2000||typeof p.products!=='string'||[...p.products].length>2000)fail();
    const output={...request(p),enterpriseId:uuid(p.enterpriseId),displayName:text(p.displayName,120),summary:p.summary.trim(),products:p.products.trim()};
    for(const key of ['websiteUrl','contactUrl'])if(p[key]!==undefined){if(typeof p[key]!=='string'||p[key].length>2048||p[key]&&!safeExternalUrl(p[key]))fail();output[key]=p[key];}return output;
  }
  if(operation==='enterprise_profile_publish'){exact(p,['requestId','enterpriseId','publish','expectedVersion']);if(typeof p.publish!=='boolean'||!Number.isSafeInteger(p.expectedVersion)||p.expectedVersion<1||p.expectedVersion>1e9)fail();return {...request(p),enterpriseId:uuid(p.enterpriseId),publish:p.publish,expectedVersion:p.expectedVersion};}
  if(operation==='create_trial_invitation'){exact(p,['requestId','targetKind','roomId','admissionId']);const targetKind=choice(p.targetKind,['GROUP','CONTACT']);if(targetKind==='CONTACT'&&(p.roomId!==undefined||p.admissionId!==undefined))fail();return {...request(p),targetKind,...(targetKind==='GROUP'?{roomId:uuid(p.roomId),admissionId:uuid(p.admissionId)}:{})};}
  if(operation==='trial_sessions'){exact(p,['roomId','admissionId']);return scope(p);}
  if(operation==='authorize_trial_host'){exact(p,['sessionId']);return {sessionId:uuid(p.sessionId)};}
  if(operation==='claim_trial_invitation'){exact(p,['requestId','guestToken']);if(typeof p.guestToken!=='string'||!/^[a-f0-9]{64}$/.test(p.guestToken))fail();return {...request(p),guestToken:p.guestToken};}
  if(operation==='revoke_trial_session'){exact(p,['requestId','sessionId','reason']);return {...request(p),sessionId:uuid(p.sessionId),reason:text(p.reason,1000)};}
  if(operation==='group_roster'){exact(p,['roomId','admissionId','cursor']);return {roomId:uuid(p.roomId),admissionId:uuid(p.admissionId),...cursor(p)};}
  if(operation==='manage_member'){exact(p,['requestId','roomId','admissionId','targetPersonId','action','reason']);return {...request(p),roomId:uuid(p.roomId),admissionId:uuid(p.admissionId),targetPersonId:uuid(p.targetPersonId),action:choice(p.action,['PROMOTE','DEMOTE','REMOVE','UNBLOCK','TRANSFER']),reason:text(p.reason,1000)};}
  if(operation==='invitation_list'){exact(p,['roomId','admissionId']);return scope(p);}
  if(operation==='revoke_invitation'){exact(p,['requestId','invitationId','roomId','admissionId']);return {...request(p),invitationId:uuid(p.invitationId),...scope(p)};}
  if(operation==='service_request'){
    exact(p,['requestId','kind','title','body','roomId','admissionId','enterpriseId']);
    return {...request(p),kind:choice(p.kind,['WEBSITE','INFLUENCER','SUPPORT','FEEDBACK']),title:text(p.title,120),body:text(p.body,5000),...scope(p),...(p.enterpriseId!==undefined?{enterpriseId:uuid(p.enterpriseId)}:{})};
  }
  if(operation==='service_list'){exact(p,['roomId','admissionId','cursor']);return {...scope(p),...cursor(p)};}
  if(['service_detail','admin_service_detail'].includes(operation)){exact(p,['ticketId']);return {ticketId:uuid(p.ticketId)};}
  if(operation==='admin_service_list'){exact(p,['cursor','status']);return {...cursor(p),...(p.status!==undefined?{status:choice(p.status,states)}:{})};}
  if(['service_reply','admin_service_reply'].includes(operation)){exact(p,operation==='service_reply'?['requestId','ticketId','body']:['requestId','ticketId','body','status']);return {...request(p),ticketId:uuid(p.ticketId),body:text(p.body,5000),...(p.status!==undefined?{status:choice(p.status,states)}:{})};}
  if(operation==='admin_service_update'){exact(p,['requestId','ticketId','status','reason']);return {...request(p),ticketId:uuid(p.ticketId),status:choice(p.status,states),reason:text(p.reason,1000)};}
  if(operation==='admin_community_overview'){exact(p,['section','cursor']);return {section:choice(p.section,['SUMMARY','MEMBERS','GROUPS','NETWORK','REVENUE']),...cursor(p)};}
  if(operation==='admin_group_roster'){exact(p,['roomId','cursor']);return {roomId:uuid(p.roomId),...cursor(p)};}
  if(operation==='order_request'){exact(p,['requestId','roomId','cardId','quantity','notes']);if(!Number.isSafeInteger(p.quantity)||p.quantity<1||p.quantity>10000)fail();const notes=optionalText(p.notes,1000);return {...request(p),roomId:uuid(p.roomId),cardId:uuid(p.cardId),quantity:p.quantity,...(notes?{notes}:{})};}
  if(operation==='order_list'){exact(p,['roomId','cursor']);return {...(p.roomId!==undefined?{roomId:uuid(p.roomId)}:{}),...cursor(p)};}
  if(operation==='order_update'){exact(p,['requestId','orderId','status','reason']);const note=optionalText(p.reason,1000);return {...request(p),orderId:uuid(p.orderId),status:choice(p.status,['CONFIRMED','DECLINED','CANCELLED']),...(note?{reason:note}:{})};}
  if(operation==='admin_revenue_record'){
    exact(p,['requestId','enterpriseId','amountKrw','receivedOn','reference','kind','roomId','note']);if(!Number.isSafeInteger(p.amountKrw)||p.amountKrw<1||p.amountKrw>1e12||typeof p.receivedOn!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.receivedOn))fail();
    const note=optionalText(p.note,1000);return {...request(p),enterpriseId:uuid(p.enterpriseId),amountKrw:p.amountKrw,receivedOn:p.receivedOn,reference:text(p.reference,120),kind:choice(p.kind,['GROUP_BUY','ADVERTISING','SPONSOR']),...(p.roomId!==undefined?{roomId:uuid(p.roomId)}:{}),...(note?{note}:{})};
  }
  if(operation==='admin_revenue_void'){exact(p,['requestId','recordId','reason']);return {...request(p),recordId:uuid(p.recordId),reason:text(p.reason,1000)};}
  return undefined;
}
export function engagementRequestSpec(operation,p={}){
  if(operation==='analytics'){
    exact(p,['from','to','format']);const q=new URLSearchParams();
    for(const key of ['from','to'])if(p[key]!==undefined){if(typeof p[key]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p[key]))fail();q.set(key,p[key]);}
    const format=p.format===undefined?'json':choice(p.format,['json','csv']);q.set('format',format);return {path:'/api/community/analytics?'+q,method:'GET',...(format==='csv'?{blob:true}:{})};
  }
  if(operation==='engagement'){
    exact(p,['section','roomId','q','kind','before']);choice(p.section,['notifications','search','bookmarks','agenda']);const q=new URLSearchParams({section:p.section});
    if(p.roomId!==undefined)q.set('roomId',uuid(p.roomId));if(p.kind!==undefined)q.set('kind',choice(p.kind,['MESSAGE','MATERIAL','EVENT','NOTICE','POLL']));
    if(p.section==='search'){const query=text(p.q,100);if([...query].length<2)fail();q.set('q',query);}else if(p.q!==undefined)fail();
    if(p.before!==undefined&&p.before!==null){if(typeof p.before!=='string'||!p.before||p.before.length>2048||/[\u0000-\u0020]/u.test(p.before))fail();q.set('before',p.before);}
    return {path:'/api/community/engagement?'+q,method:'GET'};
  }
  if(operation==='engagement_command'){
    exact(p,['requestId','operation','payload']);const v=p.payload,base={roomId:uuid(v?.roomId),admissionId:uuid(v?.admissionId)};let payload;
    if(p.operation==='mark_read'){exact(v,['roomId','admissionId','kind','throughSeq']);if(!Number.isSafeInteger(v.throughSeq)||v.throughSeq<1)fail();payload={...base,kind:choice(v.kind,['MESSAGE','NOTICE','EVENT','POLL']),throughSeq:v.throughSeq};}
    else if(p.operation==='bookmark_set'){exact(v,['roomId','admissionId','kind','itemId','saved']);if(typeof v.saved!=='boolean')fail();payload={...base,kind:choice(v.kind,['MESSAGE','MATERIAL','EVENT','NOTICE','POLL']),itemId:uuid(v.itemId),saved:v.saved};}
    else if(p.operation==='ad_event'){exact(v,['roomId','admissionId','cardId','event']);payload={...base,cardId:uuid(v.cardId),event:choice(v.event,['IMPRESSION','CLICK'])};}
    else fail();
    return {path:'/api/community/engagement',method:'POST',json:{...request(p),operation:p.operation,payload}};
  }
  return undefined;
}
