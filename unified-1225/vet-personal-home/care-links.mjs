const ownerCareViews=Object.freeze({
 '6ebfb454-9b1d-4aa4-84f2-37f187067752':'25si-care',
 'cb6813a6-6fed-4e9c-82c5-083455ddb60f':'ezi-care',
});
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function clinicCareLinks(status){
 if(status?.personStatus!=='ACTIVE'||status.membershipState!=='ACTIVE'||status.emailVerified!==true||!Array.isArray(status.rooms)||
    !status.rooms.some(r=>r.room_type==='VET_PRIVATE'&&r.membership_role==='OWNER'&&uuid.test(r.id)))return [];
 const s=new Set(),rows=[];
 for(const r of status.rooms){
  if(r.room_type!=='HOSPITAL_PRIVATE'||r.membership_role!=='OWNER'||!uuid.test(r.id)||s.has(r.id)||typeof r.name!=='string'||!r.name.trim())continue;
  s.add(r.id);
  const view=ownerCareViews[r.id];
  rows.push({roomId:r.id,name:r.name,href:view?'/unified-1225/login/?view='+view:'/unified-1225/login/?role=HOSPITAL_OWNER&roomId='+encodeURIComponent(r.id),direct:Boolean(view)});
 }
 return rows;
}
