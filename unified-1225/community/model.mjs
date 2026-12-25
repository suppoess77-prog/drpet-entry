// Only product data is persisted. This module never receives or stores credentials.
export const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function communityRoute(value) {
  const query=value instanceof URLSearchParams?value:new URL(value).searchParams;
  return {organizationId:query.getAll('organizationId').length===1&&UUID.test(query.get('organizationId')||'')?query.get('organizationId'):null,roomId:query.getAll('roomId').length===1&&UUID.test(query.get('roomId')||'')?query.get('roomId'):null,
    fromRoomId:query.getAll('fromRoomId').length===1&&UUID.test(query.get('fromRoomId')||'')?query.get('fromRoomId'):null,
    messageId:query.getAll('messageId').length===1&&UUID.test(query.get('messageId')||'')?query.get('messageId'):null,
    shareId:query.getAll('shareId').length===1&&UUID.test(query.get('shareId')||'')?query.get('shareId'):null};
}
export function communityLoginHref(value) {
  const route=communityRoute(value),query=new URLSearchParams({community:'1'});
  if(route.roomId){query.set('roomId',route.roomId);if(route.messageId)query.set('messageId',route.messageId);if(route.shareId)query.set('shareId',route.shareId);}if(route.fromRoomId)query.set('fromRoomId',route.fromRoomId);
  if(route.organizationId)query.set('organizationId',route.organizationId);const view=communityView(value);if(view)query.set('view',view);
  return '/unified-1225/login/?'+query;
}
export function communityView(value){const query=value instanceof URLSearchParams?value:new URL(value).searchParams;return query.getAll('view').length===1&&['contacts','groups','commerce','desk','notifications','bookmarks','services','orders','network','inquiries','benefits','operating-support'].includes(query.get('view'))?query.get('view'):null;}
export const ROOM_KINDS=['CLINICAL_COMMUNITY','ENTERPRISE_COMMUNITY','CLINICAL_ENTERPRISE_PAIR','REFERRAL_COMMUNITY','PLATFORM_SUPPORT_PAIR','MEMBER_PAIR','STAFF_COMMUNITY'];
export function roomLabel(room,actorKind){if(room.roomKind==='STAFF_COMMUNITY')return room.organizationId?'내부 업무방':'직원·동료 소모임';if(room.roomKind==='MEMBER_PAIR')return '회원 1:1 대화';if(room.roomKind==='PLATFORM_SUPPORT_PAIR')return '닥터펫 1:1 상담';if(room.roomKind==='REFERRAL_COMMUNITY')return '추천인 소모임';if(room.roomKind==='CLINICAL_ENTERPRISE_PAIR')return actorKind==='ENTERPRISE'?'병원·수의사 1:1':'기업 1:1';return room.parentRoomId?'지부·분과':room.roomKind==='ENTERPRISE_COMMUNITY'?'기업 소모임':'병원·수의사 소모임';}
export function roomTitle(room){return ['CLINICAL_ENTERPRISE_PAIR','MEMBER_PAIR'].includes(room.roomKind)&&room.counterpart?(room.counterpart.enterpriseName||room.counterpart.name||room.name):room.name;}
export const MAX_ATTACHMENTS = 10;
export const MAX_TEXT = 1200;
export const MIME_TYPES = new Set(['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/quicktime','video/webm','video/3gpp','audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/wav','application/pdf','text/plain','application/octet-stream','application/zip','application/msword','application/vnd.ms-excel','application/vnd.ms-powerpoint','application/x-hwp','application/haansofthwp','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation']);
export const fileMime = file => {
  const supplied = String(file?.type || '').split(';',1)[0].trim().toLowerCase();
  return MIME_TYPES.has(supplied) ? supplied : 'application/octet-stream';
};
export const fileLimit = type => (type.startsWith('video/') ? 90 : type.startsWith('audio/') ? 12 : 20) * 1024 * 1024;
export function fileIssue(file) {
  if (!file || !Number.isSafeInteger(file.size) || file.size <= 0) return '빈 파일은 첨부할 수 없습니다.';
  if (file.size > fileLimit(fileMime(file))) return `${file.name || '파일'}의 용량이 너무 큽니다. 사진·자료는 20MB, 음성은 12MB, 영상은 90MB까지 첨부할 수 있어요.`;
  return '';
}
export function parseBootstrap(value) {
  if (!UUID.test(value?.personId || '') || !Array.isArray(value?.rooms)) throw Error('소모임 정보를 확인하지 못했습니다.');
  const ids = new Set();
  const rooms = value.rooms.map(room => {
    if (!UUID.test(room?.roomId || '') || !UUID.test(room?.groupId || '') || !UUID.test(room?.admissionId || '') || ids.has(room.roomId) || !['OWNER','MODERATOR','MEMBER'].includes(room.role)) throw Error('소모임 정보를 확인하지 못했습니다.');
    ids.add(room.roomId);
    const counterpart=room.counterpart&&UUID.test(room.counterpart.personId||'')?{personId:room.counterpart.personId,name:typeof room.counterpart.name==='string'?room.counterpart.name.slice(0,100):'',enterpriseName:typeof room.counterpart.enterpriseName==='string'?room.counterpart.enterpriseName.slice(0,160):''}:null;
    return { roomId:room.roomId,groupId:room.groupId,admissionId:room.admissionId,historyFromMs:room.historyFromMs,name:typeof room.name==='string'&&room.name.trim()?room.name.slice(0,120):'소모임',description:typeof room.description==='string'?room.description.slice(0,1000):'',memberCount:Number.isSafeInteger(room.memberCount)?room.memberCount:null,role:room.role,canWrite:room.canWrite !== false,roomKind:ROOM_KINDS.includes(room.roomKind)?room.roomKind:null,organizationId:UUID.test(room.organizationId||'')?room.organizationId:null,parentRoomId:UUID.test(room.parentRoomId||'')?room.parentRoomId:null,counterpart,version:Number.isSafeInteger(room.version)&&room.version>0?room.version:1,photoAssetId:UUID.test(room.photoAssetId||'')?room.photoAssetId:null,photoShareId:UUID.test(room.photoShareId||'')?room.photoShareId:null,...(readRoomSummary(room.summary)?{summary:readRoomSummary(room.summary)}:{}) };
  });
  return {personId:value.personId,displayName:typeof value.displayName==='string'?value.displayName.slice(0,100):'',actorKind:['CLINICAL','ENTERPRISE','STAFF'].includes(value.actorKind)?value.actorKind:'UNCLASSIFIED',rooms,totalRooms:Number.isSafeInteger(value.totalRooms)&&value.totalRooms>=0?value.totalRooms:rooms.length,totalUnread:Number.isSafeInteger(value.totalUnread)&&value.totalUnread>=0?value.totalUnread:0,nextBefore:typeof value.nextBefore==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(value.nextBefore)?value.nextBefore:null};
}
function readRoomSummary(value){
  if(!value||!Number.isSafeInteger(value.activityAt)||value.activityAt<0||!Number.isSafeInteger(value.unreadCount)||value.unreadCount<0)return null;
  const m=value.lastMessage,lastMessage=m&&UUID.test(m.id||'')&&Number.isSafeInteger(m.seq)&&m.seq>0&&typeof m.text==='string'?{id:m.id,seq:m.seq,text:m.text.slice(0,1200),createdAt:m.createdAt,attachmentCount:Number.isSafeInteger(m.attachmentCount)&&m.attachmentCount>=0?Math.min(m.attachmentCount,20):0}:null;
  return {activityAt:value.activityAt,unreadCount:value.unreadCount,lastMessage};
}
function resourceIds(value){
  if(!Array.isArray(value))return [];
  const seen=new Set();return value.filter(r=>r?.kind==='LIBRARY'&&UUID.test(r.shareId||'')&&!seen.has(r.shareId)&&seen.add(r.shareId)).slice(0,10).map(r=>({kind:'LIBRARY',shareId:r.shareId}));
}
function readResourceRefs(value){
  const safe=resourceIds(value);return safe.map(ref=>{const r=value.find(r=>r.shareId===ref.shareId);if(r.available===false||!UUID.test(r.assetId||'')||typeof r.name!=='string'||!Number.isSafeInteger(r.size)||r.size<1)return {...ref,available:false};return {...ref,assetId:r.assetId,name:r.name.slice(0,180),type:typeof r.type==='string'?r.type.slice(0,160):'application/octet-stream',size:r.size,available:true};});
}
function readReceipt(value){return value&&Number.isSafeInteger(value.readCount)&&Number.isSafeInteger(value.recipientCount)&&value.readCount>=0&&value.recipientCount>=value.readCount?{readCount:value.readCount,recipientCount:value.recipientCount}:null;}
export function sameScope(a,b) {
  return !!a && !!b && a.personId === b.personId && a.roomId === b.roomId && a.admissionId === b.admissionId && a.generation === b.generation;
}
export function readMessages(value,scope) {
  if(value?.personId!==scope.personId||value?.roomId!==scope.roomId||value?.admissionId!==scope.admissionId||!Array.isArray(value.messages))throw Error('현재 소모임의 대화를 확인하지 못했습니다.');
  return value.messages.filter(row=>UUID.test(row?.id||'')&&Number.isSafeInteger(row.seq)&&UUID.test(row.personId||'')&&typeof row.text==='string'&&Array.isArray(row.attachments)).map(row=>({
    ...row,resourceRefs:readResourceRefs(row.resourceRefs),receipt:readReceipt(row.receipt),senderName:typeof row.senderName==='string'?row.senderName.slice(0,100):'소모임 회원',
    attachments:row.attachments.filter(a=>UUID.test(a?.id||'')&&typeof a.type==='string'&&typeof a.name==='string'&&Number.isSafeInteger(a.size)&&a.size>0),
  }));
}
export const sizeLabel = size => size >= 1024*1024 ? `${(size/(1024*1024)).toFixed(1)} MB` : `${Math.max(1,Math.round(size/1024))} KB`;
export function createScopedStore(storage) {
  const key=(kind,scope)=>{
    const {personId,roomId,admissionId}=scope||{};
    if(![personId,roomId,admissionId].every(value=>UUID.test(value||'')))throw Error('INVALID_LOCAL_SCOPE');
    return `doctorpet.community.${kind}.v1:${personId}:${roomId}:${admissionId}`;
  };
  const get=(name,fallback)=>{try{return JSON.parse(storage.getItem(name)||'null')??fallback;}catch{return fallback;}};
  const put=(name,value)=>{try{storage.setItem(name,JSON.stringify(value));return true;}catch{return false;}};
  return {
    draft(scope){const value=get(key('draft',scope),'');return typeof value==='string'?value.slice(0,6000):'';},
    saveDraft(scope,text){return put(key('draft',scope),text.slice(0,6000));},
    clear(scope){try{storage.removeItem(key('draft',scope));storage.removeItem(key('outbox',scope));}catch{}},
    outbox(scope){
      const {personId,roomId,admissionId}=scope;
      const rows=get(key('outbox',scope),[]);
      if(!Array.isArray(rows))return [];
      return rows.filter(r=>UUID.test(r?.id||'')&&r.personId===personId&&r.roomId===roomId&&r.admissionId===admissionId&&typeof r.text==='string'&&Array.isArray(r.files)).slice(-20).map(r=>({
        id:r.id,personId,roomId,admissionId,text:r.text.slice(0,6000),createdAt:Number.isFinite(r.createdAt)?r.createdAt:Date.now(),
        files:r.files.filter(f=>UUID.test(f?.id||'')&&typeof f.name==='string'&&typeof f.type==='string'&&Number.isSafeInteger(f.size)).slice(0,MAX_ATTACHMENTS).map(f=>({id:f.id,name:f.name.slice(0,240),type:f.type,size:f.size,uploaded:f.uploaded===true})),
        resourceRefs:resourceIds(r.resourceRefs),status:'failed',error:'전송 결과를 확인한 뒤 다시 보내 주세요.',
      }));
    },
    saveOutbox(scope,rows){return put(key('outbox',scope),rows.slice(-20).map(row=>({
      id:row.id,personId:scope.personId,roomId:scope.roomId,admissionId:scope.admissionId,text:row.text,createdAt:row.createdAt,
      resourceRefs:resourceIds(row.resourceRefs),files:row.files.map(f=>({id:f.id,name:f.name,type:f.type,size:f.size,uploaded:f.uploaded===true})),
    })));},
  };
}
