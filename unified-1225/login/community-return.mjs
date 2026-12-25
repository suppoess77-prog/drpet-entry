import {selectRoomEntry} from './room-entry-selection.mjs?v=20261122-role-entry';
import {careServiceRoute} from '../operating-rooms/pinned-care-service.mjs?v=20261130-owner-nav2';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// A fixed same-origin destination; no arbitrary return URL is accepted.
export function communityReturnPath(search, status) {
  const query = new URLSearchParams(search);
  if (query.get('community') !== '1' || status?.emailVerified !== true ||
      status.personStatus !== 'ACTIVE' || status.membershipState !== 'ACTIVE') return null;
  if(query.getAll('view').length===1&&query.get('view')==='demand'){
    const role=query.getAll('role').length===1&&['hospital','vet','enterprise'].includes(query.get('role'))?query.get('role'):null;
    const next=new URLSearchParams();
    if(query.get('mode')==='admin')next.set('mode','admin');else if(role){next.set('role',role);const room=query.get('room');if(query.getAll('room').length===1&&uuid.test(room||''))next.set('room',room);}
    return '/unified-1225/demand/'+(next.size?'?'+next:'');
  }
  if(query.getAll('view').length===1&&query.get('view')==='trial')return '/unified-1225/community/try/';
  if(query.getAll('view').length===1&&query.get('view')==='marketplace'){
    const src=query.getAll('fromRoomId');
    return '/unified-1225/marketplace/'+(src.length===1&&uuid.test(src[0])?'?'+new URLSearchParams({fromRoomId:src[0].toLowerCase()}):'');
  }

  if(query.getAll('view').length===1&&query.get('view')==='clinic-staff-site'){
    const next=new URLSearchParams();
    for(const key of ['hospitalId','roomId','approvalId'])if(query.has(key)){
      if(query.getAll(key).length!==1||!uuid.test(query.get(key)||''))return null;
      next.set(key,query.get(key).toLowerCase());
    }
    if(next.size!==0&&(!next.has('hospitalId')||!next.has('roomId')))return null;
    return '/unified-1225/clinic-staff-site/'+(next.size?'?'+next:'');
  }
  if(query.getAll('view').length===1&&query.get('view')==='guardian-care'){
    const next=new URLSearchParams(),view=query.get('careView');
    if(query.getAll('careView').length===1&&['health','requests'].includes(view))next.set('view',view);
    for(const key of ['hospitalId','roomId'])if(query.has(key)){
      if(query.getAll(key).length!==1||!uuid.test(query.get(key)||''))return null;
      next.set(key,query.get(key).toLowerCase());
    }
    return '/unified-1225/guardian-care/'+(next.size?'?'+next:'');
  }
  if(query.getAll('view').length===1&&query.get('view')==='enterprise-site'){
    const enterpriseId=query.get('enterpriseId');
    if(query.has('enterpriseId')&&(query.getAll('enterpriseId').length!==1||!uuid.test(enterpriseId||'')))return null;
    return '/unified-1225/enterprise-site/'+(enterpriseId?'?'+new URLSearchParams({enterpriseId:enterpriseId.toLowerCase()}):'');
  }
  if(query.getAll('view').length===1&&['hospital-work','vet-network','enterprise-sales','work-hub'].includes(query.get('view'))){
    const target=query.get('view'),options={
      'hospital-work':['workView',['tasks','notes','demands'],['hospitalId','taskId','noteId','demandId']],
      'vet-network':['vetView',['questions','directory','associations','admin'],['postId','personId','associationId']],
      'enterprise-sales':['salesView',['activities','metrics','demand'],['enterpriseId','activityId','contactId']],
      'work-hub':['hubView',['today','notifications','search','saved','assistant'],[]],
    },[viewKey,views,ids]=options[target],next=new URLSearchParams();
    if(query.getAll(viewKey).length===1&&views.includes(query.get(viewKey)))next.set('view',query.get(viewKey));
    for(const key of ids)if(query.getAll(key).length===1&&uuid.test(query.get(key)||''))next.set(key,query.get(key).toLowerCase());
    return '/'+target+'/'+(next.size?'?'+next:'');
  }
  if(query.getAll('view').length===1&&['events','jobs','organization','support-center'].includes(query.get('view'))){
    const view=query.get('view'),next=new URLSearchParams();
    for(const key of ['postId','roomId','organizationId','supportId','enterpriseId','hospitalId'])if(query.getAll(key).length===1&&uuid.test(query.get(key)||''))next.set(key,query.get(key).toLowerCase());
    if(query.getAll('admin').length===1&&query.get('admin')==='1')next.set('admin','1');
    if(view==='jobs'&&next.has('postId')&&!next.has('roomId')&&!next.has('admin')&&query.getAll('careerApply').length===1&&query.get('careerApply')==='1')next.set('public','1');
    if(view==='support-center'&&query.getAll('supportView').length===1&&['requests','create','enterprise','admin'].includes(query.get('supportView')))next.set('view',query.get('supportView'));
    if(view==='support-center'&&next.get('view')==='create'&&query.getAll('programType').length===1&&query.get('programType')==='PRODUCT_DEMO')next.set('programType','PRODUCT_DEMO');
    return '/'+view+'/'+(next.size?'?'+next:'');
  }
  if(query.getAll('view').length===1&&query.get('view')==='network-workspace'){
    const next=new URLSearchParams(),view=query.get('workspaceView');
    if(query.getAll('workspaceView').length===1&&['card','saved','crm','files','cases'].includes(view))next.set('view',view);
    for(const key of ['enterpriseId','roomId','assetId','contactId','caseId'])if(query.getAll(key).length===1&&uuid.test(query.get(key)||''))next.set(key,query.get(key).toLowerCase());
    if(query.getAll('cardSlug').length===1&&/^[a-f0-9]{24}$/.test(query.get('cardSlug')||''))next.set('cardSlug',query.get('cardSlug'));
    return '/unified-1225/network-workspace/'+(next.size?'?'+next:'');
  }
  if(query.getAll('view').length===1&&query.get('view')==='enterprise-business'){
    const next=new URLSearchParams();
    for(const key of ['enterpriseId','productId','campaignId'])if(query.getAll(key).length===1&&uuid.test(query.get(key)||''))next.set(key,query.get(key).toLowerCase());
    if(query.getAll('inquiryKind').length===1&&['PRODUCT','QUOTE','CAMPAIGN','AFTER_SALES','ORDER','SAMPLE','DEMO'].includes(query.get('inquiryKind')))next.set('inquiryKind',query.get('inquiryKind'));
    if(query.getAll('businessView').length===1&&['inquiries','applications','favorites','products','campaigns','benefits'].includes(query.get('businessView')))next.set('view',query.get('businessView'));
    return '/unified-1225/enterprise-business/'+(next.size?'?'+next:'');
  }
  const destination = new URLSearchParams();
  for (const key of ['roomId','fromRoomId','organizationId']) {
    const value = query.get(key);
    if (query.getAll(key).length===1&&uuid.test(value ?? '')) destination.set(key,value.toLowerCase());
  }
  if(destination.has('roomId'))for(const key of ['messageId','shareId'])if(query.getAll(key).length===1&&uuid.test(query.get(key)||''))destination.set(key,query.get(key).toLowerCase());
  if(query.getAll('view').length===1&&['contacts','groups','commerce','desk','notifications','bookmarks','services','orders','network','inquiries','benefits','operating-support'].includes(query.get('view')))destination.set('view',query.get('view'));
  return '/unified-1225/community/' + (destination.size ? '?'+destination : '');
}

// A signed-in return link can rejoin a verified owner's shell. Shared services
// still use their normal membership checks for the requested content.
export function ownerServiceReturn(search,status,path,historyRoute,origin){
  if(!path||status?.personStatus!=='ACTIVE'||status.membershipState!=='ACTIVE'||!Array.isArray(status.rooms))return null;
  const params=new URLSearchParams(search),role=params.get('role'),from=params.getAll('fromRoomId');
  if(path.startsWith('/unified-1225/jobs/?')&&new URLSearchParams(path.split('?')[1]).get('public')==='1')return null;
  if((role&&role!=='HOSPITAL_OWNER')||from.length>1||(from.length&&!uuid.test(from[0])))return null;
  const entry=selectRoomEntry({rooms:status.rooms,requestedRole:role,requestedRoomId:from[0],historyRoute});
  if(entry.status!=='open')return null;
  const room=status.rooms.find(room=>room.id===entry.roomId);
  if(room.room_type!=='HOSPITAL_PRIVATE'||room.membership_role!=='OWNER')return null;
  const service=careServiceRoute(path,origin,room.id);
  return service?{roomId:room.id,page:'pinnedService',path:service}:null;
}
