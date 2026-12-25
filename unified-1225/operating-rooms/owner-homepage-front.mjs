import {pilotHomepageHistoryState,isPilotEditorState} from './pilot-homepage-history.mjs?v=20261202-clinic-aliases';
import {verifiedMemberName} from './compact-header.mjs?v=20261204-ezi-wrap';
import {PILOT_OWNER_ROOM} from '../login/owner-homepage-entry.mjs?v=20261201-25si-editor';
import {readClinicBaseline} from '../clinic-baseline-public.mjs?v=20261202-angri';
import {ANGRI_CLINIC_ID,clinicPilotHref,sharedPublishedClinicHref} from '../clinic-public-navigation.mjs?v=20261202-angri';
import {readDirectoryShareProof,shareMessage,copyShareText} from '../clinic-share/clinic-link.mjs?v=20261202-clinic-aliases';
const clinicId='310000001019980001';
const clinicName='25시동물병원';
const publicUrl=clinicPilotHref(clinicId);
export const RETURN_TO_PILOT_HOME='dp25-homepage-return';
export const RESTORE_PILOT_VIEW='dp25-homepage-restore';
export function usesPilotHomepageFront(room){return room?.kind==='hospital'&&room.isOwner===true&&room.roomId===PILOT_OWNER_ROOM;}
export function pilotOwnerGreeting(profile,room){const name=verifiedMemberName(profile,room?.personId).replace(/(?:\s*원장님|\s*원장|님)$/u,'').trim();return name?name+' 원장님':'원장님';}
export function pilotPublicUrl(proof){return proof?.managementId===clinicId&&proof.publiclyAvailable===true&&proof.aliasReady===true&&proof.url===publicUrl?publicUrl:null;}
export function usesSharedHomepageFront(room){return room?.kind==='hospital'&&room.isOwner===true&&typeof room.roomId==='string'&&!!room.roomId;}
export function sharedHomepageTarget(status,proof){
 if(status?.schema!=='DP01_PUBLICATION_STATUS_V1'||status.state!=='PUBLISHED'||!Number.isSafeInteger(status.revision)||status.revision<1||typeof status.official?.name!=='string'||!status.official.name.trim())return null;
 const id=status.managementId;
 if(!proof||proof.managementId!==id||proof.publiclyAvailable!==true)return null;
 return sharedPublishedClinicHref(id);
}
const markup=`<style>
.dp-main:has(> [data-owner-view]:not([hidden]) [data-pilot-homepage-front]){max-width:none!important;width:100%;min-width:0;padding:clamp(9px,1.5vw,22px)!important}
.dp25front{--ink:#0b1324;--muted:#1d4ed8;--purple:#2563eb;--deep:#1e3a8a;--line:#dce3ef;--soft:#f1f6ff;box-sizing:border-box;color:var(--ink);width:100%;max-width:none;min-width:0;word-break:keep-all}
.dp25front [hidden]{display:none!important}
.dp25-home-grid{display:grid;grid-template-columns:minmax(0,1.22fr) minmax(0,1fr);grid-template-areas:"welcome share" "edit share";align-items:start;gap:clamp(10px,1.15vw,16px)}
.dp25-home-grid:not(:has([data-front-share]:not([hidden]))){grid-template-columns:1fr;grid-template-areas:"welcome" "edit"}
.dp25-card{position:relative;min-width:0;border:1px solid var(--line);border-radius:18px;background:#fff;padding:clamp(15px,1.55vw,24px)}
.dp25-welcome{grid-area:welcome;display:grid;grid-template-columns:minmax(0,1.04fr) minmax(0,1fr);gap:clamp(11px,1.3vw,20px);align-items:center;background:linear-gradient(130deg,#f1f6ff,#eef4ff);border-color:#d6e4ff}
.dp25-person{margin:0!important;color:#2563eb!important;font-size:clamp(1rem,1.45vw,1.25rem);font-weight:850}
.dp25-cover{width:100%;height:auto;aspect-ratio:3/2;object-fit:contain;border-radius:12px;display:block;background:#e8f0ff}
.dp25-share-card{grid-area:share;align-self:stretch}
.dp25-share-message{min-width:0;padding:10px 12px 12px;border:1px solid var(--line);border-radius:12px;background:#f1f6ff;margin-top:10px}
.dp25-share-message .dp25-btn{margin-top:8px}
.dp25-edit-copy p{margin:3px 0 0}
.dp25-welcome .dp25-name{margin:0 0 8px}
.dp25-welcome h1{font-size:clamp(1.32rem,2.15vw,2rem);line-height:1.28}

.dp25front h1{max-width:18em;font-size:clamp(1.4rem,2.25vw,2.2rem);letter-spacing:-.058em;line-height:1.24;margin:7px 0 3px!important;color:var(--ink)}
.dp25front h2{font-size:clamp(1.12rem,1.55vw,1.45rem);letter-spacing:-.045em;margin:0!important;color:var(--ink)}
.dp25-card p{color:var(--muted);margin:5px 0;line-height:1.5}.dp25-name{font-size:.9rem;font-weight:800;color:var(--purple)!important}
.dp25-actions{display:flex;flex-wrap:wrap;gap:8px;margin:13px 0 0}
.dp25front a.dp25-btn,.dp25front button.dp25-btn{font:inherit;font-weight:750;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;border:1px solid #a8c5fb;border-radius:10px;padding:7px 14px;color:var(--deep);background:#fff;cursor:pointer}
.dp25front .dp25-btn.primary{background:var(--purple);border-color:var(--purple);color:#fff}
@media(hover:hover){
 .dp25front :is(a,button).dp25-btn:not(:disabled):not([aria-busy="true"]):hover{background:#eef4ff;border-color:#3b82f6;color:#1e3a8a}
 .dp25front :is(a,button).dp25-btn.primary:not([aria-busy="true"]):hover{background:#1d4fd7;border-color:#1d4fd7;color:#fff}
}
.dp25front :is(a,button).dp25-btn:is(:active,[aria-busy="true"]):not(:disabled){background:#1d4fd7;border-color:#1d4fd7;color:#fff;box-shadow:inset 0 0 0 2px #ffffff3a}
.dp25front button.dp25-btn[aria-busy="true"]{cursor:progress}

.dp25-greeting{white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;margin:0!important;color:var(--ink)!important;font-size:.94rem;line-height:1.5}
.dp25-card [data-front-message]{margin:0;font-size:.88rem}.dp25-card [data-front-message]:not(:empty){margin-top:7px}
.dp25-edit{grid-area:edit;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:8px 14px;background:#fcfaff;padding-block:13px}
.dp25front [data-front-workspace] > .dp25-editor-hello{display:grid!important;grid-template-columns:minmax(0,1fr);gap:4px;justify-items:start;align-items:start;margin-top:0;background:linear-gradient(118deg,#f1f6ff,#fff);padding-block:clamp(12px,1.6vw,20px)}.dp25-editor-hello h1{font-size:clamp(1.35rem,2.5vw,2.14rem)}.dp25-editor-target{margin-top:.5rem}.dp25front :focus-visible{outline:3px solid var(--purple);outline-offset:3px}
.dp25-editor-target :is([data-access-info],[data-clinic-share],.panel-intro){display:none!important}
@media(min-width:951px){
 .dp25front [data-front-workspace] > .dp25-editor-hello{grid-template-columns:minmax(0,1fr) auto;column-gap:16px}
 .dp25-editor-hello>[data-front-live-view]{grid-column:2;grid-row:1 / 4;justify-self:end;align-self:end}
 .dp25-home-grid:has(>[data-front-share]:not([hidden])){grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:"welcome share" "edit edit"}
 .dp25-home-grid:has(>[data-front-share]:not([hidden]))>.dp25-welcome{align-self:stretch}
 .dp25-home-grid>.dp25-edit{justify-content:space-between;padding-block:10px}
 .dp25-share-message{margin-top:7px;padding-block:9px}
 .dp25-share-message .dp25-btn{margin-top:6px}
 .dp25-home-info{margin-block-start:12px}
 .dp25-home-info>.dr-benefits-intro{margin-block:0 10px}
 .dp25-home-info>.dr-public-stats{margin-block:0 10px}
 .dp25-home-info>.dp-source-list{display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:12px;min-height:48px;margin:0!important;padding-inline:12px!important}
 .dp25-home-info .dp-source-heading{margin:0!important;padding:0!important}
 .dp25-home-info .dp-source-heading h2{font-size:.8rem;background:#e8f0ff;border-radius:6px;padding:3px 8px}
 .dp25-home-info .dp-source-window{min-width:0}
}
@media(max-width:950px){.dp25-home-info{display:none}.dp25-home-grid{grid-template-columns:1fr;grid-template-areas:"welcome" "share" "edit"}}
@media(max-width:530px){.dp25-welcome{grid-template-columns:1fr}.dp25-cover{max-height:190px;background:#e8f0ff}.dp25-edit{align-items:flex-start}}
</style><div class="dp25front"><div class="dp25-home-grid" data-front-home><section class="dp25-card dp25-welcome" aria-labelledby="dp25-head"><div class="dp25-welcome-content"><p class="dp25-name" data-front-clinic>무료 동물병원 홈페이지</p><p class="dp25-person"><span data-front-owner>원장님</span> <span aria-hidden="true">💜</span></p><h1 id="dp25-head" tabindex="-1" data-front-heading>내 병원 홈페이지</h1>
<p data-front-intro role="status">소개, 사진, 공지를 편집할 수 있어요.</p>
<div class="dp25-actions" data-front-view-wrap hidden><a class="dp25-btn primary" data-front-view>우리 병원 홈페이지 보기</a></div>
</div><img class="dp25-cover" src="/unified-1225/assets/clinic-homepage/care-pets-v1.webp" alt="" width="1200" height="800" loading="lazy"></section><section class="dp25-card dp25-share-card" data-front-share hidden aria-labelledby="dp25-share-heading">
<h2 id="dp25-share-heading"><span aria-hidden="true">💬</span> 보호자에게 알려주세요</h2>
<p>아래 안내를 복사해서 카카오톡이나 SNS로 보내 주세요.</p>
<div class="dp25-share-message"><p class="dp25-greeting" data-front-greeting tabindex="0"></p>
<button type="button" class="dp25-btn" data-front-copy>보호자 안내 복사</button>
<p role="status" data-front-message></p></div></section>
<section class="dp25-card dp25-edit" aria-labelledby="dp25-edit-heading"><div class="dp25-edit-copy"><h2 id="dp25-edit-heading"><span aria-hidden="true">✨</span> <span data-front-edit-heading>원장님, 우리 병원 홈페이지를 꾸며볼까요?</span></h2><p>바꾸고 싶은 부분만 편하게 수정해 주세요.</p><p data-front-edit-status role="status" hidden></p></div><button class="dp25-btn" type="button" data-front-edit>홈페이지 편집</button></section>
</div><section class="dp25-home-info" data-front-info aria-label="닥터펫 정보"></section><div data-front-workspace hidden><header class="dp25-card dp25-editor-hello" aria-labelledby="dp25-editor-greeting"><p class="dp25-person"><span data-front-workspace-owner>원장님</span> <span aria-hidden="true">💜</span></p><h1 id="dp25-editor-greeting">우리 병원 홈페이지를 꾸며볼까요?</h1><p data-front-editor-help>소개, 사진, 공지 중 바꾸고 싶은 것만 편하게 고쳐주세요.</p><a class="dp25-btn" data-front-live-view hidden>우리 병원 홈페이지 보러 가기</a></header><section class="dp25-editor-target" id="dp25-inline-editor" tabindex="-1" aria-label="홈페이지 편집기"></section></div></div>`;
export function mountPilotHomepageFront({host,room,isCurrent,onLayoutReady,mountEditor,mountOverviewInfo,readOwnerProfile,readPublication,readProof=readDirectoryShareProof,copy=copyShareText}){
 if(!usesSharedHomepageFront(room)||!isCurrent())throw Error('PILOT_OWNER_REQUIRED');
 const doc=host.ownerDocument;const root=doc.createElement('section');root.innerHTML=markup;host.replaceChildren(root);
 root.dataset.pilotHomepageFront='';
 const q=s=>root.querySelector(s),alive=()=>!disposed&&isCurrent()&&root.isConnected;
 mountOverviewInfo?.(q('[data-front-info]'),room);
 let disposed=false,loading=false,editor=null,url=null,editorIntent=null;
 const home=q('[data-front-home]'),workspace=q('[data-front-workspace]'),info=q('[data-front-info]'),heading=q('#dp25-head');
 const history=doc.defaultView?.history,liveView=q('[data-front-live-view]'),editButton=q('[data-front-edit]'),copyButton=q('[data-front-copy]'),editStatus=q('[data-front-edit-status]');
 const text=q('[data-front-intro]'),view=q('[data-front-view]'),greeting=q('[data-front-greeting]'),title=q('[data-front-heading]'),editTitle=q('[data-front-edit-heading]'),message=q('[data-front-message]'),target=q('#dp25-inline-editor');
 let owner='원장님',name=usesPilotHomepageFront(room)?clinicName:(room.name?.trim()||'우리 병원'),lookup=0;
 const isPilot=usesPilotHomepageFront(room);
 function updateGreetings(){
  q('[data-front-owner]').textContent=owner;
  q('[data-front-workspace-owner]').textContent=owner;
  q('[data-front-clinic]').textContent=name+' · 무료 동물병원 홈페이지';
  q('[data-front-editor-help]').textContent=(url||isPilot?'소개·사진·공지는 저장하면 보호자 홈페이지에 보여요.':'소개·사진·공지를 여기서 편하게 바꿔보세요.');
  title.textContent=url?name+' 홈페이지가 드디어 준비됐어요!':name+' 홈페이지 관리';
  editTitle.textContent=owner+', 우리 병원 홈페이지를 꾸며볼까요?';
  liveView.textContent=name+' 홈페이지 보러 가기';
 }
 updateGreetings();
 if(typeof readOwnerProfile==='function')void Promise.resolve().then(()=>alive()?readOwnerProfile():null).then(profile=>{
   if(!alive())return;owner=pilotOwnerGreeting(profile,room);updateGreetings();
 },()=>{});
 let copying=false;
 copyButton.onclick=async()=>{
  if(!alive()||!url||copying)return;
  copying=true;copyButton.setAttribute('aria-busy','true');
  let copied=false;try{copied=await copy(shareMessage({name,url,careEnabled:isPilot||url===clinicPilotHref('386000001020110005')}),{clipboard:doc.defaultView?.navigator?.clipboard,document:doc});}catch{}
  finally{copying=false;copyButton.removeAttribute('aria-busy');}
  if(!alive()||!url||home.hidden)return;

  message.textContent=copied?'보호자에게 보낼 안내를 복사했어요.':'안내 문구를 선택했어요. 직접 복사해 주세요.';
  if(!copied){
   greeting.focus();const selection=doc.getSelection?.();
   if(selection){const range=doc.createRange();range.selectNodeContents(greeting);selection.removeAllRanges();selection.addRange(range);}
  }
 };
 const openPublishedHomepage=e=>{
  if(!alive()||!url){e.preventDefault();return;}
  if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||(e.button!=null&&e.button!==0))return;
  const location=doc.defaultView?.location;
  if(typeof location?.assign==='function'){e.preventDefault();location.assign(url);}
 };
 view.onclick=openPublishedHomepage;
 const top=()=>doc.defaultView?.scrollTo({top:0,behavior:'instant'});
 const showHome=()=>{
  if(!alive())return;
  editorIntent=null;editButton.removeAttribute?.('aria-busy');workspace.hidden=true;home.hidden=false;info.hidden=false;heading.focus({preventScroll:true});top();
  if(!isPilot)refreshPublic();
 };
 const returnToHome=()=>{
   if(!alive())return;
   if(isPilotEditorState(history?.state,room.roomId)){history.back();return;}
   showHome();
 };
 root.addEventListener(RETURN_TO_PILOT_HOME,returnToHome);
 root.addEventListener(RESTORE_PILOT_VIEW,event=>{if(event.detail?.editing===true)void openEditor(false);else showHome();});
 liveView.onclick=openPublishedHomepage;
 function revealEditor(){
  if(!alive()||!editorIntent||!editor)return;
  editStatus.hidden=true;
  if(editorIntent.record&&!isPilotEditorState(history?.state,room.roomId)){const state=pilotHomepageHistoryState(history?.state,true,room.roomId);if(state)history.pushState(state,'');}
  home.hidden=true;info.hidden=true;workspace.hidden=false;top();target.focus({preventScroll:true});
 }
 async function openEditor(record=true){
  if(!alive())return;
  editorIntent={record};editStatus.hidden=true;
  if(editor){revealEditor();return;}
  if(loading){editButton.setAttribute('aria-busy','true');return;}
  // Prepare the real editor without replacing the currently visible home.
  loading=true;editButton.setAttribute('aria-busy','true');
  editStatus.textContent='편집기를 여는 중입니다. 저장된 내용과 편집 권한을 확인하고 있어요.';editStatus.hidden=false;
  try{
   const instance=await mountEditor(target,alive);
   if(!alive()){instance?.dispose?.();return;}
   editor=instance;revealEditor();
  }catch{
   if(alive()&&editorIntent){editStatus.textContent='편집기를 열지 못했어요. 홈페이지 편집을 다시 눌러 주세요.';editStatus.hidden=false;}
  }finally{loading=false;editButton.removeAttribute?.('aria-busy');}
 }
 q('[data-front-edit]').onclick=()=>openEditor();
 onLayoutReady?.();
 if(isPilotEditorState(history?.state,room.roomId))void openEditor(false);
 function refreshPublic(){
  const run=++lookup;
  if(!isPilot){url=null;liveView.hidden=q('[data-front-share]').hidden=q('[data-front-view-wrap]').hidden=true;view.removeAttribute?.('href');liveView.removeAttribute?.('href');}
  void Promise.resolve().then(async()=>{
   if(isPilot)return pilotPublicUrl(await readProof(clinicId));
   const state=await readPublication?.();
   const id=state?.managementId;
   if(!alive()||run!==lookup||!sharedPublishedClinicHref(id))return null;
   if(id===ANGRI_CLINIC_ID&&state.schema==='DP01_PUBLICATION_STATUS_V1'&&state.state==='NONE'){
    return await readClinicBaseline(id)?sharedPublishedClinicHref(id):null;
   }
   if(state.state!=='PUBLISHED')return null;
   return sharedHomepageTarget(state,await readProof(id));
  }).then(result=>{
   if(!alive()||run!==lookup)return;url=result;updateGreetings();
   if(!url){text.textContent=isPilot?'공개 주소를 확인하지 못했어요. 홈페이지는 계속 편집할 수 있어요.':'공개가 확인되면 이곳에서 보호자에게 보낼 안내를 복사할 수 있어요.';return;}
   text.textContent='우리 병원 홈페이지 한번 보러 갈까요?';
   greeting.textContent=shareMessage({name,url,careEnabled:isPilot||url===clinicPilotHref('386000001020110005')});
   view.setAttribute('href',url);liveView.setAttribute('href',url);
   liveView.hidden=q('[data-front-share]').hidden=q('[data-front-view-wrap]').hidden=false;
  },()=>{if(alive()&&run===lookup)text.textContent='공개 주소를 확인하지 못했어요. 홈페이지는 계속 편집할 수 있어요.';});
 }
 refreshPublic();
 return {dispose(){disposed=true;url=null;editor?.dispose?.();root.remove();}};
}
