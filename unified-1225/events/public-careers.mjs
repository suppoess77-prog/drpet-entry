import {openOwnerGuestCareerChat} from './career-guest-chat.mjs?v=guestchat2';
import {mountCareerChatMedia} from './career-chat-media.mjs';
import {el,button,link,field,panel,date,status} from '../network-workspace/ui.mjs?v=20261124-workspace2';
import {verifiedKakaoPlace} from '../clinic-kakao-place.mjs';
import {kakaoMapHref,homepageMedia} from '../approved-homepage.mjs';
import {readPublishedClinicRecord,currentClinicUrl} from '../clinic-share/clinic-link.mjs';
import {JOB_TYPES,EMPLOYMENT,boardUrl,loginUrl} from './model.mjs?v=20261201-career-ui';
const idPattern=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const publicLogin=(id)=>loginUrl('JOB',id)+(id?'&careerApply=1':'');
const publicHref=(id)=>{const base=boardUrl('JOB',id);return base+(base.includes('?')?'&':'?')+'public=1';};
const categories={VET:JOB_TYPES.VET,HOSPITAL_STAFF:JOB_TYPES.HOSPITAL_STAFF};

export async function fetchPublicCareers({origin,publishableKey,postId,category,region,cursor,signal,fetcher=fetch}){
 const body={p_limit:24};
 if(idPattern.test(postId||''))body.p_post=postId;
 if(Object.hasOwn(categories,category))body.p_category=category;
 if(region?.trim())body.p_region=region.trim().slice(0,80);
 if(cursor){body.p_before=cursor.publishedAt;body.p_before_id=cursor.id;}
 const response=await fetcher(new URL('/rest/v1/rpc/doctorpet_careers_public',origin),{
  method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal
 });
 if(!response.ok)throw new Error('CAREER_PUBLIC_UNAVAILABLE');
 const rows=await response.json();
 if(!Array.isArray(rows))throw new Error('CAREER_PUBLIC_INVALID');
 return rows.filter(row=>idPattern.test(row?.id||'')&&Object.hasOwn(categories,row.category));
}

export function renderCareerCover(post,{loadClinic}={}){
 const card=el('div',undefined,'career-list-cover');
 const image=el('img',undefined,'career-list-cover-image');image.alt='';image.loading='lazy';image.decoding='async';
 image.hidden=true;image.addEventListener('error',()=>{image.hidden=true;});
 const copy=el('div',undefined,'career-list-cover-copy');
 copy.append(el('p',[post.region,categories[post.category]&&categories[post.category]+' 채용'].filter(Boolean).join(' · '),'career-list-cover-meta'),
  el('p',post.hospital||'동물병원','career-list-cover-hospital'),el('h2',careerHeroTitle(post.title,post.region)));
 card.append(image,copy);
 if(loadClinic){
  const load=()=>void Promise.resolve().then(loadClinic).then(clinic=>{
   if(card.isConnected&&clinic?.photo){image.src=clinic.photo.url;image.alt=clinic.photo.alt||'병원 대표 사진';image.hidden=false;}
  }).catch(()=>{});
  if(typeof IntersectionObserver==='function'){const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){observer.disconnect();load();}},{rootMargin:'120px'});observer.observe(card);}else load();
 }
 return card;
}

