// Private UI review helper for PUBLIC /login/, not 032. No mutations or UI replacement.
// Call only for the enterprise choice after the existing account status is resolved.
// The existing operating client obtains its session normally; no caller-supplied company is authoritative.
const uuid = x => typeof x === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(x);
const enterpriseServices=Object.freeze({
  'business:LISTING':{path:'/unified-1225/enterprise-site/',permission:'PROFILE_EDIT'},
  'business:products':{path:'/unified-1225/enterprise-business/',view:'products',permission:'PRODUCTS_EDIT'},
  'business:PRODUCT':{path:'/unified-1225/enterprise-business/',view:'products',permission:'PRODUCTS_EDIT'},
  'business:SERVICE':{path:'/unified-1225/enterprise-business/',view:'products',permission:'PRODUCTS_EDIT'},
  enterpriseCampaignEdit:{path:'/unified-1225/enterprise-business/',view:'campaigns',permission:'CAMPAIGNS_EDIT'},
  enterpriseCampaignApplications:{path:'/unified-1225/enterprise-business/',view:'applications',permission:'CAMPAIGNS_EDIT'},
  enterpriseBenefitsView:{path:'/unified-1225/enterprise-business/',view:'benefits',permission:'TEAM_VIEW'},
  enterpriseSupportView:{path:'/unified-1225/support-center/',view:'enterprise',permission:'TEAM_VIEW'},
  enterpriseProducts:{path:'/unified-1225/enterprise-business/',view:'products',permission:'PRODUCTS_EDIT'},
});
export const enterpriseServicePageEnabled=page=>Object.hasOwn(enterpriseServices,page);

// Room IDs, organization IDs and enterprise IDs belong to different records.
// Resolve their current relationship through the existing authenticated APIs.
export async function resolveEnterpriseServiceDestination({page,room,client,isCurrent}={}){
  if(!enterpriseServicePageEnabled(page))return {state:'NOT_HANDLED'};
  if(typeof isCurrent!=='function'||!isCurrent()||client?.signedIn!==true)return {state:'SIGN_IN'};
  if(room?.kind!=='enterprise'||!uuid(room.roomId)||!uuid(room.organizationId)||!uuid(room.personId)
    ||typeof client.status!=='function'||typeof client.communityMembership!=='function')return {state:'NOT_ADMITTED'};
  const active=()=>isCurrent()&&client.signedIn===true;
  try{
    const status=await client.status();
    if(!active())return {state:'SIGN_IN'};
    if(status?.emailVerified!==true||status.personStatus!=='ACTIVE'||status.membershipState!=='ACTIVE'
      ||status.personId!==room.personId||!Array.isArray(status.rooms))return {state:'NOT_ADMITTED'};
    const rooms=status.rooms.filter(item=>item?.id===room.roomId);
    if(rooms.length!==1||rooms[0].room_type!=='ENTERPRISE_PRIVATE'||rooms[0].organization_id!==room.organizationId
      ||typeof rooms[0].membership_role!=='string'||!rooms[0].membership_role.trim())return {state:'NOT_ADMITTED'};
    const context=await client.communityMembership('org_context',{});
    if(!active())return {state:'SIGN_IN'};
    if(context?.personId!==status.personId||!Array.isArray(context.organizations))return {state:'NOT_ADMITTED'};
    const organizations=context.organizations.filter(item=>item?.organizationId===room.organizationId);
    const service=enterpriseServices[page],organization=organizations[0];
    if(organizations.length!==1||organization.type!=='ENTERPRISE'||!uuid(organization.enterpriseId)
      ||!Array.isArray(organization.permissions)||!organization.permissions.includes('TEAM_VIEW')
      ||!organization.permissions.includes(service.permission))return {state:'NOT_ADMITTED'};
    const query=new URLSearchParams({enterpriseId:organization.enterpriseId.toLowerCase()});
    if(service.view)query.set('view',service.view);
    return {state:'READY',href:service.path+'?'+query};
  }catch(error){return {state:(error?.status===401 && error.authRequired !== false)?'SIGN_IN':'NOT_ADMITTED'};}
}

export async function resolvePublicEnterpriseDestination({status, requestedRoomId = null, client, isCurrent} = {}) {
  if (typeof isCurrent !== 'function' || !isCurrent() || client?.signedIn !== true) return {state:'SIGN_IN'};
  if (status?.emailVerified !== true || status?.personStatus !== 'ACTIVE' || status?.membershipState !== 'ACTIVE'
      || !Array.isArray(status.rooms)) return {state:'NOT_ADMITTED'};
  const rooms = status.rooms.filter(r => r?.room_type === 'ENTERPRISE_PRIVATE');
  if (rooms.some(r => !uuid(r.id) || !uuid(r.organization_id)) || new Set(rooms.map(r => r.id)).size !== rooms.length)
    return {state:'NOT_ADMITTED'};
  if (requestedRoomId !== null && !uuid(requestedRoomId)) return {state:'NOT_ADMITTED'};
  if (requestedRoomId === null && rooms.length > 1) return {state:'CHOOSE_EXISTING_ROOM'};
  const selected = requestedRoomId === null ? rooms[0] : rooms.find(r => r.id === requestedRoomId);
  if (!selected || typeof client.enterpriseRoom !== 'function') return {state:'NOT_ADMITTED'};
  try {
    const r = await client.enterpriseRoom(selected.id);
    if (!isCurrent() || client.signedIn !== true) return {state:'SIGN_IN'};
    if (r?.id !== selected.id || r.room_type !== selected.room_type || r.organization_id !== selected.organization_id)
      return {state:'NOT_ADMITTED'};
    if(typeof r.name!=='string'||!r.name.trim()||typeof r.membership_role!=='string'||!r.membership_role.trim())return {state:'NOT_ADMITTED'};
    const team = Array.isArray(r.teamMembers) && r.teamMembers.length<=100 && r.teamMembers.every(m=>m && (m.displayName===null||typeof m.displayName==='string')&&typeof m.role==='string'&&(m.joinedAt===null||typeof m.joinedAt==='string'))
      ? Object.freeze(r.teamMembers.map(m=>Object.freeze({displayName:m.displayName,role:m.role,joinedAt:m.joinedAt}))) : null;
    const raw = r.campaignRead?.status==='READY' ? r.campaignRead.rows : null;
    const campaigns = Array.isArray(raw)&&raw.length<=50&&raw.every(c=>c && uuid(c.id)&&typeof c.title==='string'&&c.title.trim()&&typeof c.state==='string'&&typeof c.updatedAt==='string')
      ? Object.freeze(raw.map(c=>Object.freeze({title:c.title,state:c.state,updatedAt:c.updatedAt}))) : null;
    return {state:'READY', roomId:selected.id, overview:Object.freeze({name:r.name,memberRole:r.membership_role,team,campaigns})};
  } catch {
    return {state:'NOT_ADMITTED'};
  }
}
