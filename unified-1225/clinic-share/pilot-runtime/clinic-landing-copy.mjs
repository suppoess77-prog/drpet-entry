// Shared published-homepage copy; actual clinic details always come from that clinic.
const ID=/^\d{18}$/;
export function clinicDisplayName(name){
 const value=name.trim().replace(/\s+/g,' ');
 return value==='25시동물병원'?'25시 동물병원':value;
}
export function hasClinicLanding(managementId){return typeof managementId==='string'&&ID.test(managementId);}
const introBody='밥을 조금 남기는 날, 산책이 부쩍 느려진 날처럼 작은 변화도 편하게 이야기해 주세요.\n보호자님이 평소에 보신 모습이 아이를 살피는 데 큰 도움이 됩니다.';
export function clinicDefaultIntroduction(name){
 return '안녕하세요. '+clinicDisplayName(name)+'입니다.\n'+introBody;
}
export function clinicLandingIntroduction(name,value){
 const text=value.trim();
 if(text&&!/^병원 소개를 준비 중입니다[.!]?$/.test(text)&&
 !/^(?:.+?입니다\.\s*)?진료\s*(?:시간과|와)\s*내원(?:에 관한)?\s*문의는\s*(?:병원\s*)?대표\s*전화로\s*연락해\s*주세요[.!]?$/.test(text)&&
 !/^안녕하세요\. .+?입니다\.\s*반려동물의 평소 모습과 달라진 점이 있다면 편하게 이야기해 주세요\.\s*보호자님이 보신 작은 변화도 아이를 살피는 데 큰 도움이 됩니다\.$/.test(text))return value;
 return clinicDefaultIntroduction(name);
}
// The public heading already introduces the clinic. Omit only the duplicate generated greeting.
export function clinicLandingIntroductionBody(name,value){
 return value.trim()===clinicDefaultIntroduction(name)?introBody:value;
}
export function clinicLandingNews(name,{careEnabled}={}){
 return clinicDisplayName(name)+' 홈페이지를 열었어요 💜\n진료시간과 오시는 길을 한곳에서 확인하실 수 있어요.'+
 (careEnabled?'\n\n진료 예약·예방접종 문의나 아이 상태가 궁금할 때는 홈페이지 위쪽의 ‘24시 보호자 건강관리실’에 언제든 글·사진·음성으로 남겨주세요. 병원이 확인한 뒤 답변드려요.\n급한 경우에는 병원으로 바로 전화해 주세요.':'');
}

export function clinicLandingTitle(name){
 const clinic=clinicDisplayName(name), c=clinic.codePointAt(clinic.length-1);
 return clinic+(c>=0xac00&&c<=0xd7a3&&(c-0xac00)%28?'을':'를')+' 소개합니다';
}

export const HOURS_DAY_NOTE='요일별 진료시간은 방문 전 병원에 확인해 주세요.';
export function standardClinicHours(value){
 const lines=value.trim().split(/\r?\n/).map(x=>x.trim());
 if(lines.length>2||(lines.length===2&&lines[1]!==HOURS_DAY_NOTE))return value;
 const parts=/^(\d{1,2})(?::(\d{2}))?\s*[~～–-]\s*(\d{1,2})(?::(\d{2}))?$/.exec(lines[0]);
 if(!parts)return value;
 const [,h1,m1='00',h2,m2='00']=parts;
 if(Number(h1)>23||Number(h2)>23||Number(m1)>59||Number(m2)>59)return value;
 return h1.padStart(2,'0')+':'+m1+'~'+h2.padStart(2,'0')+':'+m2+'\n'+HOURS_DAY_NOTE;
}
