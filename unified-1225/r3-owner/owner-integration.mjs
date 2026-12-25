import {I} from './original-icons.mjs';
import {attachOwnerTabs} from './tab-layout.mjs?v=20261202-editor-parity';
import {createOwnerScopeGuard} from './owner-scope-guard.mjs?v=20261128-photo-failure-isolated';
import {mount} from './runtime/homepage.mjs?v=20261218-draft-preview';
export const OWNER_MENUS=Object.freeze([
 ['dashboard','관리 홈',null,'기존 저장·공개 관리'],['edit','홈페이지 편집',null,'기본 정보·사진·소개·진료 분야·병원 안내'],['basic','기본 정보','name','기존 정보 편집'],
 ['photos','사진·소개','introduction','대표 사진 · 사진 등록과 공개 · 동물병원 소개'],['care','진료 분야','careAreas','진료 분야 편집 · 의료진 상세 미연결'],
 ['news','동물병원 안내','notice','기존 단일 공지 편집 · 소식 목록 미연결'],['publication','미리보기·공개 상태',null,'기존 저장본·공개 관리'],
 ['health','건강관리실',null,'별도 연결 검수 전'],['booking','예약·문의',null,'별도 연결 검수 전'],['messages','보호자 대화',null,'별도 연결 검수 전']
]);
const hiddenOwnerMenus=new Set(['basic','photos','care','news','health','booking','messages']);
export async function mountR3Owner(host,client,{enabled=false,loadAddressRows,editorContract=null,verifyOwner,onLayoutReady,compactHeader=false,editOnly=false,isPilot=false}={}){
 if(!enabled)throw Error('R3_INTEGRATION_OFF');
 if(!client?.loggedIn||typeof client.request!=='function')throw Error('AUTHENTICATED_ADAPTER_REQUIRED');
 let alive=true,attempt=null;const active=()=>alive&&client.loggedIn&&attempt?.blocked!==true;
 const doc=host.ownerDocument,root=host.shadowRoot||host.attachShadow({mode:'open'});root.replaceChildren();
 const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('./clinic-shadow.css?v=20261201-25si-owner-header',import.meta.url).href;root.append(link);
 const frame=doc.createElement('div');frame.innerHTML=`<header class="owner-top"><div class="owner-brand"><span class="mark" aria-hidden="true">+</span><span><strong>닥터펫</strong><small>우리 동물병원 홈페이지 관리</small></span></div></header><div class="owner-layout"><aside class="owner-sidebar"><div class="scope-card"><small>현재 편집 중인 동물병원</small><strong data-scope-name>권한 확인 중</strong></div><span class="nav-label">HOMEPAGE</span><nav class="owner-nav" aria-label="원장 관리 메뉴">${OWNER_MENUS.map(([id,label,,state])=>`<button type="button" data-owner-tab="${id}" disabled ${hiddenOwnerMenus.has(id)?'hidden':''}>${I(({dashboard:"house",edit:"edit",basic:"edit",photos:"photo",care:"steth",news:"file",publication:"eye",health:"file",booking:"calendar",messages:"chat"})[id])}${label}${['health','booking','messages'].includes(id)?'<small>준비</small>':''}</button>`).join('')}</nav></aside><main class="owner-content"><div class="owner-page-head"><h1 data-title>홈페이지 관리</h1></div><p class="owner-scope-alert" data-section-note>저장과 공개는 별개입니다. 권한과 저장 내용을 확인한 뒤 이용할 수 있습니다.</p><section data-controller></section></main></div>`;
 if(compactHeader){
  frame.classList.add('owner-compact-header');
  frame.querySelector('.owner-page-head').append(frame.querySelector('.owner-nav'));
 }
 if(editOnly){
  frame.querySelector('.owner-nav').hidden=true;
  const style=doc.createElement('style');
  style.textContent=`
  .owner-page-head,[data-editor-title],.owner-nav,.owner-panel .panel-intro,[data-access-info],[data-clinic-share],[data-section-note][hidden]{display:none!important}
  .dp25-editor-form{width:100%;max-width:none;color:#0b1324}.owner-compact-header .owner-content{min-width:0;max-width:none;padding-inline:clamp(6px,1.4vw,18px)}
  [data-compact-publication]>h4,[data-compact-publication] [data-publish-review],[data-compact-publication] [data-first-draft-save],[data-compact-publication] [data-withdraw-review],[data-compact-publication] [data-open-member-homepage]{display:none!important}
  .dp-homepage-editor .dp25-editor-form fieldset{display:block;padding:0;border:0;min-width:0}
  .dp25-editor-fields{padding:10px 0 12px;border-bottom:1px solid #dce3ef}
  .dp25-editor-fields h2{font-size:1.1rem;margin:0 0 8px}
  .dp25-editor-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px 12px}
  .dp25-editor-grid label{display:grid;gap:3px;font-size:.9rem;min-width:0}
  .dp25-editor-grid label.wide{grid-column:1/-1}@media(min-width:1080px){.dp25-editor-fields:nth-of-type(2) .dp25-editor-grid{grid-template-columns:1.15fr 1fr 1fr}.dp25-editor-fields:nth-of-type(2) .dp25-editor-grid label.wide{grid-column:auto}}
  .dp25-editor-grid input,.dp25-editor-grid textarea{display:block;width:100%;min-height:36px;padding:6px 9px!important;border-radius:9px;resize:vertical}
  .dp25-editor-grid textarea{min-height:48px;overflow:hidden}
  .dp25-notice-editor{grid-column:1/-1;display:grid;gap:10px;min-width:0}
  .dp25-notice-editor textarea[hidden]{display:none!important}
  .dp25-notice-editor .text-button{justify-self:start}
  .dp25-notice-row{padding:10px 0;border-bottom:1px solid #d6e4ff}
  .dp25-notice-body{white-space:pre-wrap;margin:.3rem 0;overflow-wrap:anywhere}
  .dp25-notice-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
  .dp25-notice-editor [role=status]:empty{display:none}
  .dp25-care-choice-group{grid-column:1/-1;display:grid;gap:8px;font-size:.9rem}
  .dp25-care-choice-group textarea[hidden]{display:none!important}
  .dp25-care-options{display:flex;flex-wrap:wrap;gap:7px}
  .dp25-care-options label{display:inline-flex;align-items:center;gap:6px;border:1px solid #d6e4ff;border-radius:10px;padding:5px 9px;min-height:34px;cursor:pointer}
  .dp25-care-options label:has(:checked){background:#e8f0ff;border-color:#3b82f6;color:#1d4ed8}
  .dp25-editor-grid .dp25-care-options input{appearance:auto;display:inline-block;width:16px;min-height:16px;margin:0;padding:0!important;accent-color:#2563eb}
  .dp25-editor-form .controls{margin:10px 0 5px;gap:8px}
  .dp-homepage-editor [data-homepage-photos].photo-compact{padding:8px 0;background:#fff;border:0;border-bottom:1px solid #dce3ef;margin:6px 0}
  .homepage-photos.photo-compact .photo-upload{display:flex;background:none;border:0;min-height:0;padding:0;margin:6px 0;justify-content:flex-start}
  .homepage-photos.photo-compact .photo-grid{grid-template-columns:repeat(auto-fit,minmax(170px,220px));gap:8px}
  .homepage-photos.photo-compact .photo-grid:empty{display:none}
  .homepage-photos.photo-compact .photo-frame{max-height:105px}
  .homepage-photos.photo-compact .photo-heading h3{font-size:1.05rem}
  .photo-compact .photo-item-detail summary{padding:4px 8px;cursor:pointer;font-size:.84rem}
  .homepage-photos.photo-compact .photo-publication{border:0;padding:0;margin:7px 0}
  @media(max-width:500px){.dp25-editor-grid{grid-template-columns:1fr}}
  .owner-unified-editor{max-width:760px}
  @media(min-width:951px){
   .owner-compact-header>.owner-layout{width:100%;margin-inline:0}
   .owner-compact-header .owner-content{padding-inline:0}
   .owner-unified-editor{width:100%;max-width:none}
  }
  .owner-unified-editor fieldset>div[data-editor-page]+div[data-editor-page]{margin-top:8px}
  .owner-unified-editor .owner-panel{padding:14px 16px;margin-bottom:8px}
  .owner-unified-editor .owner-panel h2{font-size:1.12rem;margin:0 0 8px}
  .owner-unified-editor .editor-form{gap:8px 12px}
  .owner-unified-editor .editor-form input:not([type=file]),.owner-unified-editor .editor-form textarea{padding:7px 9px;min-height:34px}
  .photo-compact .photo-intro,.photo-compact .photo-eyebrow,.photo-compact .photo-storage-note,.photo-compact .photo-upload-symbol,.photo-compact .photo-upload strong,.photo-compact .photo-publication>div:first-child{display:none!important}
  .photo-compact .photo-upload{display:flex;flex-direction:row;flex-wrap:wrap;justify-content:flex-start;align-items:center;gap:8px;min-height:0;padding:8px 10px;text-align:left}
  .photo-compact .photo-upload p,.photo-compact .photo-status{padding:0;margin:0;font-size:.88rem;min-height:0}
  .photo-compact .photo-heading,.photo-compact .photo-grid,.photo-compact .photo-publication{margin:6px 0;padding:5px 0}
  .photo-compact .photo-publication-actions{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:8px}
  .photo-compact .photo-advanced{margin:5px 0;font-size:.84rem}
  .photo-compact .photo-advanced summary{cursor:pointer;width:fit-content}
  `;
  root.append(style);
 }
 root.append(frame);const panel=frame.querySelector('[data-controller]');
 // Only the public editor layout may appear before the member scope has been verified.
 if(onLayoutReady){
  if(link.sheet)onLayoutReady();
  else link.addEventListener('load',onLayoutReady,{once:true});
 }
 if(verifyOwner){
  try{await verifyOwner();}catch(error){root.replaceChildren();throw error;}
  if(!client.loggedIn){root.replaceChildren();return{dispose(){}};}
 }
 const recovery=doc.createElement('section');recovery.hidden=true;recovery.setAttribute('data-owner-recovery','');recovery.setAttribute('aria-label','홈페이지 관리 연결 복구');
 const retry=doc.createElement('button');retry.type='button';retry.textContent='홈페이지 관리 다시 연결';retry.setAttribute('data-owner-retry','');
 const recoveryNote=doc.createElement('p');recoveryNote.className='owner-note';recoveryNote.textContent='현재 원장 권한과 저장 내용을 다시 확인합니다. 앞선 저장·공개 요청을 자동으로 다시 보내지 않습니다.';
 recovery.append(retry,recoveryNote);panel.after(recovery);
 const title=frame.querySelector('[data-title]');
 const syncHeader=()=>{
  if(!active())return;
  const name=panel.querySelector('[data-hospital]')?.textContent;
  frame.querySelector('[data-scope-name]').textContent=name||'권한 확인 중';
  title.textContent=name?name+(editOnly?' 홈페이지 편집':' 홈페이지 관리'):(editOnly?'홈페이지 편집':'홈페이지 관리');

 };
 const observer=new MutationObserver(syncHeader);observer.observe(panel,{childList:true,subtree:true,characterData:true});
 if(editorContract)frame.querySelector('.owner-nav').setAttribute('aria-label','홈페이지 관리 메뉴');
 const note=frame.querySelector('[data-section-note]');
 const normalNote=editOnly?'':editorContract?'병원에서 승인한 편집·공개 권한으로 이용합니다. 저장과 공개는 별개입니다.':'저장과 공개는 별개입니다. 권한과 저장 내용을 확인한 뒤 이용할 수 있습니다.';
 const setTabs=enabled=>frame.querySelectorAll('[data-owner-tab]').forEach(button=>{button.disabled=!enabled||['health','booking','messages'].includes(button.dataset.ownerTab);});
 function stop(record){
  if(!record||record.closed)return;record.closed=true;
  record.tabs?.dispose();record.tabs=null;record.controller?.dispose();record.controller=null;
  if(record.guard?.dispose)record.guard.dispose();else record.guard?.invalidate();
 }
 function block(record,error,retryable){
  if(!alive||attempt!==record||record.closed||record.blocked)return;
  record.blocked=true;record.retryable=retryable;
  record.tabs?.dispose();record.tabs=null;record.controller?.dispose();record.controller=null;
  // Remove all private editor values/previews before offering a new read.
  // Pending save/publication journals belong to their original requests.
  panel.replaceChildren();setTabs(false);
  frame.querySelector('[data-scope-name]').textContent=retryable?'연결 다시 확인':'권한 확인 필요';
  frame.querySelector('[data-title]').textContent='홈페이지 관리';
  note.hidden=false;
  note.textContent=retryable?'홈페이지 관리 연결을 다시 확인해 주세요. 현재 편집과 공개는 잠겨 있으며, 저장 결과가 확인되지 않은 요청 기록은 보존합니다.':error?.identityChanged===true?'로그인 계정이 변경되었습니다. 현재 회원방에서 홈페이지 관리를 다시 열어 주세요.':'로그인 또는 현재 동물병원 권한을 다시 확인해 주세요. 저장 결과가 불확실한 요청은 기록을 보존합니다.';
  recovery.hidden=!retryable;retry.disabled=!retryable;
 }
 async function start(){
  if(!alive||attempt?.mounting&&!attempt.blocked)return;
  stop(attempt);const record={closed:false,blocked:false,retryable:false,mounting:true,guard:null,controller:null,tabs:null};attempt=record;
  panel.replaceChildren();panel.hidden=Boolean(onLayoutReady);recovery.hidden=true;retry.disabled=true;setTabs(false);note.hidden=editOnly;note.textContent=normalNote;
  frame.querySelector('[data-scope-name]').textContent='권한 확인 중';frame.querySelector('[data-title]').textContent='홈페이지 관리';
  if(!client.loggedIn){block(record,{status:401},false);record.mounting=false;return;}
  // Each explicit retry creates a new guard and a new controller. Its initial
  // read verifies the current owner context before showing a saved draft.
  record.guard=(editorContract?.createGuard??createOwnerScopeGuard)(client,{onDenied:error=>block(record,error,false),onRetryable:error=>block(record,error,true)});
  try{
   const controller=await mount(panel,record.guard.adapter,{contract:editorContract,compact:editOnly,isPilot});
   if(!alive||attempt!==record||record.closed||record.blocked){controller?.dispose();return;}
   if(!client.loggedIn){controller?.dispose();block(record,{status:401},false);return;}
   record.controller=controller;record.tabs=attachOwnerTabs(panel,frame,{loadAddressRows,initialTab:editOnly?'edit':'dashboard'});panel.hidden=false;setTabs(true);
  }catch(error){
   if(!alive||attempt!==record||record.closed||record.blocked)return;
   stop(record);observer.disconnect();root.replaceChildren();throw error;
  }finally{record.mounting=false;if(alive&&attempt===record&&record.retryable)retry.disabled=false;}
 }
 retry.addEventListener('click',()=>{if(alive&&attempt?.blocked&&attempt.retryable)void start();});
 await start();
 return{dispose(){if(!alive)return;alive=false;stop(attempt);observer.disconnect();panel.replaceChildren();root.replaceChildren();}};
}
