import {clinicMapMatches} from './clinic-map-positions.mjs?v=20261128-national-map';
import {createClinicServiceCards,hasClinicServicePhone} from './clinic-service-cards.mjs?v=20261128-service-card-parity';
// Public navigation only. Private invitations are supplied by the visitor, never issued here.
const clinicId=/^[0-9]{18}$/;
const EZI_CLINIC='386000001020110005';
const EZI_GUARDIAN_PATHS=new Set(['/ezi','/ezi/','/이지동물의료센터','/이지동물의료센터/','/이지동물의료센터/보호자','/이지동물의료센터/보호자/','/이지동물의료센터/대화','/이지동물의료센터/대화/']);
export const CHAT_SERVICE_ORIGIN='https://doctorpet-clinic-pair-trial.suppoess77.chatgpt.site';
export function clinicCareHref(id,{privateHash=''}={}){
 if(!clinicId.test(id||''))return null;
 const chat=readPrivateChatHash(privateHash,{clinicId:id});
 return 'https://drpet.kr/public-clinic/care/?'+new URLSearchParams({clinic:id})+(chat?'#chat='+encodeURIComponent(chat):'');
}
export function clinicNotebookHref(id){
 if(!/^\d{18}$/.test(id||''))return null;
 const url=new URL('https://drpet.kr/guardian/');url.searchParams.set('fromClinic',id);return url.href;
}
export function privateChatHref(value,{clinicId}={}){
 if(typeof value!=='string'||value.length>700||/[\u0000-\u0020\u007f\\]/.test(value)||!value.startsWith(CHAT_SERVICE_ORIGIN+'/'))return null;
 const suffix=value.slice(CHAT_SERVICE_ORIGIN.length);
 try{
  const url=new URL(value);if(url.origin!==CHAT_SERVICE_ORIGIN||url.username||url.password)return null;
  if(/^\/#[a-f0-9]{64}$/.test(suffix)||/^\/enter\/[A-Za-z0-9_-]{24}$/.test(suffix)||/^\/\?join=[A-Za-z0-9_-]{24}$/.test(suffix))return url.href===value?url.href:null;
  if(clinicId!==EZI_CLINIC||url.search||!/^#[a-f0-9]{64}$/.test(url.hash))return null;
  const path=suffix.slice(0,-url.hash.length),decoded=decodeURIComponent(path);
  if(!EZI_GUARDIAN_PATHS.has(decoded)||!([decoded,encodeURI(decoded)].includes(path))||decodeURIComponent(url.pathname)!==decoded)return null;
  // These existing guardian landing aliases all open this same role-checked
  // chat route. Preserve the capability exactly; never convert an owner route.
  return CHAT_SERVICE_ORIGIN+'/'+encodeURIComponent('이지동물의료센터')+'/'+encodeURIComponent('대화')+url.hash;
 }catch{return null;}
}
/**
 * Explicit visitor-provided invitation only: #chat=<encodeURIComponent(full URL)>,
 * the existing raw #<64 lowercase hex capability>, or #join=<24-char ticket>.
 * The returned URL is only for a user-clicked chat anchor. Never persist it or
 * add it to public queries, maps, telephone links, share links, or general navigation.
 * A valid URL shape is not proof of clinic or guardian authority; the existing chat
 * server still verifies its room, role, and validity. No account is created here.
 */
export function readPrivateChatHash(hash='',options={}){
 if(typeof hash!=='string'||hash.length>1600||/[\u0000-\u0020\u007f]/.test(hash))return null;
 if(/^#[a-f0-9]{64}$/.test(hash))return privateChatHref(CHAT_SERVICE_ORIGIN+'/'+hash,options);
 if(/^#join=[A-Za-z0-9_-]{24}$/.test(hash))return privateChatHref(CHAT_SERVICE_ORIGIN+'/?'+hash.slice(1),options);
 if(!hash.startsWith('#chat='))return null;
 try{return privateChatHref(decodeURIComponent(hash.slice(6)),options);}catch{return null;}
}
export {knownClinicMap} from './clinic-map-positions.mjs?v=20261128-national-map';
export function clinicLocation(snapshot){return clinicMapMatches(snapshot?.managementId,snapshot?.address,snapshot?.name);}
export function appendClinicMap(host,snapshot){
 const place=clinicLocation(snapshot);if(!place)return null;
 const doc=host.ownerDocument,box=doc.createElement('figure');box.slot='location-map';box.className='clinic-location-map';
 const frame=doc.createElement('iframe');
 frame.src='/unified-1225/public-clinic/map.html?'+new URLSearchParams({clinic:snapshot.managementId});frame.title=snapshot.name+' 공개 주소 위치 지도';frame.loading='lazy';frame.referrerPolicy='strict-origin-when-cross-origin';frame.width='600';frame.height='280';
 const note=doc.createElement('figcaption');note.textContent='공개 주소 기준 위치 · 건물 내 동물병원 위치는 내원 전 확인해 주세요.';box.append(frame,note);host.append(box);return box;
}
export function appendClinicServices(host,snapshot,{privateHash=host.ownerDocument.defaultView?.location?.hash??'',directRegistration=false}={}){
 const doc=host.ownerDocument,id=snapshot.managementId,care=clinicCareHref(id,{privateHash});
 if(!care)return null;
 const cards=createClinicServiceCards(doc),{box}=cards;host.append(box);
 const phoneHref=hasClinicServicePhone(snapshot.phone)?'tel:'+snapshot.phone.trim().replace(/[^+0-9]/g,''):null;
 const setTargets=hash=>{
  const hasInvite=Boolean(readPrivateChatHash(hash,{clinicId:id})),href=clinicCareHref(id,{privateHash:hash});
  cards.set({hasInvite,directRegistration,hasPhone:Boolean(phoneHref),chatHref:href,reservationHref:hasInvite?href:phoneHref||href});
 };
 setTargets(privateHash);
 // Same-document invitation changes must never leave an older private destination.
 const view=doc.defaultView,scrollAnchors=new Set(['#home','#about','#care','#health','#contact','#gallery','#notice','#clinic-notices']);
 const syncInvite=()=>{if(!box.isConnected){view?.removeEventListener('hashchange',syncInvite);return;}const hash=view?.location.hash??'';if(scrollAnchors.has(hash))return;setTargets(hash);};
 view?.addEventListener('hashchange',syncInvite);
 return box;
}
