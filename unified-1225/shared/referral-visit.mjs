// Minimal, anonymous per-tab telemetry. This is optional and never blocks signup.
// The server independently validates the current canonical referral seed.
const KEY='doctorpet.referral-visits.v1',TOKEN=/^[0-9a-f]{64}$/,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
import {publicOrigin,legacyOrigin} from './customer-links.mjs';
const SIGNUP_ORIGINS = new Set([publicOrigin,legacyOrigin]);
const pending=new Map();
export async function captureReferralVisit({url,record,storage,cryptoImpl=globalThis.crypto}={}){
 try{
  const address=new URL(url);if(!SIGNUP_ORIGINS.has(address.origin)||address.pathname!=='/unified-1225/signup-review/'||address.hash||address.username||address.password||address.searchParams.getAll('ref').length!==1||[...address.searchParams.keys()].some(key=>key!=='ref'))return {recorded:false};
  const token=address.searchParams.get('ref');if(!TOKEN.test(token)||typeof record!=='function'||!cryptoImpl?.subtle||typeof cryptoImpl.randomUUID!=='function')return {recorded:false};
  const stateStorage=storage??globalThis.sessionStorage;if(!stateStorage)return {recorded:false};
  const bytes=await cryptoImpl.subtle.digest('SHA-256',new TextEncoder().encode(token)),hash=[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(pending.has(hash))return pending.get(hash);
  let state={};const raw=stateStorage.getItem(KEY);if(raw&&raw.length<=8192){const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))state=parsed;}
  const prior=state[hash];if(prior?.recorded===true&&UUID.test(prior.id||''))return {recorded:true};
  const eventId=UUID.test(prior?.id||'')?prior.id:cryptoImpl.randomUUID();
  if(!UUID.test(eventId))return {recorded:false};
  // Bound browser state and persist before sending so ambiguous failures reuse ID.
  state=Object.fromEntries(Object.entries(state).filter(([key,value])=>TOKEN.test(key)&&UUID.test(value?.id||'')).slice(-15));state[hash]={id:eventId,recorded:false};
  stateStorage.setItem(KEY,JSON.stringify(state));
  const work=Promise.resolve().then(async()=>{try{const receipt=await record(token,eventId);if(receipt?.recorded===true){let current={};const saved=stateStorage.getItem(KEY);if(saved&&saved.length<=8192){const parsed=JSON.parse(saved);if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))current=parsed;}
    if(current[hash]?.id===eventId){current[hash]={id:eventId,recorded:true};stateStorage.setItem(KEY,JSON.stringify(current));}return {recorded:true};}return {recorded:false};}catch{return {recorded:false};}}).finally(()=>pending.delete(hash));pending.set(hash,work);return await work;
 }catch{return {recorded:false};}
}
