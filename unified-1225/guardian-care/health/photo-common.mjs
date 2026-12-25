export class WorkflowError extends Error { constructor(code,message,status=400){super(message);this.code=code;this.status=status;} }
export const fail=(code,message,status=400)=>{throw new WorkflowError(code,message,status)};
export function text(v,name,max=1000,required=true){if(typeof v!=='string'||(required&&!v.trim())||v.length>max)fail('VALIDATION_ERROR',name+' 값을 확인해 주세요.');return v.trim();}
export function id(v,name='id'){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v||''))fail('VALIDATION_ERROR',name+' 식별자를 확인해 주세요.');return v;}
export function instant(v,name='일시'){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)!==v.slice(0,10))fail('VALIDATION_ERROR',name+'와 시간대를 확인해 주세요.');return new Date(v).toISOString();}
export function count(v,name,max=10000){if(!Number.isInteger(v)||v<1||v>max)fail('VALIDATION_ERROR',name+' 범위를 확인해 주세요.');return v;}
export function money(v){if(v===null||v===undefined||v==='')return null;const n=Number(v);if(!Number.isFinite(n)||n<0||n>1e11)fail('VALIDATION_ERROR','금액을 확인해 주세요.');return Math.round(n*100)/100;}
export function https(v){const s=text(v,'목적지',1000);let u;try{u=new URL(s)}catch{fail('VALIDATION_ERROR','HTTPS 목적지가 필요합니다.');}if(u.protocol!=='https:'||u.username||u.password||/^(localhost|127\.|0\.|10\.|192\.168\.|\[)/.test(u.hostname))fail('VALIDATION_ERROR','공개 HTTPS 목적지가 필요합니다.');return u.href;}
export const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export async function digest(v){const bytes=new TextEncoder().encode(JSON.stringify(stable(v)));return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
export function requestKey(v){if(!/^[A-Za-z0-9._:-]{8,128}$/.test(v||''))fail('VALIDATION_ERROR','재시도 식별자가 필요합니다.');return v;}
export const uuid=()=>crypto.randomUUID();
export const active=a=>{if(!a||a.status!=='ACTIVE'||a.state!=='ACTIVE')fail('MEMBERSHIP_INACTIVE','활성 회원 권한을 확인해 주세요.',403);};
export const permission=(a,p)=>{active(a);if(!a.permissions.includes(p))fail('PERMISSION_DENIED','현재 업무 권한이 없습니다.',403);};
export const sameVersion=(r,v)=>{if(!Number.isInteger(v)||r.version!==v)fail('VERSION_CONFLICT','다른 변경이 있습니다. 최신 내용을 다시 확인해 주세요.',409);};
export const phase=(r,...states)=>{if(!states.includes(r.state))fail('INVALID_TRANSITION','현재 상태에서는 이 동작을 할 수 없습니다.',409);};