const quickAreas={'':'전체 지역','서울':'서울','경기':'경기'};
const moreAreas={'부산':'부산','대구':'대구','인천':'인천','광주':'광주','대전':'대전','울산':'울산','세종':'세종','강원':'강원','충청북도':'충북','충청남도':'충남','전북':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주':'제주'};
export function careerListFilters({region='',category='',onChange,onSaved}){
 const bar=el('div',undefined,'career-list-filters'),areas=el('div',undefined,'career-list-areas');
 let area=region,job=category;
 const update=()=>onChange({region:area,category:job});
 areas.setAttribute('aria-label','지역 선택');areas.setAttribute('role','group');
 const quick=[];
 for(const [value,label] of Object.entries(quickAreas)){
  const option=button(label,()=>{area=value;more.value='';sync();update();});
  option.setAttribute('aria-pressed',String(area===value));areas.append(option);quick.push([value,option]);
 }
 const more=el('select',undefined,'career-filter-select');more.setAttribute('aria-label','다른 지역');
 for(const [value,label] of Object.entries({'':'다른 지역',...moreAreas})){const option=el('option',label);option.value=value;more.append(option);}
 more.value=Object.hasOwn(moreAreas,area)?area:'';
 const sync=()=>{for(const [value,option] of quick)option.setAttribute('aria-pressed',String(area===value));};
 more.addEventListener('change',()=>{area=more.value;sync();update();});areas.append(more);
 const roles=el('select',undefined,'career-filter-select');roles.setAttribute('aria-label','채용 직종');
 for(const [value,label] of Object.entries({'':'전체 직종',...categories})){const option=el('option',label);option.value=value;roles.append(option);}
 roles.value=Object.hasOwn(categories,job)?job:'';
 roles.addEventListener('change',()=>{job=roles.value;update();});bar.append(areas,roles);
 if(onSaved)bar.append(button('저장한 공고',onSaved,'career-saved-filter'));
 return bar;
}

const careerFileOrigin='https://drpet.kr';
export async function fetchPublicCareerFiles(postId,{origin,publishableKey,signal,fetcher=fetch}){
 if(!idPattern.test(postId||''))return [];
 const response=await fetcher(new URL('/rest/v1/rpc/doctorpet_career_public_files',origin),{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({p_post:postId}),credentials:'omit',signal});
 if(!response.ok)throw Error('CAREER_FILES_UNAVAILABLE');
 const rows=await response.json();
 return Array.isArray(rows)?rows.filter(row=>idPattern.test(row?.id||'')&&['IMAGE','PDF','DOCUMENT'].includes(row.kind)&&typeof row.name==='string').slice(0,10):[];
}
function publicCareerFiles(postId,options){
 const pane=el('section',undefined,'career-public-files');pane.hidden=true;
 void fetchPublicCareerFiles(postId,options).then(files=>{
  if(options.signal?.aborted||!files.length)return;
  pane.append(el('h3','사진·자료'));
  const list=el('div',undefined,'career-public-file-grid');
  for(const f of files){
   const url=careerFileOrigin+'/api/careers/files/'+postId+'/'+f.id;
   const open=el('a',undefined,'career-public-file');open.href=url;open.target='_blank';open.rel='noopener noreferrer';
   if(f.kind==='IMAGE'){const im=el('img');im.src=url;im.loading='lazy';im.alt='';im.addEventListener('error',()=>{im.hidden=true;});open.append(im);}
   open.append(el('span',f.name+' · '+(f.kind==='IMAGE'?'사진 보기':f.kind==='PDF'?'PDF 받기':'파일 받기')));
   list.append(open);
  }
  pane.append(list);pane.hidden=false;
 }).catch(()=>{});
 return pane;
}
export function openPublicCareers({host,origin,publishableKey,postId=null,signal,client=null,onBack=null}){
 const heading=el('header',undefined,'nw-heading jobs-hero'),headingText=el('div');
 headingText.append(el('h1','동물병원 구인구직'),el('p','공고와 첨부 자료를 보고 가입 없이 지원할 수 있어요. 회원으로 지원하면 병원과 1:1 채팅도 할 수 있어요.','nw-subtitle'));
 heading.append(headingText);if(!client)heading.append(link('회원 로그인',loginUrl('JOB',postId),'primary'));
 const content=el('section'), status=el('p','공고를 확인하고 있습니다.','nw-muted');
 status.setAttribute('role','status');
 host.replaceChildren(heading,content);content.append(status);
 const load=(p={})=>fetchPublicCareers({origin,publishableKey,postId,signal,...p});
 const failed=()=>{if(!signal.aborted)status.textContent='채용공고를 불러오지 못했어요. 잠시 뒤 다시 확인해 주세요.';};
 const clinics=new Map();
 const card=(p,detail=false)=>{
  const node=panel();
  if(!detail){
   const id=p.clinicManagementId;
   const loadClinic=id?()=>{if(signal.aborted)return null;if(!clinics.has(id))clinics.set(id,readCareerClinic(id,{origin,publishableKey,signal}));return clinics.get(id);}:undefined;
   const tile=el('article',undefined,'career-compact-card'),open=el('a',undefined,'career-list-open');open.href=publicHref(p.id);open.append(renderCareerCover(p,{loadClinic}));tile.append(open);return tile;
  }
  const rendered=renderCareerDetail(p);node.append(rendered,publicCareerFiles(p.id,{origin,publishableKey,signal}));
  if(p.clinicManagementId||p.workAddress||p.hiringMobile){
   const info=el('div');
   void displayCareerClinic(info,p.clinicManagementId,{origin,publishableKey,signal},p.workAddress ?? undefined,p.hospital,p.hiringMobile)
     .then(()=>{if(!signal.aborted)showCareerClinicOnDetail(rendered,info);});
  }
  if(client)node.append(publicCareerFavorite(p,{client,signal}),memberApplicationForm({client,post:p,signal}));
  else node.append(guestApplicationForm(p,{origin,publishableKey,signal}),link('로그인하고 회원으로 지원',publicLogin(p.id)));

  return node;
 };
 if(postId){
  content.prepend(onBack?button('전체 공고로 돌아가기',onBack):link('전체 채용공고',publicHref()));
  return load().then(rows=>{
   if(signal.aborted)return;
   if(rows.length)status.replaceWith(card(rows[0],true));
   else status.textContent='현재 공개 중인 공고가 아니에요.';
  },failed);
 }
 let selection={region:'',category:''};
 content.prepend(careerListFilters({onChange:value=>{selection=value;void render();}}));
 const list=el('div',undefined,'board-results career-compact-grid');content.append(list);
 let current=0;
 async function render(append=false,cursor=null){
  const run=++current;
  if(!append)list.replaceChildren();
  status.textContent='공고를 확인하고 있습니다.';
  try{
   const rows=await load({...selection,cursor});
   if(run!==current||signal.aborted)return;
   status.textContent=!append&&!rows.length?'조건에 맞는 공개 채용공고가 없어요.':'';
   for(const p of rows)list.append(card(p));
   if(rows.length===24){
    const more=button('공고 더 보기',()=>{more.remove();void render(true,rows.at(-1));});
    list.append(more);
   }
  }catch{if(run===current)failed();}
 }
 return render();
}

const applicationHeading=post=>(post.hospital||'동물병원')+' · '+(post.category==='VET'?'수의사':'병원 직원')+' 채용 지원서';
const resumeTypes={'image/jpeg':'jpg','image/png':'png','application/pdf':'pdf'};
const roles=['봉직 수의사','수의대생','동물보건사','접수·인포','진료 보조','입원·케어','병원 운영·행정','기타'];
const specialties=['일반 진료','내과','외과','응급·중환자','영상진단','치과','피부과','안과','재활','마취·통증','행동의학','특수동물'];
export function careerContactPhone(value){
 let number=String(value||'').trim().replace(/^0082/,'+82').replace(/[ ()-]/g,'');
 if(/^\+82[0-9]{8,10}$/.test(number))number='0'+number.slice(3);
 return /^(0[0-9]{8,10}|\+[1-9][0-9]{8,14})$/.test(number)?number:'';
}
export function careerApplicationSummary(values,{guest=false}={}){
 return [[guest?'':'연락처',values.phone],['이메일',values.email],['거주 지역',values.area],['나이',values.age],['성별',values.gender],['희망 직무',values.role],['추가 희망 직무',values.otherRoles],['진료 관심 분야',values.specialties],['경력',values.experience],['전공·담당 업무',values.focus],['근무 형태',values.schedule],['근무 시작 가능일',values.start],['추가 소개',values.notes]]
 .filter(([k,v])=>k&&String(v??'').trim()).map(([k,v])=>k+': '+String(v).trim()).join('\n');
}
function choices(parent,name,label,values,{multiple=false,required=false}={}){
 const group=el('fieldset',undefined,'career-app-choices');group.append(el('legend',label));
 for(const value of values){const input=el('input');input.type=multiple?'checkbox':'radio';input.name=name;input.value=value;if(required&&!multiple)input.required=true;
  const chip=el('label',undefined,'career-app-choice');chip.append(input,el('span',value));group.append(chip);}
 parent.append(group);return ()=>multiple?[...group.querySelectorAll('input:checked')].map(x=>x.value).join(', '):group.querySelector('input:checked')?.value||'';
}
function applicationFields(form,post,guest){
 const block=el('fieldset',undefined,'career-app-fields');form.append(block);
 if(!guest)block.append(el('p','회원 이름은 자동으로 전달돼요.','nw-muted'));
 const name=guest?field(block,'realName','이름',{max:70,required:true}):null;
 if(name)name.autocomplete='name';
 const phone=field(block,'phone','연락처',{type:'tel',max:25,required:true,help:'예: 010-1234-5678'});phone.autocomplete='tel';
 const email=field(block,'email','이메일 (선택)',{type:'email',max:180});email.autocomplete='email';
 const area=field(block,'area','거주 지역 (선택)',{max:60,help:'예: 서울 노원구. 상세 주소는 필요 없어요.'});
 const age=field(block,'age','나이 (선택)',{type:'number'});age.min='15';age.max='120';age.step='1';
 const gender=choices(block,'gender','성별 (선택)',['미기재','남성','여성','기타']);
 const role=choices(block,'role','희망 직무 (1개 선택)',roles,{required:true});
 const otherRoles=choices(block,'otherRoles','다른 직무도 희망하면 선택해 주세요 (선택)',roles,{multiple:true});
 const specialty=choices(block,'specialties','진료 경험·관심 분야 (선택)',specialties,{multiple:true});
 const experience=choices(block,'experience','관련 경력',['신입','1년 미만','1~3년','3~5년','5년 이상']);
 const focus=field(block,'focus',post.category==='VET'?'전공·주로 맡았던 진료 (선택)':'직무 경험·관심 분야 (선택)',{max:200});
 const schedule=choices(block,'schedule','가능한 근무 형태',['정규직','파트타임','협의 가능']);
 const start=field(block,'start','근무 시작 가능일 (선택)',{type:'date'});
 const notes=field(block,'notes','추가 소개 (선택)',{type:'textarea',max:800});notes.rows=3;
 const resume=field(block,'resume','이력서 첨부 (선택)',{type:'file',help:'JPG·PNG·PDF 1개, 3MB까지. 주민등록번호나 상세 주소가 들어간 파일은 제외해 주세요.'});resume.accept='.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf';
 const label=el('label',undefined,'career-guest-consent'),consent=el('input');consent.type='checkbox';consent.required=true;
 label.append(consent,el('span','이름·연락처·지원 내용과 첨부 이력서를 해당 병원 원장에게 전달하는 데 동의합니다.'));block.append(label);
 phone.addEventListener('input',()=>phone.setCustomValidity(''));
 const values=()=>({phone:careerContactPhone(phone.value),email:email.value,area:area.value,age:age.value,gender:gender()==='미기재'?'':gender(),role:role(),otherRoles:otherRoles().split(', ').filter(x=>x&&x!==role()).join(', '),specialties:specialty(),experience:experience(),focus:focus.value,schedule:schedule(),start:start.value,notes:notes.value});
 const validate=()=>{phone.setCustomValidity(careerContactPhone(phone.value)?'':'전화번호를 확인해 주세요.');return form.reportValidity();};
 return {block,name,consent,resume,values,validate};
}
async function readCareerResume(input){
 const f=input.files?.[0];if(!f)return {};
 const suffix=f.name.split('.').pop().toLowerCase(),mime=f.type||({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',pdf:'application/pdf'})[suffix];
 if(!Object.hasOwn(resumeTypes,mime)||f.size>3145728||f.size<8)throw Error('이력서는 JPG·PNG·PDF 1개, 3MB 이내로 골라 주세요.');
 const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',').pop());reader.onerror=()=>reject(Error('이력서를 읽지 못했어요.'));reader.readAsDataURL(f);});
 return {p_mime:mime,p_file:data};
}
const guestChatKeyPattern=/^[0-9a-f]{64}$/;
function guestBrowserChat(postId,create=false){
 if(!idPattern.test(postId||''))return null;
 try{
  const index='doctorpet.career.guest.index.'+postId;
  let key=localStorage.getItem(index);
  if(!guestChatKeyPattern.test(key||'')){
   if(!create)return null;
   key=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
   localStorage.setItem(index,key);
  }
  const slot='doctorpet.career.guest.chat.'+key;
  let session=localStorage.getItem(slot);
  if(!guestChatKeyPattern.test(session||'')){
   if(!create)return null;
   session=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
   localStorage.setItem(slot,session);
  }
  return {key,session};
 }catch{return null;}
}
export function guestApplicationForm(post,{origin,publishableKey,signal,fetcher=fetch}){
 const form=el('form',undefined,'nw-form career-application');form.append(el('h3',applicationHeading(post)));
 const fields=applicationFields(form,post,true);
 const feedback=status(form),submit=button('지원서 제출',null,'primary');submit.type='submit';form.append(submit);
 const chatLink=link('채팅하기','#','primary');chatLink.hidden=true;form.append(chatLink);
 const openLink=chat=>{if(chat){chatLink.href='/unified-1225/jobs/guest-chat/#room='+chat.key;chatLink.hidden=false;}};
 async function verifyChat(chat){
  if(!chat)return;
  try{
   const response=await fetcher(new URL('/rest/v1/rpc/doctorpet_career_guest_chat_visit',origin),{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({p_session:chat.session}),credentials:'omit',signal});
   if(!signal.aborted&&response.ok){openLink(chat);fields.block.disabled=true;submit.hidden=true;feedback.textContent='이 브라우저에서 접수한 지원서의 채팅을 이어갈 수 있어요.';}
  }catch{}
 }
 const previous=guestBrowserChat(post.id);
 if(previous)void verifyChat(previous);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(submit.disabled||signal.aborted||!fields.validate())return;
  submit.disabled=true;feedback.textContent='지원서를 보내고 있어요.';
  let accepted=false;
  try{
   const values=fields.values(),file=await readCareerResume(fields.resume),chat=guestBrowserChat(post.id,true);
   const response=await fetcher(new URL('/rest/v1/rpc/doctorpet_career_guest_apply_chat',origin),{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({p_post:post.id,p_name:fields.name.value.trim(),p_contact:values.phone,p_intro:careerApplicationSummary(values,{guest:true}),p_consent:fields.consent.checked,p_session:chat?.session??null,...file}),credentials:'omit',signal});
   if(signal.aborted)return;
   if(response.ok&&await response.json()===true){
    accepted=true;feedback.textContent='지원서가 접수됐어요. 병원에서 입력하신 연락처로 회신할 수 있어요.';fields.block.disabled=true;submit.hidden=true;
    if(chat)void verifyChat(chat);
   }else feedback.textContent=response.status===400?'이름·연락처와 첨부 이력서를 확인해 주세요.':response.status===404?'지금은 이 공고에 지원할 수 없어요.':'지금은 지원서를 접수하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
  }catch(e){if(!signal.aborted)feedback.textContent=e instanceof TypeError?'연결하지 못했어요. 입력 내용은 그대로예요. 다시 시도해 주세요.':e.message;}
  finally{if(!signal.aborted&&!accepted)submit.disabled=false;}
 });
 return form;
}
function publicCareerFavorite(post,{client,signal}){
 const pane=el('div',undefined,'career-favorite-row');
 const feedback=status(pane);
 let saved=false,key=null;
 const control=button('관심 저장',async()=>{
  if(control.disabled||signal.aborted)return;control.disabled=true;
  const payload={postId:post.id,saved:!saved};
  if(!key||key.saved!==payload.saved)key={id:crypto.randomUUID(),saved:payload.saved};
  try{
   const result=await client.communityMembership('board_favorite_set',{...payload,requestId:key.id},{signal});
   if(signal.aborted)return;
   saved=result.saved===true;key=null;
   control.textContent=saved?'관심 해제':'관심 저장';
   feedback.textContent=saved?'내 관심에 저장했어요.':'내 관심에서 뺐어요.';
  }catch{if(!signal.aborted)feedback.textContent='관심 공고를 변경하지 못했어요.';}
  finally{control.disabled=false;}
 });
 control.disabled=true;pane.prepend(control);
 void client.communityMembership('board_detail',{postId:post.id},{signal}).then(detail=>{
  if(signal.aborted)return;saved=detail?.post?.saved===true;control.textContent=saved?'관심 해제':'관심 저장';control.disabled=false;
 }).catch(()=>{if(!signal.aborted)pane.hidden=true;});
 return pane;
}
export function memberApplicationForm({client,post,signal}){
 const form=el('form',undefined,'nw-form career-application');
 form.append(el('h3',applicationHeading(post)));
 const fields=applicationFields(form,post,false);
 const feedback=status(form), submit=button('지원서 제출',()=>{},'primary');
 let application=null;
 function showChat(id){
  if(signal.aborted||!idPattern.test(id||'')||application)return;
  application=id;fields.block.disabled=true;submit.hidden=true;
  feedback.textContent='지원서가 접수됐어요. 병원과 1:1 채팅을 할 수 있어요.';
  form.append(button('지원 문의 1:1 채팅',()=>openCareerChat({client,parent:form.parentElement,applicationId:id,signal}),'primary'));
 }
 void client.careers('myApplication',{p_post:post.id}).then(showChat).catch(()=>{});
 submit.type='submit';
 form.append(submit);
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(submit.disabled||signal.aborted||!fields.validate())return;
  submit.disabled=true;
  try{
   const file=await readCareerResume(fields.resume);
   const result=await client.careers('applyResume',{p_post:post.id,p_intro:careerApplicationSummary(fields.values()),...file});
   if(signal.aborted)return;
   if(!idPattern.test(result||''))throw new Error('CAREER_INVALID_RECEIPT');
   showChat(result);
  }catch(error){if(!signal.aborted){feedback.textContent=error.status===403?'이 공고에 지원할 수 있는 회원 권한을 확인해 주세요.':'지금은 지원서를 접수할 수 없어요.';submit.disabled=false;}}
 });
 return form;
}

