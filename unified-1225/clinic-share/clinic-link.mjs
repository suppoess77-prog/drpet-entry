import {publicClinicDestination,sharedPublishedClinicHref,verifiedClinicSlug} from '../clinic-public-navigation.mjs?v=20261202-clinic-aliases';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {homepageModel} from '../approved-homepage.mjs';
// DoctorPet clinic homepage share, additive integration. No account/clinic creation.
export const DIRECTORY_ORIGIN='https://drpet.kr';
export const GUARDIAN_ORIGIN='https://drpet.kr';
export const OFFICIAL_ORIGIN='https://drpet.kr';
export const isManagementId=v=>typeof v==='string'&&/^[0-9]{18}$/.test(v);
export function clinicSlug(name){
 if(typeof name!=='string')throw Error('CLINIC_NAME_REQUIRED');
 const s=name.normalize('NFC').trim().replace(/\s+/gu,'').replace(/[^가-힣A-Za-z0-9_-]/gu,'').replace(/[-_]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase();
 if(!s||s.length>100||!/[가-힣]/u.test(s))throw Error('CLINIC_SLUG_REQUIRES_KOREAN_NAME');
 return s;
}
export function validSlug(s){return typeof s==='string'&&s===s.normalize('NFC')&&s.length<=120&&/^[가-힣a-z0-9]+(?:-[가-힣a-z0-9]+)*$/u.test(s)&&/[가-힣]/u.test(s)}
export function aliasCandidates(name,id){
 if(!isManagementId(id))throw Error('VERIFIED_MANAGEMENT_ID_REQUIRED');
 const base=clinicSlug(name);
 return [base,base+'-'+id];
}
export function currentClinicUrl(id){
 if(!isManagementId(id))throw Error('VERIFIED_MANAGEMENT_ID_REQUIRED');
 const u=new URL('/unified-1225/clinic-homepage/',DIRECTORY_ORIGIN);u.searchParams.set('clinic',id);return u.href;
}
export function guardianUrl(id){
 if(!isManagementId(id))throw Error('VERIFIED_MANAGEMENT_ID_REQUIRED');
 const u=new URL('/unified-1225/guardian/',GUARDIAN_ORIGIN);u.searchParams.set('fromClinic',id);return u.href;
}
// Use the same anonymous published-homepage readers as the public directory.
export async function readPublishedClinicRecord(id,fetchImpl=fetch){
 if(!isManagementId(id))return null;
 const reader=id==='386000001020110005'?'doctorpet_public_homepage_ez_v1':id==='310000001019980001'?'doctorpet_public_homepage_by_clinic_v1':'doctorpet_approved_care_homepage_v1';
 const endpoint=new URL('/rest/v1/rpc/'+reader,OPERATING_ORIGIN);
 endpoint.searchParams.set('p_management_id',id);
 const response=await fetchImpl(endpoint,{method:'GET',headers:{apikey:PUBLISHABLE_KEY,accept:'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
 if(!response.ok)return null;
 const value=await response.json();
 if(!value||Object.keys(value).sort().join(',')!=='address,careAreas,hours,introduction,managementId,name,notice,phone,revision'||value.managementId!==id||!Number.isSafeInteger(value.revision)||value.revision<1)return null;
 try{homepageModel(value);}catch{return null;}
 return Object.freeze(value);
}
export async function readDirectoryShareProof(id,fetchImpl=fetch){
 if(!await readPublishedClinicRecord(id,fetchImpl))return null;
 const slug=verifiedClinicSlug(id),alias=slug?sharedPublishedClinicHref(id):null;
 return {managementId:id,publiclyAvailable:true,guardianLink:publicClinicDestination(id,{care:true}),aliasReady:Boolean(alias),slug,url:alias||publicClinicDestination(id)};
}
export function canonicalClinicUrl(slug){
 if(!validSlug(slug))throw Error('CLINIC_SLUG_INVALID');
 return OFFICIAL_ORIGIN+'/'+slug;
}
// Called only inside existing verified publication/clinic provisioning workflow.
// claim must atomically reserve the slug and return existing mapping for this id if present.
// No browser-supplied clinic name/ID is accepted as authority.
export async function reserveClinicAlias({managementId,officialName},registry){
 if(!isManagementId(managementId))throw Error('VERIFIED_MANAGEMENT_ID_REQUIRED');
 const existing=await registry.byId(managementId);
 if(existing){if(existing.managementId!==managementId||!validSlug(existing.slug))throw Error('ALIAS_CONFLICT');return existing;}
 for(const slug of aliasCandidates(officialName,managementId)){
  const result=await registry.claim({managementId,slug});
  if(result){if(result.managementId!==managementId||!validSlug(result.slug))throw Error('ALIAS_CONFLICT');return result;}
 }
 throw Error('ALIAS_CONFLICT');
}
// Only the existing guardian-facing public projection may supply a share target.
// PUBLISHED in the owner/member API alone is not proof of anonymous visibility.
export function checkedShareTarget(publication,proof){
 if(publication?.state!=='PUBLISHED'||!isManagementId(publication.managementId)||typeof publication.official?.name!=='string'||!publication.official.name.trim())return null;
 if(!proof||proof.managementId!==publication.managementId||proof.publiclyAvailable!==true||(proof.guardianLink!==guardianUrl(publication.managementId)&&proof.guardianLink!==publicClinicDestination(publication.managementId,{care:true})))return null;
 const expected=currentClinicUrl(publication.managementId);
 const official=validSlug(proof.slug)&&proof.aliasReady===true?canonicalClinicUrl(proof.slug):null;
 if(typeof proof.url!=='string'||(proof.url!==expected&&proof.url!==official))return null;
 return Object.freeze({name:publication.official.name.replace(/[\r\n]+/g,' ').trim(),url:proof.url});
}
export function shareMessage(target){
 if(!target?.name||!target?.url)throw Error('PUBLIC_SHARE_TARGET_REQUIRED');
 if(target.careEnabled===false)return '안녕하세요. '+target.name+'입니다.\n\n아래 링크에서 우리 병원 진료시간과 오시는 길을 확인해 주세요.\n\n'+target.url;
 return '안녕하세요. '+target.name+'입니다.\n\n우리 병원 홈페이지와 24시 보호자 건강관리실을 안내드립니다.\n아래 링크에서 병원 정보와 건강관리실을 확인해 주세요.\n\n'+target.url;
}
export async function copyShareText(text,{clipboard,document:doc}={}){
 if(clipboard?.writeText){try{await clipboard.writeText(text);return true;}catch{}}
 if(!doc?.body||typeof doc.execCommand!=='function')return false;
 const t=doc.createElement('textarea');t.value=text;t.setAttribute('readonly','');t.style.cssText='position:fixed;left:-10000px;top:0;';doc.body.append(t);
 try{t.select();return doc.execCommand('copy')===true;}catch{return false;}finally{t.remove();}
}
export function mountClinicSharePanel(root,{active,readPublicProof,readLiveCare,copy=copyShareText}){
 const doc=root.ownerDocument;let generation=0,target=null;
 const section=doc.createElement('section');section.className='panel';section.dataset.clinicShare='';
 const title=doc.createElement('h3');title.textContent='내 병원 홈페이지';
 const name=doc.createElement('strong');
 const info=doc.createElement('p');info.setAttribute('role','status');
 const url=doc.createElement('p');url.style.overflowWrap='anywhere';
 const open=doc.createElement('a');open.className='action';open.textContent='홈페이지 바로 보기';open.target='_blank';open.rel='noopener noreferrer';
 const message=doc.createElement('textarea');message.readOnly=true;message.rows=6;message.setAttribute('aria-label','보호자 안내문');message.style.cssText='width:100%;box-sizing:border-box;resize:vertical;';
 const button=doc.createElement('button');button.type='button';button.className='primary';button.textContent='보호자 안내문 전체 복사';
 const actions=doc.createElement('div');actions.className='controls';actions.append(open,button);
 section.append(title,name,info,url,actions,message);root.prepend(section);
 const careActions=doc.createElement('div');careActions.className='controls';
 const openCare=doc.createElement('a');openCare.className='action';openCare.textContent='건강관리실 열기';openCare.target='_blank';openCare.rel='noopener noreferrer';
 const copyCare=doc.createElement('button');copyCare.type='button';copyCare.textContent='건강관리실 링크 복사';careActions.append(openCare,copyCare);message.before(careActions);
 let careUrl=null;
 openCare.addEventListener('click',e=>{if(!active()||!target||!careUrl)e.preventDefault();});
 copyCare.addEventListener('click',async()=>{
  if(!active()||!target||!careUrl)return;
  const run=generation,selected=careUrl;
  const ok=await copy(selected,{clipboard:doc.defaultView?.navigator?.clipboard,document:doc});
  if(run===generation&&careUrl===selected&&active())info.textContent=ok?'공개 건강관리실 링크를 복사했습니다.':'자동 복사할 수 없어요. 건강관리실을 열고 주소를 복사해 주세요.';
 });

 const copyLink=doc.createElement('button');copyLink.type='button';copyLink.textContent='보호자에게 보낼 링크 복사';actions.insertBefore(copyLink,button);
 copyLink.addEventListener('click',async()=>{
  if(!active()||!target)return;
  const run=generation,selected=target;
  const ok=await copy(selected.url,{clipboard:doc.defaultView?.navigator?.clipboard,document:doc});
  if(run===generation&&target===selected&&active())info.textContent=ok?'공개 홈페이지 링크를 복사했습니다.':'자동 복사할 수 없습니다. 표시된 주소를 직접 복사해 주세요.';
 });
 function clear(){target=null;careUrl=null;careActions.hidden=true;openCare.removeAttribute('href');open.hidden=button.hidden=copyLink.hidden=message.hidden=url.hidden=true;open.removeAttribute('href');message.value='';url.textContent='';name.textContent='';}
 clear();section.hidden=true;
 open.addEventListener('click',e=>{if(!active()||!target)e.preventDefault();});
 button.addEventListener('click',async()=>{if(!active()||!target)return;const run=generation;const selected=target;const ok=await copy(shareMessage(selected),{clipboard:doc.defaultView?.navigator?.clipboard,document:doc});if(run!==generation||target!==selected||!active())return;info.textContent=ok?'병원 이름·안내문·홈페이지 주소를 복사했습니다.':'자동 복사할 수 없습니다. 안내문을 선택해 직접 복사해 주세요.';if(!ok){message.focus();message.select();}});
 return {
  clear(){generation++;clear();section.hidden=true;},
  async update(publication){
   const run=++generation;clear();section.hidden=false;
   if(!active()){section.hidden=true;return;}
   name.textContent=publication?.official?.name||'';
   if(publication?.state!=='PUBLISHED'){info.textContent='홈페이지 공개를 완료한 뒤 보호자에게 공유할 수 있습니다.';return;}
   info.textContent='보호자용 공개 주소를 확인하는 중입니다.';
   let proof;try{proof=await readPublicProof(publication.managementId);}catch{}
   if(run!==generation||!active()||!section.isConnected)return;
   target=checkedShareTarget(publication,proof);
   if(!target){info.textContent='보호자용 공개 연결을 확인하지 못했습니다. 기존 홈페이지 공개 상태를 확인해 주세요.';return;}
   url.textContent=target.url;open.href=target.url;message.value=shareMessage(target);
   open.hidden=button.hidden=copyLink.hidden=message.hidden=url.hidden=false;info.textContent='이 안내문을 복사하여 보호자에게 카카오톡이나 문자로 보내세요.';
   if(typeof readLiveCare==='function'){
    let candidate;try{candidate=await readLiveCare(publication.managementId);}catch{}
    if(run!==generation||!active()||!section.isConnected)return;
    try{
     const u=new URL(candidate?.url);
     if([OFFICIAL_ORIGIN,'https://doctorpet-clinic-pair-trial.suppoess77.chatgpt.site'].includes(u.origin)&&!u.username&&!u.password&&u.pathname==='/unified-1225/care/welcome/'&&
        u.search==='?clinic='+publication.managementId&&!u.hash){careUrl=publicClinicDestination(publication.managementId,{care:true});openCare.href=careUrl;careActions.hidden=false;}
    }catch{}
   }

  },
  dispose(){generation++;clear();section.remove();}
 };
}
// Authenticated owner room entry. Existing homepage feature performs its own access check.
export function addMyClinicButton(host,{room,onOpen,active,directEdit=false}){
 if(room?.kind!=='hospital'||room.isOwner!==true||!active())return null;
 const main=host.querySelector('.dp-main');
 if(!main||main.querySelector('[data-my-clinic-homepage]'))return null;
 const button=host.ownerDocument.createElement('button');button.type='button';button.className='primary';button.dataset.myClinicHomepage='';button.textContent=directEdit?'홈페이지 편집':'내 병원 홈페이지';button.style.cssText='display:block;width:100%;margin:0 0 12px;padding:14px 16px;text-align:center;';
 button.addEventListener('click',()=>{if(active()&&button.isConnected)void onOpen();});
 main.prepend(button);return button;
}
// Existing public projection only. No lookup of drafts, auth tokens or owner-only API.
export async function getPublicShareProof(id,{lookupAlias,readPublicClinic,aliasReady=false}){
 if(!isManagementId(id))return null;
 const published=await readPublicClinic(id);
 if(!published||published.managementId!==id||published.publiclyAvailable!==true||published.guardianLink!==guardianUrl(id))return null;
 const alias=aliasReady===true?await lookupAlias(id):null;
 const ready=aliasReady===true&&alias?.managementId===id&&validSlug(alias.slug);
 return {managementId:id,publiclyAvailable:true,guardianLink:published.guardianLink,slug:ready?alias.slug:null,aliasReady:ready,url:ready?canonicalClinicUrl(alias.slug):currentClinicUrl(id)};
}
export function decodeClinicPath(path){
 if(typeof path!=='string'||!path.startsWith('/')||path.slice(1).includes('/'))return null;
 try{const slug=decodeURIComponent(path.slice(1)).normalize('NFC');return validSlug(slug)?slug:null;}catch{return null;}
}
// The existing public homepage renderer is injected, not replaced.
// Render 200 on the Korean URL; use the same management ID/guardian link.
// Failing closed on unknown, withdrawn or restricted clinic records.
export async function handleClinicAlias(request,{lookupBySlug,readPublicClinic,renderPublicClinic}){
 const u=new URL(request.url);if(!['GET','HEAD'].includes(request.method))return null;
 const slug=decodeClinicPath(u.pathname);if(!slug)return null;
 const record=await lookupBySlug(slug);
 if(!record||record.slug!==slug||!isManagementId(record.managementId))return new Response('병원 홈페이지를 찾을 수 없습니다.',{status:404,headers:{'X-Robots-Tag':'noindex','Cache-Control':'no-store'}});
 const published=await readPublicClinic(record.managementId);
 if(!published||published.managementId!==record.managementId||published.publiclyAvailable!==true||published.guardianLink!==guardianUrl(record.managementId))return new Response('현재 공개된 홈페이지가 없습니다.',{status:404,headers:{'X-Robots-Tag':'noindex','Cache-Control':'no-store'}});
 const canonical=canonicalClinicUrl(record.slug);
 const response=await renderPublicClinic(published,{managementId:record.managementId,canonical,guardianLink:published.guardianLink,title:published.name+' | 닥터펫',description:published.name+' 병원 안내 및 24시 보호자 건강관리실'});
 if(!(response instanceof Response)||response.status!==200)return new Response('홈페이지 연결을 확인해 주세요.',{status:503,headers:{'X-Robots-Tag':'noindex','Cache-Control':'no-store'}});
 const headers=new Headers(response.headers);headers.set('Link','<'+new URL(canonical).href+'>; rel="canonical"');headers.set('Cache-Control','no-store');
 return new Response(request.method==='HEAD'?null:response.body,{status:200,headers});
}
