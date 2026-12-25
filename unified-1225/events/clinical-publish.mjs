const viewers=['HOSPITAL','VET','ENTERPRISE','STAFF'];
export function canPublishClinicalEvent({kind,member,organization,roomId,admin,editing}){
 if(kind!=='EVENT'||roomId||admin||editing)return false;
 if(organization)return organization.type==='HOSPITAL'&&organization.permissions?.includes('EVENTS_PUBLISH')&&organization.permissions.includes('EVENTS_CREATE');
 return member?.canCreatePersonal===true&&['VET','HOSPITAL','HOSPITAL_OWNER'].includes(member.kind);
}
export function clinicalAudience(){return [...viewers];}
export async function publishClinicalDraft(req,draft,makeKey){
 if(!draft?.id||!Number.isInteger(draft.version)||draft.kind!=='EVENT'||draft.roomId||draft.status!=='DRAFT'||!viewers.every(x=>draft.audience?.includes(x))||draft.audience?.length!==viewers.length)throw Error('공개 범위를 확인하지 못했습니다.');
 const payload={postId:draft.id,expectedVersion:draft.version};
 return req('board_submit',{...payload,requestId:makeKey(payload)});
}