function careerResumeDownload(entry,row,guest,client,signal){
 if(!idPattern.test(row.id||''))return;
 const input={p_application:row.id,p_guest:guest};
 void client.careers('resume',{...input,p_meta:true}).then(meta=>{
  if(signal.aborted||!Object.hasOwn(resumeTypes,meta?.mime))return;
  const feedback=status(entry);
  entry.append(button('이력서 받기',async e=>{
   const control=e.currentTarget;control.disabled=true;
   try{
    const f=await client.careers('resume',input);
    if(signal.aborted)return;
    if(!Object.hasOwn(resumeTypes,f?.mime)||typeof f.data!=='string')throw Error();
    const bytes=Uint8Array.from(atob(f.data),c=>c.charCodeAt(0)),u=URL.createObjectURL(new Blob([bytes],{type:f.mime}));
    const download=document.createElement('a');download.href=u;download.download='이력서.'+resumeTypes[f.mime];document.body.append(download);download.click();download.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);
   }catch{if(!signal.aborted)feedback.textContent='이력서를 열 수 없어요.';}
   finally{control.disabled=false;}
  }));
 }).catch(()=>{});
}
export function openCareerInbox({client,host,organizationId,organizationName,postId=null,signal}){
 const section=panel('내 공고·지원자'), feedback=status(section,'받은 지원을 확인하고 있습니다.');
 if(organizationName)section.prepend(el('p',organizationName,'nw-muted'));
 const list=el('div');section.append(list);host.append(section);
 async function load(cursor){
  try{
   const input={p_org:organizationId,...(postId?{p_post:postId}:{}),...(cursor?{p_before:cursor.submittedAt,p_before_id:cursor.id}:{})};
   const rows=await client.careers('inbox',input);
   if(signal.aborted)return;
   if(!Array.isArray(rows))throw new Error('CAREER_INVALID_INBOX');
   feedback.textContent=!cursor&&!rows.length?'아직 접수된 지원이 없어요.':'';
   for(const row of rows){
    const entry=panel();entry.append(el('h3',row.name),el('p',[row.title,date(row.submittedAt)].filter(Boolean).join(' · '),'nw-muted'));
    if(row.introduction)entry.append(el('p',row.introduction,'board-description'));
    if(idPattern.test(row.id||''))entry.append(button('지원자와 1:1 채팅',()=>openCareerChat({client,parent:section,applicationId:row.id,signal})));
    careerResumeDownload(entry,row,false,client,signal);list.append(entry);
   }
   if(rows.length===30){const more=button('지원자 더 보기',()=>{more.remove();void load(rows.at(-1));});list.append(more);}
  }catch(error){if(!signal.aborted)feedback.textContent=error.status===403?'이 병원의 채용 담당자만 볼 수 있어요.':'받은 지원을 불러오지 못했어요.';}
 }
 return load(null);
}

