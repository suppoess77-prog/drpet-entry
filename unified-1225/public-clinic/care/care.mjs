import {publicDirectEntry} from '/unified-1225/clinic-share/pilot-runtime/public-clinic/care/direct-entry.mjs?v=20261128-auto-care1';
import {publicClinicId,readPublishedPublicClinic} from '/unified-1225/clinic-share/pilot-runtime/public-clinic/public-clinic.mjs?v=20261128-direct-care-link';
import {privateChatHref,readPrivateChatHash} from '/unified-1225/clinic-share/pilot-runtime/clinic-homepage-services.mjs?v=20261128-auto-care1';

export async function mountClinicCare(doc,{search=doc.defaultView.location.search,privateHash,readClinic=readPublishedPublicClinic,navigate=href=>doc.defaultView.location.assign(href),replace=href=>doc.defaultView.location.replace(href),directEntry=publicDirectEntry}={}){
 const status=doc.getElementById('care-status'),content=doc.getElementById('care-content');
 const reveal=()=>{if(doc.body)doc.body.hidden=false;};
 const failure=message=>{status.textContent=message;status.hidden=false;reveal();return null;};
 const id=publicClinicId(search);
 if(!id)return failure('동물병원 홈페이지에서 건강관리실을 다시 열어 주세요.');
 // Only public clinic context goes to general navigation or the published reader.
 const publicSearch='?'+new URLSearchParams({clinic:id}),home='/unified-1225/clinic-homepage/'+publicSearch;
 doc.getElementById('care-home').href=home;doc.getElementById('care-back').href=home;
 let clinic;try{clinic=await readClinic(publicSearch);}catch{}
 if(!clinic||clinic.managementId!==id)return failure('현재 동물병원의 공개 안내를 불러올 수 없습니다. 홈페이지로 돌아가 다시 확인해 주세요.');
 // Keep previously issued private invitations on their original route.
 const currentHash=privateHash===undefined?doc.defaultView.location.hash:privateHash;
 const invite=readPrivateChatHash(currentHash,{clinicId:id});
 if(!privateChatHref(invite,{clinicId:id})){
  const registration=await directEntry(id);
  if(registration){replace(registration);return null;}
  // New hospitals use direct signup only; don't offer the old paste-in invitation form.
  if(!['386000001020110005','310000001019980001'].includes(id)){
   return failure('현재 보호자 등록을 열 수 없습니다. 잠시 뒤 다시 시도해 주세요.');
  }
 }
 doc.title=clinic.name+' | 24시 보호자 건강관리실';doc.getElementById('care-home').textContent=clinic.name;
 doc.querySelectorAll('[data-clinic-name]').forEach(node=>node.textContent=clinic.name);
 const phone=clinic.phone.trim();
 if(/^[+0-9()\s.-]{5,40}$/.test(phone)){const link=doc.getElementById('care-phone');link.href='tel:'+phone.replace(/[^+0-9]/g,'');link.textContent='동물병원 전화하기';link.hidden=false;}
 const direct=doc.getElementById('chat-direct'),hero=doc.querySelector('.hero-jump'),noInvite=doc.querySelectorAll('[data-without-invite]');
 const fallbackHero=doc.getElementById('hero-existing'),form=doc.getElementById('existing-chat-form'),input=doc.getElementById('existing-chat-link'),note=doc.getElementById('invite-note');
 const chatActions=[direct,hero].filter(Boolean);
 const resetNote=()=>{note.textContent='';note.hidden=true;};
 const clearInput=()=>{input.value='';input.removeAttribute('aria-invalid');resetNote();};
 const resetOnReturn=()=>clearInput();
 const bindChat=url=>{
  const checked=privateChatHref(url,{clinicId:id});if(!checked)return false;
  for(const action of chatActions){action.href=checked;action.hidden=false;}
  for(const node of noInvite)node.hidden=true;
  fallbackHero.hidden=true;form.hidden=true;clearInput();
  return true;
 };
 const clearChat=()=>{for(const action of chatActions){action.removeAttribute('href');action.hidden=true;}for(const node of noInvite)node.hidden=false;fallbackHero.hidden=false;form.hidden=false;clearInput();};
 if(!bindChat(invite))clearChat();
 const hashChange=()=>{const hash=doc.defaultView.location.hash;if(hash==='#care-chat')return;if(!bindChat(readPrivateChatHash(hash,{clinicId:id})))clearChat();};
 doc.defaultView.addEventListener('hashchange',hashChange);
 const openPanel=event=>{event.preventDefault();doc.getElementById('care-chat').scrollIntoView?.({block:'start'});input.focus({preventScroll:true});};
 const submit=event=>{
  event.preventDefault();
  const checked=privateChatHref(input.value.trim(),{clinicId:id});
  if(!checked){note.textContent='병원에서 문자나 카카오톡으로 받은 전체 링크를 확인해 주세요.';note.hidden=false;input.setAttribute('aria-invalid','true');input.focus();return;}
  clearInput();navigate(checked);
 };
 fallbackHero.addEventListener('click',openPanel);form.addEventListener('submit',submit);input.addEventListener('input',clearError);
 function clearError(){input.removeAttribute('aria-invalid');resetNote();}
 doc.defaultView.addEventListener('pageshow',resetOnReturn);
 status.hidden=true;content.hidden=false;reveal();
 return {dispose(){doc.defaultView.removeEventListener('hashchange',hashChange);doc.defaultView.removeEventListener('pageshow',resetOnReturn);
 fallbackHero.removeEventListener('click',openPanel);form.removeEventListener('submit',submit);input.removeEventListener('input',clearError);clearInput();
 fallbackHero.hidden=true;form.hidden=true;for(const action of chatActions){action.removeAttribute('href');action.hidden=true;}}};
}

if(typeof document!=='undefined'&&document.getElementById('care-status'))void mountClinicCare(document);
