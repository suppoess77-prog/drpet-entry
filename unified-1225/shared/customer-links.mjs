// Accept already issued links, but create new shares only for verified drpet.kr routes.
// Only for validation of previously issued private care tickets.
export const legacyCareOrigin='https://doctorpet-clinic-pair-trial.suppoess77.chatgpt.site';
export const publicOrigin='https://drpet.kr';
export const legacyOrigin='https://doctorpet.suppoess77.chatgpt.site';
export function customerLink(value,kind){
 let u;try{u=new URL(value);}catch{return null;}
 if(u.protocol!=='https:'||![publicOrigin,legacyOrigin].includes(u.origin)||u.username||u.password)return null;
 const path=u.href.slice(u.origin.length);
 if((!kind||kind==='company')&&/^\/company\/\?id=[0-9a-f]{24}$/.test(path))return publicOrigin+path;
 if((!kind||kind==='referral')&&/^\/signup-review\/\?ref=[a-fA-F0-9]{64}$/.test(path))return publicOrigin+path;
 if((!kind||kind==='invite')&&/^\/community\/?#invite=[a-fA-F0-9]{64}$/.test(path))return publicOrigin+'/unified-1225/community/'+u.hash;
 return null;
}
