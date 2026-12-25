const PEOPLE = new Set(['HOSPITAL_OWNER','VET','ENTERPRISE_USER']);
const TOKEN = /^[0-9a-f]{64}$/i;
export class ReferralError extends Error { constructor(code){super(code);this.code=code;} }
export function referralFromSearch(search='') {
  const values=[];
  try {
    for(const part of search.replace(/^\?/,'').split('&')){
      const i=part.indexOf('=');
      const name=i<0?part:part.slice(0,i);
      if(decodeURIComponent(name)==='ref')values.push(i<0?'':decodeURIComponent(part.slice(i+1)));
    }
  } catch { throw new ReferralError('REFERRAL_LINK_INVALID'); }
  if(!values.length)return null;
  if(values.length!==1||!TOKEN.test(values[0]))throw new ReferralError('REFERRAL_LINK_INVALID');
  return values[0];
}
function clean(v,max){if(v==null)return '';if(typeof v!=='string'||v.trim().length>max)throw new ReferralError('REFERRAL_INPUT_INVALID');return v.trim();}
export function withSignupReferral(base,{mode='NONE',token,code,name,hospital}={}){
  const out={...base};
  for(const k of ['referralToken','referralCode','referrerName','referrerHospital'])delete out[k];
  if(mode==='NONE')return out;
  if(!PEOPLE.has(out.role))throw new ReferralError('REFERRAL_ROLE_UNSUPPORTED');
  if(mode==='LINK'){if(typeof token!=='string'||!TOKEN.test(token))throw new ReferralError('REFERRAL_LINK_INVALID');return {...out,referralToken:token};}
  if(mode==='CODE'){const c=clean(code,40);if(!c)throw new ReferralError('REFERRAL_CODE_REQUIRED');return {...out,referralCode:c};}
  if(mode==='NAME'){const n=clean(name,80),h=clean(hospital,120);if(!n)throw new ReferralError('REFERRER_NAME_REQUIRED');return h?{...out,referrerName:n,referrerHospital:h}:{...out,referrerName:n};}
  throw new ReferralError('REFERRAL_MODE_INVALID');
}
