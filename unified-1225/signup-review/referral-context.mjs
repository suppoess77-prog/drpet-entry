// Tab-local navigation context is not an identity or permission. The server resolves the token.
const KEY='doctorpet.signup-referral.v1',TOKEN=/^[a-f0-9]{64}$/i;
export const REFERRAL_GROUP_NOTICE='추천 링크로 가입하면 관리자 승인 후 추천인의 소모임에 자동으로 참여합니다. 같은 모임 회원에게 이름과 소속이 표시되며, 참여 후 모임에서 나갈 수 있습니다.';
export function readSignupReferral(href,storage,now=Date.now()){
 const url=new URL(href),values=url.searchParams.getAll('ref');let value=null;
 if(values.length){
  value=values.length===1&&TOKEN.test(values[0])?{token:values[0].toLowerCase(),expiresAt:now+30*60*1000}:{invalid:true,expiresAt:now+30*60*1000};
  try{storage?.setItem(KEY,JSON.stringify(value));}catch{}
 }else{try{value=JSON.parse(storage?.getItem(KEY)||'null');}catch{}}
 if(!value)return {token:null,error:null};
 if(value.invalid||!TOKEN.test(value.token||'')||!Number.isFinite(value.expiresAt)||value.expiresAt<=now)return {token:null,error:'추천 링크를 다시 열어 주세요. 추천 없이 진행하려면 아래에서 해제할 수 있습니다.'};
 return {token:value.token,error:null};
}
export function clearSignupReferral(storage){try{storage?.removeItem(KEY);}catch{}}
export function applySignupReferral(payload,context,enabled){
 if(context?.error)throw Error(context.error);if(!context?.token)return payload;
 if(enabled!==true)throw Error('현재 추천 링크를 통한 가입을 준비하고 있습니다. 링크를 보낸 분에게 확인해 주세요.');
 if(!TOKEN.test(context.token)||!['HOSPITAL_OWNER','VET','ENTERPRISE_USER'].includes(payload?.role))throw Error('추천 링크와 가입 유형을 확인해 주세요.');
 const result={...payload};for(const key of ['referrerName','referrerHospital','referralCode','referralToken'])delete result[key];return {...result,referralToken:context.token};
}