export function openGuestCareerInbox({client,host,organizationId,postId,signal}){
 const section=panel('비회원 지원'),feedback=status(section,'비회원 지원을 확인하고 있어요.');host.append(section);
 async function load(cursor){
  try{
   const rows=await client.careers('guestInbox',{p_org:organizationId,...(postId?{p_post:postId}:{}),...(cursor?{p_before:cursor.submittedAt,p_before_id:cursor.id}:{})});
   if(signal.aborted)return;
   if(!Array.isArray(rows))throw Error();
   feedback.textContent=!cursor&&!rows.length?'아직 비회원 지원이 없어요.':'';
   for(const row of rows){
    const entry=panel();entry.append(el('h3',row.name),el('p',[row.title,date(row.submittedAt)].filter(Boolean).join(' · '),'nw-muted'),el('p','회신 연락처: '+row.contact));
    if(row.introduction)entry.append(el('p',row.introduction,'board-description'));
    if(idPattern.test(row.id||''))entry.append(button('채팅하기',()=>openOwnerGuestCareerChat({entry,client,row,signal})));
    careerResumeDownload(entry,row,true,client,signal);section.append(entry);
   }
   if(rows.length===30){const more=button('비회원 지원 더 보기',()=>{more.remove();void load(rows.at(-1));});section.append(more);}
  }catch{if(!signal.aborted)feedback.textContent='비회원 지원을 불러오지 못했어요.';}
 }
 return load();
}
export function openMyCareerApplications({client,host,signal}){
 const section=panel('내 지원 내역'),feedback=status(section,'지원 내역을 확인하고 있어요.');host.append(section);
 async function load(cursor){
  try{
   const rows=await client.careers('myApplications',cursor?{p_before:cursor.submittedAt,p_before_id:cursor.id}:{});
   if(signal.aborted)return;
   if(!Array.isArray(rows))throw Error();
   feedback.textContent=!cursor&&!rows.length?'아직 이 계정으로 지원한 내역이 없어요.':'';
   for(const row of rows){
    const entry=panel();entry.append(el('h3',row.title),el('p',[row.hospital,date(row.submittedAt)].filter(Boolean).join(' · '),'nw-muted'));
    if(row.introduction)entry.append(el('p',row.introduction,'board-description'));
    if(row.public&&idPattern.test(row.postId||''))entry.append(link('지원한 공고 보기',publicHref(row.postId)));
    if(row.public&&idPattern.test(row.id||''))entry.append(button('지원 문의 1:1 채팅',()=>openCareerChat({client,parent:section,applicationId:row.id,signal})));
    section.append(entry);
   }
   if(rows.length===30){const more=button('지원 내역 더 보기',()=>{more.remove();void load(rows.at(-1));});section.append(more);}
  }catch{if(!signal.aborted)feedback.textContent='지원 내역을 불러오지 못했어요.';}
 }
 return load();
}
export async function readCareerClinic(id,{origin,publishableKey,signal,fetcher=fetch,readClinic=readPublishedClinicRecord}){
 if(!/^\d{18}$/.test(id||'')||signal?.aborted)return null;
 const clinic=await readClinic(id,fetcher);
 if(!clinic||clinic.managementId!==id||signal?.aborted)return null;
 const endpoint=new URL('/functions/v1/clinic-homepage-media/public',origin);
 endpoint.searchParams.set('clinic',id);
 let photo=null;
 try{
  const response=await fetcher(endpoint,{headers:{apikey:publishableKey},signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  if(response.ok){const media=await response.json();if(media?.managementId===id&&media.schema==='DP_HOMEPAGE_PUBLIC_MEDIA_V1')photo=homepageMedia(media).representative;}
 }catch{}
 if(signal?.aborted)return null;
 return{name:clinic.name,address:clinic.address,phone:clinic.phone,homepage:currentClinicUrl(id),photo:photo?.url&&new URL(photo.url).searchParams.get('clinic')===id?{...photo}:null};
}
export function careerMapHref(address,name){return verifiedKakaoPlace(address,name)?.details||kakaoMapHref(address);}
export function careerClinicPhone(clinic){
 const phone=typeof clinic?.phone==='string'?clinic.phone.trim():'';
 const number=phone.replace(/[^+0-9]/g,'');
 return /^\+?[0-9]{7,15}$/.test(number)?link('병원 대표번호 '+phone,'tel:'+number):null;
}
export function renderCareerClinic(host,clinic={},address=clinic?.address,name,mobile){
 host.replaceChildren();
 if(clinic?.photo){
  const image=el('img',undefined,'board-poster');image.alt=clinic.photo.alt||'병원 대표 사진';image.src=clinic.photo.url;image.loading='lazy';host.append(image);
 }
 if(address?.trim()){
  host.append(el('p',address.trim()));
  const clinicName=name||clinic?.name||'병원';
  const map=link(clinicName+' 위치 보기',careerMapHref(address,clinicName));map.target='_blank';map.rel='noopener noreferrer';host.append(map);
 }
 if(clinic?.homepage){
  const website=link((name||clinic.name||'병원')+' 홈페이지 보기',clinic.homepage);
  website.target='_blank';website.rel='noopener noreferrer';host.append(website);
 }
 const phone=careerClinicPhone(clinic);if(phone)host.append(phone);
 const publicMobile=validCareerMobile(mobile);
 if(publicMobile)host.append(link('채용 담당 휴대폰 '+publicMobile,'tel:'+publicMobile));
}
export async function displayCareerClinic(host,id,options,address,name,mobile){
 let clinic=null;
 try{clinic=await readCareerClinic(id,options);}catch{}
 if(!options.signal?.aborted)renderCareerClinic(host,clinic,address,name,mobile);
 return clinic;
}
export function districtFromClinicAddress(address){
 const tokens=String(address||'').trim().split(/\s+/);
 const metro=tokens[0].replace(/(?:특별자치시|특별시|광역시)$/,'');
 return tokens.length>1?[metro,tokens[1]].join(' ').slice(0,80):'';
}

export function careerDetailRows(post){
 const fields=[['지역',post.region],['근무 형태',EMPLOYMENT[post.employmentType]],
  ['모집 인원',post.headcount?String(post.headcount)+'명':''],['근무 시간',post.workHours],
  ['급여·조건',post.salary?.trim()||'미기재'],['지원 자격',post.qualifications],['복리후생',post.benefits],
  ['지원 마감',post.deadline&&Number.isFinite(Date.parse(post.deadline))?date(post.deadline):'상시 채용']];
 return fields.filter(([,value])=>typeof value==='string'&&value.trim());
}
export const careerChatNotice='지원 후 회원은 병원과 1:1 채팅할 수 있어요.';
const quickCareerFacts=new Set(['지역','근무 형태','모집 인원','지원 마감']);
export function careerHeroTitle(title,region){
 const text=String(title||'').trim();
 const area=String(region||'').trim();
 if(area){
  for(const prefix of ['['+area+']',area+' ']){
   if(!text.startsWith(prefix))continue;
   const rest=text.slice(prefix.length).trim();
   if(rest)return rest;
  }
 }
 return text||'공고 제목';
}
export function renderCareerDetail(post){
 const detail=el('article',undefined,'career-detail'),top=el('div',undefined,'career-post-top');
 const hero=el('header',undefined,'career-post-hero'),labels=el('div',undefined,'career-post-hero-labels');
 if(post.hospital)labels.append(el('p',post.hospital,'career-post-hospital'));
 if(categories[post.category])labels.append(el('p',categories[post.category]+' 채용','career-post-chip'));
 const titleText=careerHeroTitle(post.title,post.region),title=el('h2');
 const shortRecruitment=titleText.match(/^(.*?)(봉직 수의사 모집|수의사 모집|병원 직원 모집)$/);
 if(shortRecruitment){
  if(shortRecruitment[1])title.append(shortRecruitment[1]);
  title.append(el('span',shortRecruitment[2],'career-title-phrase'));
 }else title.textContent=titleText;
 hero.append(labels,title);
 const summary=[post.region,post.headcount?String(post.headcount)+'명 모집':''].filter(Boolean).join(' · ');
 if(summary)hero.append(el('p',summary,'career-post-summary'));
 const photo=el('figure',undefined,'career-post-photo');photo.hidden=true;
 top.append(hero,photo);
 const body=el('div',undefined,'career-post-body'),rows=el('dl',undefined,'career-details-grid');
 const conditions=el('section',undefined,'career-post-conditions'),details=el('dl');
 const salary=el('section',undefined,'career-post-conditions career-post-salary');
 for(const [label,value] of careerDetailRows(post)){
  if(label==='급여·조건'){salary.append(el('h3',label),el('p',value));continue;}
  const item=el('div',undefined,quickCareerFacts.has(label)?'career-post-fact':'career-post-condition');item.append(el('dt',label),el('dd',value));
  (quickCareerFacts.has(label)?rows:details).append(item);
 }
 conditions.append(el('h3','근무 조건'),details);conditions.hidden=!details.children.length;
 const intro=el('section',undefined,'career-post-intro');intro.append(el('h3','모집 소개'),el('p',post.description||'등록된 상세 안내가 없습니다.','board-description'));
 const visit=el('section',undefined,'career-post-visit');visit.hidden=true;
 const chatNote=el('p',careerChatNotice,'career-chat-notice');
 body.append(rows,intro,conditions,salary,visit,chatNote);detail.append(top,body);
 return detail;
}
export function showCareerClinicOnDetail(detail,info){
 const photo=detail.querySelector('.career-post-photo'),visit=detail.querySelector('.career-post-visit');
 if(!photo||!visit)return;
 visit.replaceChildren();visit.hidden=true;
 for(const node of Array.from(info?.children||[])){
  if(node.tagName==='IMG'){const image=node.cloneNode(true);image.addEventListener('error',()=>{photo.hidden=true;});photo.replaceChildren(image);photo.hidden=false;}
  else{visit.append(node.cloneNode(true));visit.hidden=false;}
 }
 if(!visit.hidden)visit.prepend(el('h3','병원 위치와 연락처'));
}
export function openFullCareerPreview({parent,post,clinicInfo,clinicReady}){
 const dialog=el('dialog',undefined,'career-full-preview');
 dialog.setAttribute('aria-label','전체 공고 미리보기');
 const top=el('header',undefined,'career-preview-header');
 const host=el('section',undefined,'career-preview-content');
 const close=button('작성으로 돌아가기',()=>dialog.close(),'primary');
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 top.append(el('h2','전체 공고 미리보기'),close);
 const rendered=renderCareerDetail(post);
 host.append(el('p','지금은 미리보기예요. 공고는 아직 게시되지 않았어요.','nw-muted'),rendered);
 const pane=el('section',undefined,'career-preview-clinic');pane.setAttribute('aria-live','polite');host.append(pane);
 function copyClinic(){
  if(!dialog.isConnected)return;
  pane.replaceChildren();
  if(clinicInfo?.children.length)showCareerClinicOnDetail(rendered,clinicInfo);
 }
 dialog.append(top,host);parent.append(dialog);dialog.showModal();close.focus();
 if(clinicInfo?.children.length)copyClinic();
 else if(clinicReady){pane.append(el('p','공개된 병원 사진과 위치를 확인하고 있어요.','nw-muted'));void Promise.resolve(clinicReady).then(copyClinic,copyClinic);}
}

export function validCareerMobile(value){
 if(typeof value!=='string'||!(/^[+0-9 ()-]{10,20}$/).test(value.trim()))return '';
 const phone=value.replace(/[^0-9]/g,'').replace(/^8210/,'010');
 return /^010[0-9]{8}$/.test(phone)?phone:'';
}

export function openCareerChat({client,parent,applicationId,signal}){
 if(!parent||signal?.aborted||!idPattern.test(applicationId||'')||parent.querySelector('.career-application-chat'))return;
 const dialog=el('dialog',undefined,'career-full-preview career-application-chat');
 dialog.setAttribute('aria-label','지원 문의 1:1 채팅');
 const header=el('header',undefined,'career-preview-header'),content=el('div',undefined,'career-preview-content');
 const close=button('채팅 닫기',()=>dialog.close());
 header.append(el('h2','지원 문의 1:1 채팅'),close);
 const rows=el('ol',undefined,'career-chat-messages'),form=el('form',undefined,'nw-form');
 rows.setAttribute('aria-label','최근 대화');content.append(rows);
 const input=field(form,'message','메시지',{type:'textarea',max:2000,required:true});
 const notice=status(form),send=button('보내기',()=>{},'primary');send.type='submit';form.append(send);
 const attachmentTools=el('section',undefined,'career-chat-attachments');
 content.append(el('p','지원자와 해당 병원 채용 담당자만 볼 수 있어요.','nw-muted'),form,attachmentTools);dialog.append(header,content);parent.append(dialog);
 let open=true,timer,loading=0,pending=null,attachments=[],signature='';
 const items=new Map(),mediaScope=new AbortController();
 const active=()=>open&&dialog.isConnected&&!signal?.aborted;
 function dispose(){open=false;clearTimeout(timer);mediaScope.abort();signal?.removeEventListener('abort',dispose);dialog.remove();}
 dialog.addEventListener('close',dispose,{once:true});signal?.addEventListener('abort',dispose,{once:true});
 const media=mountCareerChatMedia({client,section:attachmentTools,applicationId,signal:mediaScope.signal,onSent:()=>void read()});
 function paint(data,files){
  if(!Array.isArray(data?.messages))throw Error('CAREER_CHAT_RESPONSE');
  if(Array.isArray(files))attachments=files;
  const entries=[...data.messages.map(m=>({m,key:'m:'+m.id})),...attachments.map(f=>({m:f,key:'f:'+f.id,file:true}))]
   .sort((a,b)=>Date.parse(a.m.sentAt)-Date.parse(b.m.sentAt));
  const next=entries.map(item=>item.key).join('|');
  if(next===signature&&rows.children.length)return;
  signature=next;
  for(const [key,node] of items){if(!entries.some(item=>item.key===key)){node.remove();items.delete(key);}}
  if(!entries.length){rows.replaceChildren(el('li','아직 메시지가 없어요.','nw-muted'));return;}
  if(!items.size)rows.replaceChildren();
  entries.forEach(({m,key,file},index)=>{
   let node=items.get(key);
   if(!node){
    node=file?media.fileRow(m):el('li');
    if(!file)node.append(el('p',(m.side==='HOSPITAL'?'병원':'지원자')+' · '+date(m.sentAt),'nw-muted'),el('p',m.text,'board-description'));
    items.set(key,node);
   }
   if(rows.children[index]!==node)rows.insertBefore(node,rows.children[index]||null);
  });
 }
 async function read(){
  if(!active())return;
  clearTimeout(timer);const turn=++loading;
  try{
   if(!parent.ownerDocument.hidden){
    const [data,files]=await Promise.all([client.careers('chat',{p_application:applicationId}),
     client.careers('chatFiles',{p_application:applicationId}).catch(()=>null)]);
    if(active()&&turn===loading)paint(data,files);
   }
  }catch(error){if(active()&&turn===loading){
   if(error.status===404||error.status===403){rows.replaceChildren();attachments=[];items.clear();signature='';mediaScope.abort();attachmentTools.hidden=true;}
   notice.textContent=error.status===404?'이 대화는 열 수 없어요.':'대화를 불러오지 못했어요.';
  }}
  finally{if(active()&&turn===loading)timer=setTimeout(read,5000);}
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!active()||send.disabled)return;
  const value=input.value.trim();if(!value||value.length>2000)return;
  if(pending?.value!==value)pending={value,id:crypto.randomUUID()};
  send.disabled=true;const turn=++loading;
  try{
   const result=await client.careers('chat',{p_application:applicationId,p_body:value,p_request_id:pending.id});
   if(!active())return;
   input.value='';pending=null;notice.textContent='보냈어요.';if(turn===loading)paint(result);
  }catch{if(active())notice.textContent='메시지를 보내지 못했어요. 다시 시도해 주세요.';}
  finally{if(active()){send.disabled=false;clearTimeout(timer);timer=setTimeout(read,5000);}}
 });
 dialog.showModal();close.focus();void read();
}
