import {enterpriseInteriorHref} from '../shared/enterprise-interior.mjs?v=20261202-enterprise-interiors';
import {createOnboardingClient} from '../login/client.mjs?v=20261125-session-recovery1';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {PROFILE_UUID,profileDraft,readPrivateProfile,profileAddress,publicProfileUrl,renderCompany,renderEnterpriseExample} from './profile.mjs?v=20261226-enterprise-example1';

import {mountMediaPicker} from '../enterprise-business/media-picker.mjs?v=20261124-workspace2';
import {renderLinkQr} from '../shared/link-share.mjs?v=20261124-workspace2';
import {CATEGORIES} from '../enterprise-business/shared.mjs?v=20261124-business2';
import {readEnterpriseSelection,selectCurrentEnterprise,enterpriseSiteLoginLink} from '../shared/enterprise-selection.mjs?v=20261124-service-completion1';

const host=document.getElementById('enterprise-editor');let storage;try{storage=sessionStorage;}catch{storage=null;}
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,action,cls='trial-button')=>{const b=el('button',text,cls);b.type='button';if(action)b.addEventListener('click',action);return b;};
const link=(text,href,cls='trial-button')=>{const a=el('a',text,cls);a.href=href;return a;};
let generation=0,controller=null,view=null,companies=[],loading=false,mediaPicker=null;
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>login('로그인이 만료됐습니다. 다시 로그인한 뒤 기업 소개 페이지를 열어 주세요.')});
function clear(){generation++;controller?.abort();controller=null;mediaPicker?.dispose();mediaPicker=null;view=null;loading=false;}
function state(title,description,{retry=false,signIn=false}={}){
 const card=el('section',undefined,'trial-entry');card.append(el('p','닥터펫 기업 홈페이지','trial-eyebrow'),el('h1',title),el('p',description));const actions=el('div',undefined,'trial-actions');
 if(signIn)actions.append(link('기존 계정으로 로그인',enterpriseSiteLoginLink(location.search),'trial-button primary'),link('홈페이지 예시 보기','/unified-1225/enterprise-site/example/'));
 if(retry)actions.append(button('다시 확인',()=>void start(),'trial-button primary'));actions.append(link('닥터펫 홈','/unified-1225/home/'));card.append(actions);host.replaceChildren(card);
 if(signIn){card.append(el('p','로그인 후 이 홈페이지 편집 화면으로 돌아옵니다. 기업 소개를 저장하고 직접 공개하면 공유할 주소가 만들어집니다.','trial-note'));const example=el('section',undefined,'enterprise-entry-example');example.append(el('h2','이런 기업 홈페이지를 만들 수 있어요'),el('p','아래는 화면 구성 예시입니다. 실제 기업 정보는 로그인한 뒤 작성합니다.','trial-note'));const richRow=el('div',undefined,'trial-actions enterprise-example-linkrow');richRow.append(link('제품·후기·문의까지 담은 완성 예시 보기 →','/unified-1225/enterprise-site/example/','trial-button primary'));example.append(richRow);const preview=el('div');renderEnterpriseExample(preview);example.append(preview);host.append(example);}
}
function login(message='승인된 기업 계정으로 로그인하면 기업 소개 페이지를 무료로 만들고 관리할 수 있어요.'){clear();state('우리 기업 홈페이지 만들기',message,{signIn:true});}
async function start(){
 if(loading)return;clear();loading=true;const run=generation;controller=new AbortController();state('기업 회원 정보를 확인하고 있습니다','잠시만 기다려 주세요.');
 try{
  const requested=readEnterpriseSelection(location.search);
  if(!await client.restore()){if(run===generation)login();return;}
  const status=await client.status();if(run!==generation)return;
  if(status?.personStatus!=='ACTIVE'||status?.membershipState!=='ACTIVE'||!PROFILE_UUID.test(status?.personId||'')){login('승인된 기업 회원이 이용할 수 있습니다. 로그인 화면에서 회원 상태를 확인해 주세요.');return;}
  const result=await client.communityMembership('commerce_overview',{}, {signal:controller.signal});if(run!==generation)return;
  if(!Array.isArray(result?.enterprises))throw Error('연결된 기업 정보를 확인하지 못했습니다.');
  companies=result.enterprises.filter(item=>PROFILE_UUID.test(item?.enterpriseId||'')&&typeof item.name==='string');
  if(!companies.length){state('연결된 기업을 확인해 주세요','현재 계정에 승인된 기업 회원 정보가 없습니다. 닥터펫에서 기업 회원 승인과 소속 연결을 확인한 후 이용할 수 있어요.',{signIn:true});return;}
  const selected=selectCurrentEnterprise(companies,requested);
  await loadEnterprise(selected.enterpriseId);
 }catch(error){if(run===generation&&error.name!=='AbortError'){if((error.status===401 && error.authRequired !== false))login();else state('기업 정보를 불러오지 못했습니다',error.message||'잠시 후 다시 확인해 주세요.',{retry:true});}}
 finally{if(run===generation)loading=false;}
}
async function loadEnterprise(enterpriseId){
 const company=companies.find(item=>item.enterpriseId===enterpriseId);if(!company)return;
 const run=++generation;controller?.abort();controller=new AbortController();mediaPicker?.dispose();mediaPicker=null;loading=true;view=null;state('기업 소개를 불러오고 있습니다',company.name);
 try{
  const result=await client.communityMembership('enterprise_profile',{enterpriseId},{signal:controller.signal});if(run!==generation)return;
  if(result?.enterprise?.enterpriseId!==enterpriseId||typeof result.enterprise.name!=='string')throw Error('기업 연결 정보를 다시 확인해 주세요.');
  const profile=readPrivateProfile(result.profile,enterpriseId);renderEditor({...company,name:result.enterprise.name},profile,run);
  const url=new URL(location.href);url.searchParams.set('enterpriseId',enterpriseId);history.replaceState(null,'',url.pathname+url.search);
 }catch(error){if(run===generation&&error.name!=='AbortError'){if((error.status===401 && error.authRequired !== false))login();else state('기업 소개를 불러오지 못했습니다',error.message||'다시 확인해 주세요.',{retry:true});}}
 finally{if(run===generation)loading=false;}
}
function renderEditor(company,profile,run){
 const current=()=>run===generation&&view?.company.enterpriseId===company.enterpriseId;
 const business=view=>enterpriseInteriorHref('/unified-1225/enterprise-business/?'+new URLSearchParams({enterpriseId:company.enterpriseId,view}));
 const community=view=>enterpriseInteriorHref('/unified-1225/community/?'+new URLSearchParams({view,...(PROFILE_UUID.test(company.organizationId||'')?{organizationId:company.organizationId}:{})}));
 const heading=el('header',undefined,'enterprise-editor-heading');heading.append(el('p','기업 회원 무료 홈페이지','trial-eyebrow'),el('h1','우리 기업 홈페이지를 꾸며볼까요?'),el('p','기업 소개와 제품, 담당자 연락처를 한곳에 담으세요. 사진과 카탈로그를 더하고 공개하면 우리 기업만의 홈페이지 주소로 공유할 수 있습니다.','trial-note'));const headingActions=el('nav',undefined,'trial-actions');headingActions.setAttribute('aria-label','기업 홈페이지 관리 바로가기');headingActions.append(link('방문자 화면 미리보기','#enterprise-preview'),link('제품·기업 혜택 관리',business('benefits')),link('기업 입점관 보기','/unified-1225/enterprise-hall/'));heading.append(headingActions);
 const steps=el('ol',undefined,'ei-steps');for(const label of ['1. 내용 편집','2. 공개 범위 확인','3. 저장하고 반영'])steps.append(el('li',label));heading.append(steps);
 const pickerLabel=el('label','관리할 기업'),picker=el('select');for(const item of companies){const option=el('option',item.name);option.value=item.enterpriseId;picker.append(option);}picker.value=company.enterpriseId;pickerLabel.append(picker);heading.append(pickerLabel);picker.addEventListener('change',()=>void loadEnterprise(picker.value));
 const split=el('div',undefined,'trial-split'),editor=el('section',undefined,'trial-card'),preview=el('section',undefined,'trial-editor-preview');preview.append(el('h2','방문자 화면 미리보기'));const previewContent=el('div',undefined,'preview-content');preview.append(previewContent);preview.id='enterprise-preview';
 const statuses=el('div',undefined,'editor-state'),badge=el('span',undefined,'trial-pill'),savedNote=el('span',undefined,'trial-note');statuses.append(badge,savedNote);editor.append(el('h2','소개 내용 작성'),statuses);
 const form=el('form'),fieldset=el('fieldset'),fields={};let fieldTarget=fieldset;function fieldGroup(title){fieldTarget=el('section',undefined,'editor-form-group');fieldTarget.append(el('h3',title));fieldset.append(fieldTarget);}
 function field(name,label,tag,max,description){const wrap=el('label',label),control=el(tag);control.name=name;control.maxLength=max;if(tag==='textarea')control.rows=name==='summary'?5:6;if(name==='displayName')control.required=true;if(name.endsWith('Url')){control.type='url';control.placeholder='https://';}wrap.append(control);fieldTarget.append(wrap);if(description)fieldTarget.append(el('p',description,'trial-note'));fields[name]=control;}
 fieldGroup('기업 기본 소개');field('displayName','홈페이지에 표시할 기업 이름','input',120);field('category','기업 분야','select',80);for(const [value,label]of Object.entries(CATEGORIES)){const option=el('option',label);option.value=value;fields.category.append(option);}field('summary','기업 소개','textarea',2000,'우리 기업의 강점과 동물병원에 제공할 가치를 소개해 주세요.');
 fieldGroup('제품과 서비스');field('products','제품·서비스 소개','textarea',2000,'제품의 특징, 사용 대상과 협력할 수 있는 내용을 적어 주세요.');
 fieldGroup('공개 연락처와 링크');field('managerName','공개 담당자 이름 (선택)','input',80);field('publicPhone','공개 연락처 (선택)','input',40,'방문자가 볼 수 있는 업무용 전화번호를 입력해 주세요.');fields.publicPhone.type='tel';fields.publicPhone.minLength=5;field('websiteUrl','공식 홈페이지 링크 (선택)','input',2048);field('shopUrl','쇼핑몰 링크 (선택)','input',2048);field('contactUrl','문의·상담 링크 (선택)','input',2048,'동물병원에서 문의할 수 있는 https:// 주소를 연결하세요.');
 fieldGroup('사진과 소개 자료');const mediaHost=el('section',undefined,'enterprise-media-editor');fieldTarget.append(mediaHost);mediaPicker=mountMediaPicker({host:mediaHost,client,enterpriseId:company.enterpriseId,initial:profile?.draft?.media||[],isCurrent:()=>run===generation,onChange:()=>{if(current())update();},onPreview:()=>{if(current())update();},onError:error=>{if((error.status===401 && error.authRequired !== false))login();}});
 const publication=el('section',undefined,'publishing-box');publication.append(el('h2','저장 옵션'));const publishedNote=el('p','','trial-note'),publicLink=el('p',undefined,'editor-public-link');
 const consentLabel=el('label',undefined,'trial-check'),consent=el('input');consent.type='checkbox';consent.checked=profile?.published===true;consentLabel.append(consent,el('span','저장한 내용을 공개 홈페이지에도 반영합니다'));publication.append(consentLabel,publishedNote);
 const toolbar=el('div',undefined,'editor-toolbar'),save=button('저장하고 반영',null,'trial-button primary');save.type='submit';toolbar.append(save);publication.append(toolbar);
 const feedback=el('p','','trial-status');feedback.setAttribute('role','status');publication.append(feedback,publicLink);
 const more=el('details',undefined,'editor-more'),actions=el('div',undefined,'trial-actions');more.append(el('summary','홈페이지 관리 옵션'),actions);
 const refresh=button('저장 내용 다시 불러오기',()=>void loadEnterprise(company.enterpriseId)),unpublish=button('공개 중단',()=>void changePublication(false));actions.append(refresh,unpublish);publication.append(more);
 fieldset.append(publication);form.append(fieldset);editor.append(form);split.append(editor,preview);
 const support=el('section',undefined,'trial-card enterprise-support');support.append(el('p','기업 회원 지원','trial-eyebrow'),el('h2','기업 활동도 이어서 해볼까요?'));
 const shortcuts=el('nav',undefined,'trial-actions enterprise-related-links');shortcuts.setAttribute('aria-label','기업 활동 바로가기');shortcuts.append(link('홍보 지원·서비스 신청',community('services')),link('기업 소모임 열기',community('groups')),link('제품 관리',business('products')),link('캠페인 관리',business('campaigns')));support.append(shortcuts);
 host.replaceChildren(heading,split,support);view={company,profile};let busy=false,lastSaved=profile?.draft||{displayName:company.name,summary:'',products:'',websiteUrl:'',contactUrl:''},request=null;
 for(const [name,control]of Object.entries(fields))control.value=lastSaved[name]??(name==='category'?'OTHER':'');
 const input=()=>({...Object.fromEntries(Object.entries(fields).map(([name,control])=>[name,control.value])),media:mediaPicker?.value||[]});
 function draft(){return profileDraft(input());}
 function dirty(){try{const normalized={category:'OTHER',managerName:'',publicPhone:'',shopUrl:'',media:[],...lastSaved};return !view.profile||JSON.stringify(draft())!==JSON.stringify(profileDraft(normalized));}catch{return true;}}
 function notice(message,error=false){feedback.textContent=message;feedback.dataset.error=String(error);}
 function update(){
  if(!current())return;const saved=view.profile;
  badge.textContent=saved?.published?'공개 중':'비공개';savedNote.textContent=dirty()?'저장하지 않은 변경 내용':saved?'저장됨':'기업 소개를 작성해 주세요';
  const blocked=busy||mediaPicker?.uploading;save.disabled=blocked;refresh.disabled=blocked;picker.disabled=blocked;fieldset.disabled=busy;consent.disabled=blocked;mediaPicker?.setBusy(busy);
  unpublish.hidden=!saved?.published;unpublish.disabled=blocked;
  publishedNote.textContent=consent.checked?'저장과 함께 누구나 볼 수 있는 홈페이지에 반영됩니다.':saved?.published?'편집 내용만 저장하며 기존 공개 홈페이지는 그대로 유지됩니다.':'편집 내용만 비공개로 저장됩니다.';
  publicLink.replaceChildren();if(saved?.published){const a=link('공개된 기업 소개 페이지 열기',profileAddress(saved.slug),'');a.target='_blank';a.rel='noopener noreferrer';publicLink.append(a);const qrHost=el('span',undefined,'business-qr');qrHost.hidden=true;const qr=button('공개 주소 QR 보기',()=>{qrHost.hidden=!qrHost.hidden;if(!qrHost.hidden)renderLinkQr(qrHost,publicProfileUrl(saved.slug),{label:company.name+' 공개 홈페이지 QR 코드'});});publicLink.append(qr,qrHost);}
  try{renderCompany(previewContent,{...draft(),enterpriseName:company.name},{preview:true,assetPreviews:mediaPicker?.previews||new Map()});}catch{previewContent.replaceChildren(el('p','기업 이름과 링크를 확인하면 미리보기가 표시됩니다.','trial-note'));}
 }
 function key(operation,payload){const signature=JSON.stringify({operation,payload});if(request?.signature!==signature)request={signature,id:crypto.randomUUID()};return request.id;}
 function blocked(){return !current()||busy||mediaPicker?.uploading;}
 async function runOperation(operation,payload){
  const result=await client.communityMembership(operation,{requestId:key(operation,payload),...payload},{signal:controller.signal});
  if(!current())return null;
  const saved=readPrivateProfile(result?.profile,company.enterpriseId);if(!saved)throw Error('저장 결과를 다시 확인해 주세요.');
  view.profile=saved;lastSaved=saved.draft;request=null;return saved;
 }
 function startSave(){busy=true;notice('저장하고 있습니다.');update();}
 function finishSave(){if(current()){busy=false;update();}}
 function failSave(error,savedOnly=false){
  if(!current()||error.name==='AbortError')return;
  const detail=error.status===409?'다른 화면에서 내용이 변경됐습니다. 저장 내용을 다시 불러오고 확인해 주세요.':error.message||'같은 버튼으로 다시 시도해 주세요.';
  notice((savedOnly?'편집 내용은 저장했지만 공개 반영을 확인하지 못했어요. ':'')+detail,true);
  if(error.status===401&&error.authRequired!==false)login();
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();if(blocked())return;
  let payload;try{payload=draft();}catch(error){notice(error.message,true);return;}
  const applyPublic=consent.checked,needsSave=dirty();
  void (async()=>{
   let savedOnly=false;startSave();
   try{
    if(needsSave){if(!await runOperation('enterprise_profile_save',{enterpriseId:company.enterpriseId,...payload}))return;savedOnly=true;}
    if(applyPublic){
     const result=await runOperation('enterprise_profile_publish',{enterpriseId:company.enterpriseId,publish:true,expectedVersion:view.profile.version});
     if(!result)return;
     if(!result.published)throw Error('공개 여부를 다시 확인해 주세요.');
    }
    notice(applyPublic?'저장하고 공개 홈페이지에 반영했어요.':view.profile?.published?'편집 내용을 저장했어요. 공개 홈페이지는 그대로예요.':'비공개로 저장했어요.');
   }catch(error){failSave(error,savedOnly);}
   finally{finishSave();}
  })();
 });
 function changePublication(value){
  if(value!==false||blocked()||!view.profile?.published)return;
  void (async()=>{
   startSave();
   try{const result=await runOperation('enterprise_profile_publish',{enterpriseId:company.enterpriseId,publish:false,expectedVersion:view.profile.version});if(!result)return;
    if(result.published)throw Error('공개 중단 여부를 다시 확인해 주세요.');
    consent.checked=false;notice('공개를 중단했어요. 작성 중인 변경 내용은 그대로 유지돼요.');
   }catch(error){failSave(error);}
   finally{finishSave();}
  })();
 }
 for(const control of Object.values(fields))control.addEventListener('input',update);consent.addEventListener('change',update);update();

}
window.addEventListener('pagehide',clear);window.addEventListener('pageshow',event=>{if(event.persisted)void start();});void start();
