import {mountOwnerIntakeCases} from './owner-intake-cases.mjs?v=20261210-owner-flow';
import {mountOwnerIntakeSummary,ownerIntakeLabel,ownerIntakeArrivalLabel} from './owner-intake-summary.mjs?v=20261210-owner-flow';
import {mountOwnerCareManagement} from './owner-care-management.mjs?v=20261129-care-all-clinics';
import {OWNER_HANDHELD_QUERY,mountOwnerMobileChatKeyboard} from './owner-mobile-chat-keyboard.mjs?v=20261129-owner-handset-layout';
import {mountEziEdgeHandles} from './ezi-floating-pointer.mjs';
import {mountEziGuardianShare} from './direct-owner-share.mjs?v=20261203-care-preview-copy';
const worker='https://drpet.kr';
const EZI_POPUP_WIDTH=600;
const phoneLabel=phone=>String(phone??'').replace(/^(010)(\d{4})(\d{4})$/,'$1-$2-$3');
const roomId=/^pair-[a-f0-9]{32}$/;
const uid=/^[a-f0-9-]{36}$/;
const apiPath=/^\/api\/(?:chat-text|voice-preview|pet-cards|bookings|news|messages(?:\?id=[a-f0-9-]{36})?|media(?:\/[a-f0-9-]{36})?)$/;
export function ownerInlineChatHeight(viewportHeight,documentTop){
 const available=Math.floor(viewportHeight-documentTop-12);
 return Number.isFinite(available)?Math.max(300,available):null;
}
export function mountDirectOwnerTabs({view,client,isCurrent,clinic,hospitalName='우리 동물병원',careDock,careContext,careStyle='',publicationPending=false}){
 if(!/^[0-9]{18}$/.test(clinic))throw new Error('CARE_CLINIC_REQUIRED');
 const doc=view.ownerDocument,win=doc.defaultView, life=new AbortController();
 const current=()=>!life.signal.aborted&&isCurrent()&&client.signedIn;
 const make=(tag,label,parent)=>{const node=(parent?.ownerDocument||doc).createElement(tag);node.textContent=label;if(parent)parent.append(node);return node;};
 function appendIntake(parent,{textIntake,voiceIntake}){
  const isText=textIntake?.status==='ready'&&(!voiceIntake||!validDate(voiceIntake.sentAt)||textIntake.sentAt>voiceIntake.sentAt);
  const intake=isText?textIntake:voiceIntake;
  if(intake?.status==='pending'||intake?.status==='processing'){
   make('span','보호자 문의 정리 중',parent).className='gc-voice-intake';
   return;
  }
  if(intake?.status==='failed'){
   make('span','보호자 음성 · 대화에서 듣기',parent).className='gc-voice-intake';
   return;
  }
  if(intake?.status!=='ready'||typeof intake.summary!=='string')return;
  const summary=intake.summary.trim();
  if(!summary)return;
  const note=make('span','',parent);note.className='gc-voice-intake gc-intake-ready';
  make('b','보호자 문의',note);
  if(validDate(intake.sentAt)){
   const time=make('time','전송 '+intakeDateFormat.format(intake.sentAt),note);
   time.dateTime=new Date(intake.sentAt).toISOString();
  }
  make('span',summary,note).className='gc-intake-summary';
  return intake.sentAt;
 }
 const section=make('section','');section.className='gc-panel';section.dataset.eziInbox='1';section.setAttribute('aria-label','보호자 문의 관리');
 view.querySelector('.gc-hero').after(section);
 const shareHost=make('div','');section.after(shareHost);
 mountEziGuardianShare(shareHost,{clinic,hospitalName,isCurrent:current,signal:life.signal,clipboard:win.navigator.clipboard,navigate:url=>win.location.assign(url),publicationPending});
 const nav=make('div','',section);nav.className='gc-actions';nav.style.marginTop='0';
 const button=(label,parent)=>{const b=make('button',label,parent);b.type='button';b.className='gc-button';return b;};
 const inbox=button('문의함',nav),guardians=button('보호자 목록',nav),chats=button('채팅 모아보기',nav),refresh=button('새로고침',nav);
 const bookings=button('예약 관리',nav),caseTab=button('예약 문진·상담',nav),news=button('우리 병원 소식',nav);
 nav.insertBefore(bookings,refresh);nav.insertBefore(caseTab,refresh);nav.insertBefore(news,refresh);
 const inboxCount=make('span','',inbox),guardianCount=make('span','',guardians),intakeCount=make('span','',caseTab);
 for(const badge of [inboxCount,guardianCount,intakeCount]){badge.className='gc-tab-count';badge.hidden=true;}
 function updateIntakeCount(count){
  const valid=Number.isSafeInteger(count)&&count>0;
  intakeCount.hidden=!valid;intakeCount.textContent=valid?' '+count+'건':'';
  intakeCount.title=valid?'확인 전 문진·상담 '+count+'건':'';
  caseTab.setAttribute('aria-label',valid?'예약 문진·상담 확인 전 '+count+'건':'예약 문진·상담');
 }
 function updateCounts(counts){
  updateIntakeCount(counts?.intakePending);
  if(!Number.isSafeInteger(counts?.unread)||counts.unread<0||!Number.isSafeInteger(counts?.registered)||counts.registered<0)return;
  inboxCount.textContent=' '+counts.unread+'건';guardianCount.textContent=' '+counts.registered+'명';
  inboxCount.hidden=guardianCount.hidden=false;
  inboxCount.title='안 읽은 문의 '+counts.unread+'건';guardianCount.title='총 등록 보호자 '+counts.registered+'명';
  inbox.setAttribute('aria-label','문의함 안 읽은 문의 '+counts.unread+'건');guardians.setAttribute('aria-label','보호자 목록 총 등록 '+counts.registered+'명');
 }
 const search=make('input','',nav);search.className='gc-owner-search';search.type='search';search.placeholder='보호자 이름·아이 이름·전화번호 검색';search.setAttribute('aria-label','보호자 목록 검색');search.maxLength=65;search.oninput=()=>draw();
 const sortLabel=make('label','정렬 ',section);sortLabel.className='gc-guardian-sort';sortLabel.hidden=true;
 const sort=make('select','',sortLabel);sort.setAttribute('aria-label','보호자 정렬');
 for(const [value,label] of [['recent','최근 등록순'],['name','이름순']]){const option=make('option',label,sort);option.value=value;}
 sort.onchange=()=>draw();
 const archivedToggle=button('숨긴 보호자 보기',section);archivedToggle.hidden=true;
 archivedToggle.style.cssText='margin:6px 0 6px 6px;min-height:34px;padding:5px 9px;font-size:13px';
 let showArchived=false,archivedRows=null,archivedPending=false,archivedMore=false;
 archivedToggle.onclick=()=>{
  if(tab!=='guardians')return;
  showArchived=!showArchived;feedback.textContent='';
  if(selected)closeCollection();
  draw();
  if(showArchived)void loadArchived();else void load();
 };
 const handheld=win.matchMedia(OWNER_HANDHELD_QUERY);
 handheld.addEventListener?.('change',()=>draw(),{signal:life.signal});
 const status=make('p','',section);status.setAttribute('role','status');
 const feedback=make('p','',section);feedback.setAttribute('role','status');
 if(publicationPending){
  section.dataset.careActivation='awaiting-publication';inbox.classList.add('gc-main');
  inbox.setAttribute('aria-pressed','true');guardians.setAttribute('aria-pressed','false');chats.setAttribute('aria-pressed','false');
  for(const item of [inbox,guardians,chats,bookings,caseTab,news,refresh,search,sort,archivedToggle])item.disabled=true;
  status.textContent='홈페이지를 공개하면 같은 화면에서 보호자 문의함과 등록 목록이 열려요.';
  return {dispose(){life.abort();section.remove();shareHost.remove();}};
 }
 const badge=make('span','',bookings);badge.className='gc-tab-count';badge.hidden=true;
 const managementHost=make('div','',section);
 const caseHost=make('section','',section);caseHost.setAttribute('aria-label','예약 문진·상담 목록');
 const caseList=mountOwnerIntakeCases({host:caseHost,active:()=>current()&&tab==='intakeCases',
  request:options=>client.directCareOwnerRequest(clinic,null,'/intake-cases',{...options,signal:life.signal}),
  openCase:(row,trigger)=>openChat({id:row.roomId,name:row.guardianName},trigger,row.caseId)});
 caseTab.onclick=()=>switchTab('intakeCases');
 const management=mountOwnerCareManagement({host:managementHost,badge,active:current,
  request:(path,options)=>client.directCareOwnerRequest(clinic,null,path,{...options,signal:life.signal}),
  readPets:async room=>{
   const result=await client.directCareOwnerRequest(clinic,room,'/api/pet-cards',{signal:life.signal});
   if(!result.ok)throw new Error('PET_PROFILE_READ_FAILED');
   return result.json();
  },
  openChat:openBookingChat});
 bookings.onclick=()=>switchTab('bookings');news.onclick=()=>switchTab('news');
 const list=make('div','',section),dialog=make('dialog','',section);
 const style=make('style',`
 dialog.gc-intake-case-dialog[open]:not(.gc-owner-handheld){display:flex;flex-direction:column;height:min(88dvh,780px);box-sizing:border-box}
 dialog.gc-intake-case-dialog>iframe{flex:1 1 0;min-height:0}
 .gc-intake-card{flex:0 0 auto;min-height:0;max-height:29dvh;overflow:auto;padding:3px 7px;margin:3px 2px;border:1px solid #d6e4ff;border-radius:8px;background:white;color:#1e3a8a;font-size:13px}
 .gc-intake-line{display:flex;align-items:center;gap:5px;min-width:0;min-height:21px;white-space:nowrap}
 .gc-intake-line>span:first-child,.gc-intake-line>strong:first-child{overflow:hidden;text-overflow:ellipsis;min-width:0}
 .gc-intake-line>a,.gc-intake-state,.gc-intake-toggle{flex:none}
 .gc-intake-line>a{color:#1d4ed8}.gc-intake-state{margin-left:auto;background:#e8f0ff;padding:1px 5px;border-radius:6px}
 .gc-intake-arrival{display:inline-flex;align-items:center;gap:4px;background:#fff0f3;color:#870b27!important;border:1px solid #a11232;border-radius:6px;padding:2px 6px;font:850 14px/1.25 system-ui;white-space:nowrap}
 .gc-intake-arrival::before{content:'!';display:inline-grid;place-items:center;border-radius:50%;width:1.05em;height:1.05em;background:#a11232;color:#fff;font-weight:900}
 .gc-chat-row .gc-intake-arrival{margin:3px 0 0 6px}
 @media(max-width:360px){.gc-intake-line .gc-intake-arrival{font-size:12px;padding-inline:3px}}

 .gc-intake-toggle{margin-left:auto;border:1px solid #d6e4ff;border-radius:5px;background:#f1f6ff;color:#1d4ed8;padding:2px 5px;line-height:1.4;font-size:12px}
 .gc-intake-order-note{color:#1d4ed8;font-size:13px}.gc-intake-case{width:100%;margin:6px 0;min-height:60px;text-align:left;overflow-wrap:anywhere}
 .gc-intake-case-lead{display:flex;align-items:center;justify-content:space-between;gap:7px}.gc-intake-case-lead .gc-intake-arrival{margin:0;font-size:12px}.gc-intake-case-meta{display:block;color:#1d4ed8;font-size:13px;margin-top:4px}
 .gc-intake-case-dialog .gc-intake-card[data-expanded=true]{max-height:42dvh}
 @media(max-width:470px){.gc-intake-case-lead{gap:4px}.gc-intake-case-meta{line-height:1.45}.gc-intake-case-dialog .gc-intake-card[data-expanded=true]{max-height:38dvh}}

 .gc-owner-search{flex:1 0 100%;width:100%;min-width:0;margin-top:0}
 @media(min-width:761px){.gc-owner-search{flex:1 1 155px;width:auto;max-width:340px;min-height:39px;margin:0}}
 .gc-tab-count{font-size:.83em;font-weight:800;white-space:nowrap}
 .gc-chat-split{display:grid;grid-template-columns:minmax(0,var(--gc-chat-rail,30%)) 12px minmax(0,1fr);gap:5px;margin-top:12px}
 @media(min-width:761px){
  .gc-chat-split[data-selected] .gc-chat-rail{max-height:var(--gc-list-viewport,75dvh)}
  .gc-chat-split:not([data-handheld])[data-selected] [data-inline-chat]:not(.gc-chat-overlay)>iframe{display:block;height:var(--gc-chat-viewport,min(70dvh,650px))!important}
 }
 .gc-chat-split[hidden]{display:none}.gc-chat-rail{min-width:0;max-height:75dvh;overflow:auto;border:1px solid #d6e4ff;border-radius:14px;padding:8px}
 .gc-chat-rail .gc-chat-row{display:block;width:100%;padding:12px 10px;margin:0;border:0;border-bottom:1px solid #e8f0ff;background:#fff;text-align:left;color:#1e3a8a;font:inherit;cursor:pointer;overflow-wrap:anywhere}
 .gc-chat-row[aria-pressed=true]{background:#f1f6ff;border-radius:8px}.gc-chat-row:focus-visible{outline:2px solid #2563eb;outline-offset:-2px}
 .gc-chat-row strong,.gc-chat-row time{display:block}.gc-chat-row time{color:#1d4ed8;font-size:12px;margin-top:4px}
 .gc-chat-unread{display:inline-block;margin-left:6px;padding:2px 6px;border-radius:12px;background:#e8f0ff;color:#1d4ed8;font-size:11px;font-weight:800}
 .gc-chat-split > button.gc-chat-divider{appearance:none;box-sizing:border-box;inline-size:12px;min-inline-size:0;max-inline-size:12px;min-block-size:0;margin:0;background:transparent!important;border:0;border-radius:8px;box-shadow:none!important;cursor:col-resize;touch-action:none;position:relative;align-self:stretch;justify-self:center;padding:0}
 .gc-chat-divider::after{content:'';position:absolute;left:5px;top:50%;width:2px;height:24px;background:#2563eb;border-radius:5px;transform:translateY(-50%)}
 .gc-chat-divider:focus-visible{outline:2px solid #2563eb}.gc-chat-popout{white-space:nowrap}
 .gc-chat-read{display:inline-block;margin-left:6px;color:#1d4ed8;font-size:11px;font-weight:650}
 .gc-voice-intake{display:block;margin-top:6px;color:#1d4ed8;font-size:13px;line-height:1.5;overflow-wrap:anywhere}
 .gc-intake-ready{padding:8px 10px;border-inline-start:3px solid #33845b;border-radius:8px;background:#e4f4ea;color:#20392d}
 .gc-intake-ready>b{color:#185a3d;font-size:14px;font-weight:750}
 .gc-intake-summary{display:block;white-space:normal;overflow-wrap:anywhere;font-size:16px;line-height:1.5}
 .gc-voice-intake time{display:inline-block;color:#1d4ed8;font-size:12px;margin-left:6px}
 .gc-chat-detail{min-width:0;border:1px solid #d6e4ff;border-radius:14px;padding:8px}.gc-chat-empty{margin:12px;color:#1d4ed8}
 .gc-inbox-chat-ready{min-height:148px;display:grid;grid-template-rows:auto 1fr auto;gap:6px;padding:8px}
 .gc-inbox-chat-ready h2{font-size:16px;margin:0;color:#1e3a8a}
 .gc-inbox-chat-ready .gc-chat-empty{margin:0}
 .gc-inbox-chat-placeholder{padding:8px 10px;margin:0!important;border:1px solid #d6e4ff;border-radius:9px;background:#f1f6ff;font-size:.88rem;color:#2563eb}

 .gc-guardian-sort{display:inline-flex;align-items:center;gap:6px;margin:6px 0;color:#1d4ed8}.gc-guardian-sort select{font:inherit;color:#1d4ed8;border:1px solid #d6e4ff;background:#fff;border-radius:8px;padding:4px 8px}
 .gc-guardian-sort[hidden]{display:none}.gc-guardian-detail{padding:6px 10px}.gc-guardian-detail h2{margin:5px 0}.gc-guardian-detail p{margin:4px 0 8px}
 .gc-chat-size-controls{display:flex;justify-content:flex-end;margin-left:auto}.gc-chat-size-controls[hidden],.gc-chat-overlay-grip[hidden]{display:none!important}
 .gc-chat-size-controls .gc-chat-overlay-close{width:32px;height:32px;min-height:32px;padding:0;border-radius:50%;background:#f1f6ff;border:1px solid #d6e4ff;color:#1d4ed8;font-size:21px;line-height:1}
 .gc-chat-overlay-grip{position:absolute;right:2px;bottom:2px;z-index:60;min-height:26px!important;width:26px;padding:0!important;border-radius:6px!important;cursor:nwse-resize!important;touch-action:none;font-size:13px!important}
 .gc-chat-overlay .gc-chat-pane-top{justify-content:flex-end!important;padding:0 6px 2px!important}.gc-chat-overlay .gc-chat-pane-info,.gc-chat-overlay .gc-chat-popout{display:none!important}
 .gc-chat-overlay{position:fixed;inset:auto;left:var(--ezi-chat-left,12px);top:var(--ezi-chat-top,12px);margin:0;width:var(--ezi-chat-scale,600px);height:var(--ezi-chat-height,calc(100dvh - 24px));max-width:none;max-height:none;z-index:1000;box-sizing:border-box;padding:0;border:1px solid #d6e4ff;border-radius:16px;box-shadow:0 16px 70px #1e3a8aaa,0 0 0 150vmax #1e293b63;background:#fff;display:flex;flex-direction:column;overflow:hidden}
 .gc-chat-overlay::backdrop{background:#1e293b33;pointer-events:none}
 .gc-chat-overlay iframe{height:auto!important;min-height:0;flex:1 1 auto;margin-top:1px!important}
 .gc-inline-shell[open]:not(.gc-owner-handheld){position:static;display:block;margin:0;padding:0;border:0;width:100%;max-width:none;max-height:none;box-sizing:border-box;color:inherit;background:transparent;overflow:visible}
 html.gc-owner-chat-open,html.gc-owner-chat-open body{overflow:hidden;overscroll-behavior:none}
 dialog.gc-owner-handheld[open]{position:fixed!important;inset:auto 0 auto!important;top:var(--gc-mobile-viewport-top,0px)!important;display:flex;flex-direction:column;width:100%!important;height:var(--gc-mobile-viewport-height,100dvh)!important;max-height:none!important;max-width:none!important;min-height:0;box-sizing:border-box;margin:0!important;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)!important;border:0!important;border-radius:0!important;overflow:hidden!important;overscroll-behavior:contain;background:#fff;color:#1e3a8a}
 dialog.gc-owner-handheld::backdrop{background:#fff}
 dialog.gc-owner-handheld>[data-inline-chat]{display:flex;flex-direction:column;flex:1 1 0;min-height:0}
 dialog.gc-owner-handheld .gc-chat-pane-top{flex:0 0 auto;align-items:center!important;gap:8px!important;padding:4px 10px!important;margin:0;border-bottom:1px solid #d6e4ff}
 dialog.gc-owner-handheld .gc-chat-pane-info h2,dialog.gc-owner-handheld .gc-chat-pane-info p{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 dialog.gc-owner-handheld .gc-chat-pane-info h2{font-size:16px!important}
 dialog.gc-owner-handheld .gc-chat-pane-top>button{min-height:44px!important}
 dialog.gc-owner-handheld .gc-chat-popout{display:none!important}
 dialog.gc-owner-handheld.gc-owner-keyboard .gc-chat-pane-info p{display:none}
 dialog.gc-owner-handheld iframe{display:block;flex:1 1 0;width:100%;height:0!important;min-height:0!important;max-height:none!important;margin:0!important;border:0}
 .gc-chat-overlay header{flex-wrap:wrap}.gc-chat-overlay[data-ezi-header-ready]>.gc-chat-pane-top{display:none!important}
 @media${OWNER_HANDHELD_QUERY}{
  .gc-chat-split{display:block}.gc-chat-divider,.gc-chat-popout{display:none!important}
  .gc-chat-split[data-selected] .gc-chat-rail,.gc-chat-split:not([data-selected]) .gc-chat-detail{display:none}
  .gc-chat-rail{max-height:none}.gc-chat-detail{padding:4px}
 }
 `,section);
 if(managementHost)style.after(managementHost);
 const split=make('div','',section);split.className='gc-chat-split';split.hidden=true;
 const rail=make('div','',split);rail.className='gc-chat-rail';rail.setAttribute('aria-label','보호자 대화 목록');
 const divider=button('',split);divider.className='gc-chat-divider';divider.setAttribute('role','separator');
 divider.setAttribute('aria-label','대화 목록 너비 조절');divider.setAttribute('aria-orientation','vertical');
 divider.setAttribute('aria-valuemin','22');divider.setAttribute('aria-valuemax','58');divider.setAttribute('aria-valuenow','30');
 let railWidth=30;
 function resizeRail(next){
  railWidth=Math.min(58,Math.max(22,Math.round(next)));
  split.style.setProperty('--gc-chat-rail',railWidth+'%');divider.setAttribute('aria-valuenow',String(railWidth));
 }
 divider.onkeydown=e=>{
  const steps={ArrowLeft:railWidth-3,ArrowRight:railWidth+3,Home:22,End:58};
  if(!Object.hasOwn(steps,e.key))return;e.preventDefault();resizeRail(steps[e.key]);
 };
 divider.onpointerdown=e=>{if(e.button!==0)return;divider.setPointerCapture(e.pointerId);e.preventDefault();};
 divider.onpointermove=e=>{if(!divider.hasPointerCapture(e.pointerId))return;const r=split.getBoundingClientRect();if(r.width)resizeRail(100*(e.clientX-r.left)/r.width);};
 divider.ondblclick=()=>resizeRail(30);
 const detail=make('div','',split);detail.className='gc-chat-detail';
 let selected=null,collectionRows=null,collectionMore=false,collectionPending=false,collectionStale=false,collectionError=false;
 const intakeDateFormat=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'2-digit',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const dateFormat=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 dialog.setAttribute('aria-label','보호자 대화');dialog.style.cssText='padding:10px;width:min(98vw,900px);max-width:none;max-height:95dvh;border:1px solid #d6e4ff;border-radius:16px';
 let rows=[],tab='inbox',loaded=false,pending=false,closeFrame=()=>{},restoreFocus=null,restoreScroll=null,ownsBack=false;
 emptyDetail();
 const marker='dpEziOwnerConversation',chatState='dpOwnerChatReturn';
 function rememberChat(room,mode,enlarged=false){
  if(!current()||!win.history.state?.[marker])return;
  const state={...win.history.state};
  if(['inbox','guardians','chats'].includes(tab))state[chatState]={clinic,room,tab,mode,enlarged};
  else delete state[chatState];
  win.history.replaceState(state,'');
 }
 let returnChat=win.performance?.getEntriesByType?.('navigation')?.[0]?.type==='back_forward'&&win.history.state?.[marker]?win.history.state[chatState]:null;
 function restoreChat(){
  const saved=returnChat;
  if(!saved||!current()||selected||dialog.open)return;
  if(saved.clinic!==clinic||!roomId.test(saved.room||'')||!['inbox','guardians','chats'].includes(saved.tab)||!['inline','dialog'].includes(saved.mode)){returnChat=null;return;}
  const row=collectionRows?.find(r=>r.id===saved.room)||rows.find(r=>r.id===saved.room);
  if(!row)return;
  returnChat=null;ownsBack=true;
  tab=saved.tab;emptyDetail();draw();
  if(saved.mode==='dialog')openChat(row,null);
  else openCollection(row,saved.enlarged===true);
 }
 const unset=()=>{
  closeFrame();dialog.replaceChildren();
  const returnTo=restoreFocus;restoreFocus=null;
  if(tab==='intakeCases'&&returnTo){caseList.paint();caseList.focusCase(returnTo.dataset.intakeCase,returnTo.dataset.intakeRoom);}
  else returnTo?.focus({preventScroll:true});
  if(restoreScroll){const {x,y,container,left,top}=restoreScroll;win.scrollTo(x,y);if(container){container.scrollLeft=left;container.scrollTop=top;}}
  restoreScroll=null;
 };
 function closeChat(useHistory=true){
  if(!dialog.open)return;
  if(useHistory&&ownsBack&&win.history.state?.[marker]){ownsBack=false;win.history.back();return;}
  ownsBack=false;dialog.close();
 }
 win.addEventListener('popstate',e=>{if(!win.history.state?.[marker]&&(dialog.open||selected)){e.stopImmediatePropagation();if(dialog.open)closeChat(false);else{closeCollection(false);if(nextAfterBack){const target=nextAfterBack;nextAfterBack=null;switchTab(target);}}}},{capture:true,signal:life.signal});
 dialog.addEventListener('close',()=>{if(!dialog.open)unset();});
 dialog.addEventListener('cancel',e=>{e.preventDefault();closeChat();});
 function mountChat(row,host,active,close,{chatWindow=win,allowOverlay=false,shell=dialog,caseId=null}={}){
  const top=make('header','',host);top.className='gc-chat-pane-top';top.style.cssText='display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:4px 2px 3px 7px';
  const info=make('div','',top);info.className='gc-chat-pane-info';info.style.cssText='min-width:0;overflow-wrap:anywhere';
  const title=make('h2','보호자 정보 · '+row.name,info);title.style.cssText='margin:0;font-size:18px';

  if(row.hasInquiry===0)make('p','아직 보호자가 보낸 문의가 없습니다.',info).style.cssText='margin:3px 0 0;font-size:12px';
  const back=button('← 목록으로',top);back.style.cssText='min-height:40px;padding:4px 10px;font-size:13px;white-space:nowrap;margin-left:auto;flex:none';
  if(tab==='bookings')back.textContent='예약 관리로';
  if(tab==='intakeCases')back.textContent='예약 문진·상담 목록으로';
  back.setAttribute('aria-label',tab==='bookings'?'예약 관리로 돌아가기':tab==='intakeCases'?'예약 문진·상담 목록으로 돌아가기':tab==='inbox'?'문의함 목록으로 돌아가기':tab==='chats'?'채팅 모아보기로 돌아가기':'보호자 목록으로 돌아가기');back.onclick=close;
  if(allowOverlay){
   const small=button('채팅창 띄우기',top);small.classList.add('gc-chat-popout');small.style.cssText='min-height:40px;padding:4px 10px;font-size:13px;flex:none';
   small.onclick=openSize;
  }
  const intakeCard=make('section','',host);intakeCard.setAttribute('aria-label',caseId?'선택한 문진 요약':'최근 문진 요약');intakeCard.className='gc-intake-card';
  const frame=host.ownerDocument.createElement('iframe');frame.title='보호자와의 대화';frame.referrerPolicy='no-referrer';
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-downloads');frame.allow='microphone; fullscreen; clipboard-write';frame.allowFullscreen=true;
  frame.style.cssText='width:100%;height:min(70dvh,650px);border:0;margin-top:8px';
  const channelLife=new chatWindow.AbortController();
  let port,requests=0,lastRead='',marking=false;
  let enlarged=false,width=0,height=0,left=null,topEdge=null,drag=null;
  const inlineHome=host.parentNode,nextInline=host.nextSibling;
  const sizebar=make('div','',top);sizebar.className='gc-chat-size-controls';sizebar.hidden=true;
  const dismiss=button('×',sizebar);dismiss.classList.add('gc-chat-overlay-close');dismiss.setAttribute('aria-label','큰 화면 닫기');dismiss.title='큰 화면 닫기';
  const grip=button('↘',host);grip.hidden=true;grip.classList.add('gc-chat-overlay-grip');
  grip.setAttribute('aria-label','채팅창 크기 조절. 방향키로도 조절할 수 있습니다.');
  const recover=button('채팅창 내리기',host);recover.hidden=true;
  recover.style.cssText='position:absolute;right:8px;z-index:120;min-height:27px;padding:3px 8px;font-size:11px;';
  recover.onclick=()=>place(left,12);
  function clamp(v,min,max){return Math.min(max,Math.max(Math.min(min,max),Math.round(v)));}
  function place(x,y){
   left=clamp(x,6,Math.max(6,win.innerWidth-width-6));topEdge=clamp(y,-Math.min(180,Math.max(0,height-140)),Math.max(6,win.innerHeight-Math.min(height,120)));
   recover.hidden=!enlarged||topEdge>=-8;recover.style.top=Math.max(6,-topEdge+4)+'px';
   host.style.setProperty('--ezi-chat-left',left+'px');host.style.setProperty('--ezi-chat-top',topEdge+'px');
  }
  function fitSize(w,h){
   width=clamp(w,360,win.innerWidth-12);height=clamp(h,360,win.innerHeight-12);
   host.style.setProperty('--ezi-chat-scale',width+'px');host.style.setProperty('--ezi-chat-height',height+'px');
   place(left??(win.innerWidth-width)/2,topEdge??(win.innerHeight-height)/2);
  }
  const showEdges=mountEziEdgeHandles({surface:host,win,active:()=>enlarged,read:()=>({left,top:topEdge,width,height}),
   apply:r=>{left=r.left;topEdge=r.top;fitSize(r.width,r.height);}});
  grip.onpointerdown=e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:width,h:height};grip.setPointerCapture(e.pointerId);e.preventDefault();};
  grip.onpointermove=e=>{if(drag?.id===e.pointerId)fitSize(drag.w+(e.clientX-drag.x),drag.h+(e.clientY-drag.y));};
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
  grip.onkeydown=e=>{const n={ArrowRight:[24,0],ArrowLeft:[-24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];if(n){e.preventDefault();fitSize(width+n[0],height+n[1]);}};
  function exitSize(restore=true){
   if(!enlarged)return;enlarged=false;
   if(allowOverlay&&isActive())rememberChat(row.id,'inline');
   try{if(host.matches(':popover-open'))host.hidePopover();}catch{}
   host.removeAttribute('popover');host.removeAttribute('data-ezi-header-ready');host.classList.remove('gc-chat-overlay');host.removeAttribute('role');host.removeAttribute('aria-label');sizebar.hidden=grip.hidden=recover.hidden=true;showEdges(false);drag=null;back.hidden=false;port?.postMessage({type:'DP_EZI_OWNER_OVERLAY_V1',open:false});
   if(careDock?.owns(host)){if(!careDock.giveBack(host,current()&&active()?inlineHome:null,nextInline))return;}
   if(restore)frame.focus({preventScroll:true});
  }
  function openSize(){
   if(handheld.matches||dialog.open||enlarged||!isActive())return;
   if(careDock?.occupied()&&!careDock.owns(host)){feedback.textContent='이미 떠 있는 채팅창을 닫은 뒤 다른 대화를 띄울 수 있습니다.';return;}
   enlarged=true;
   rememberChat(row.id,'inline',true);
   if(allowOverlay&&careDock&&careContext)careDock.take(host,careStyle+style.textContent,careContext,()=>dispose(true));
   host.classList.add('gc-chat-overlay');host.setAttribute('role','dialog');host.setAttribute('aria-label','큰 채팅 화면');sizebar.hidden=grip.hidden=false;showEdges(true);back.hidden=true;
   fitSize(width||EZI_POPUP_WIDTH,height||win.innerHeight-24);
   if(typeof host.showPopover==='function'){
    try{host.setAttribute('popover','manual');host.showPopover();}catch{host.removeAttribute('popover');}
   }
   port?.postMessage({type:'DP_EZI_OWNER_OVERLAY_V1',open:true});
   dismiss.focus({preventScroll:true});
  }
  dismiss.onclick=()=>exitSize();
  chatWindow.addEventListener('resize',()=>{if(enlarged)fitSize(width,height);},{signal:channelLife.signal});
  chatWindow.addEventListener('keydown',e=>{if(enlarged&&e.key==='Escape'){e.preventDefault();exitSize();}},{signal:channelLife.signal});
  const isActive=()=>!channelLife.signal.aborted&&((current()&&active())||careDock?.current(host)===true);
  const intakeSummary=mountOwnerIntakeSummary(intakeCard,{fallback:row,active:isActive,caseId,
   request:options=>client.directCareOwnerRequest(clinic,row.id,'/api/intake-summary',{...options,signal:channelLife.signal}),
   onReviewed:()=>{if(caseId)caseList.updateReview(caseId,row.id);void loadCollection({quiet:true});if(tab==='guardians'||tab==='chats')void load({quiet:true});}});
  async function markRead(raw){
   if(!isActive()||host.ownerDocument.visibilityState!=='visible'||marking)return;
   let message,receipt;try{const snapshot=JSON.parse(raw);message=snapshot.messages?.findLast(m=>m.role==='guardian')?.id;receipt=snapshot.ownerRead;}catch{return;}
   if(!uid.test(message||'')||message===lastRead)return;
   if(receipt===message){lastRead=message;intakeSummary.refresh();void loadCollection({quiet:true});return;}
   marking=true;
   try{const result=await client.directCareOwnerRequest(clinic,row.id,'/read',{method:'POST',message,signal:channelLife.signal});
    if(result.ok&&(await result.json()).ok===true&&current()){
     lastRead=message;intakeSummary.refresh();void loadCollection({quiet:true});
    }
   }catch{}finally{marking=false;}
  }
  function ready(e){
   if(!isActive()||e.source!==frame.contentWindow||e.origin!==worker||port||e.data?.type!=='DP_EZI_CARE_FRAME_READY_V1')return;
   const channel=new MessageChannel();port=channel.port1;
   port.onmessage=async({data:d})=>{
    if(d?.type==='DP_EZI_CARE_MOBILE_INPUT_V1'&&typeof d.focused==='boolean'){if(isActive())keyboard.setFocused(d.focused);return;}
    if(isActive()&&d?.type==='DP_EZI_CARE_CLOSE_V1'){if(enlarged)exitSize();else close();return;}
    if(isActive()&&d?.type==='DP_EZI_CARE_SIZE_OPEN_V1'){openSize();return;}
    if(isActive()&&d?.type==='DP_EZI_CARE_SIZE_CLOSE_V1'){exitSize();return;}
    if(isActive()&&enlarged&&d?.type==='DP_EZI_CARE_SIZE_HEADER_V1'){host.dataset.eziHeaderReady='1';return;}
    if(isActive()&&enlarged&&d?.type==='DP_EZI_CARE_MOVE_V1'&&Number.isFinite(d.x)&&Number.isFinite(d.y)){place(left+clamp(d.x,-win.innerWidth,win.innerWidth),topEdge+clamp(d.y,-win.innerHeight,win.innerHeight));return;}
    if(!isActive()||!uid.test(d?.id||'')||typeof d.path!=='string'||!apiPath.test(d.path)||!['GET','POST','DELETE'].includes(d.method))return;
    if(requests>=8){port.postMessage({id:d.id,status:429});return;}
    requests++;
    try{
     const r=await client.directCareOwnerRequest(clinic,row.id,d.path,{method:d.method,body:d.body,headers:d.headers,signal:channelLife.signal});
     const type=r.headers.get('content-type'),body=r.ok&&d.path.startsWith('/api/media/')?await r.blob():await r.text();
     if(isActive()){
      port.postMessage({id:d.id,status:r.status,type,body});
      if(r.ok&&d.method==='GET'&&d.path==='/api/messages'){
       void markRead(body);
      }
     }
    }catch{if(isActive())port.postMessage({id:d.id,status:503});}
    finally{requests--;}
   };
   frame.contentWindow.postMessage({type:'DP_EZI_CARE_CONNECT_V1',clinic,voiceReview:true,handheld:handheld.matches,portalResize:allowOverlay&&!handheld.matches},worker,[channel.port2]);
  }
  chatWindow.addEventListener('message',ready,{signal:channelLife.signal});
  let sizingObserver;
  function sizeInline(){
   if(!allowOverlay||handheld.matches||enlarged||!isActive())return;
   const frameTop=frame.getBoundingClientRect().top,railTop=rail.getBoundingClientRect().top,scrollTop=win.scrollY;
   // Use document offsets so ordinary scrolling never changes the layout itself.
   if(frameTop+scrollTop<=0||railTop+scrollTop<=0)return;
   const viewport=doc.documentElement.clientHeight||win.innerHeight;
   const frameHeight=ownerInlineChatHeight(viewport,frameTop+scrollTop+9);
   const listHeight=ownerInlineChatHeight(viewport,railTop+scrollTop);
   if(frameHeight!==null)host.style.setProperty('--gc-chat-viewport',frameHeight+'px');
   if(listHeight!==null)split.style.setProperty('--gc-list-viewport',listHeight+'px');
  }
  function dispose(force=false){
   if(careDock?.owns(host)&&force!==true)return;
   sizingObserver?.disconnect();exitSize(false);keyboard.destroy();
   shell.classList.remove('gc-owner-handheld');
   if(!doc.querySelector('dialog.gc-owner-handheld[open]'))doc.documentElement.classList.remove('gc-owner-chat-open');
   channelLife.abort();port?.close();frame.remove();
  }
  frame.src=worker+'/unified-1225/care/owner/frame/';host.append(frame);
  if(allowOverlay){
   chatWindow.addEventListener('resize',sizeInline,{signal:channelLife.signal});
   if(typeof win.ResizeObserver==='function'){
    sizingObserver=new win.ResizeObserver(sizeInline);
    for(const el of [top,nav,status,feedback,view.querySelector('.gc-hero'),view.closest('.hzip-app')?.querySelector('.hzip-topbar')])if(el)sizingObserver.observe(el);
   }
   // mountInline returns before draw/focus finishes applying the selected layout.
   win.requestAnimationFrame(()=>{if(!channelLife.signal.aborted)sizeInline();});
  }
  const keyboard=mountOwnerMobileChatKeyboard({win:chatWindow,host,dialog:shell,frame,active:isActive,handheld});
  function syncLayout(){
   if(channelLife.signal.aborted)return;
   if(handheld.matches)exitSize(false);
   if(channelLife.signal.aborted)return;
   const wasHandheld=shell.classList.contains('gc-owner-handheld');
   shell.classList.toggle('gc-owner-handheld',handheld.matches);
   if(allowOverlay&&(wasHandheld!==handheld.matches||!shell.open)){
    // Change the shell's modality in place. Keeping the iframe mounted preserves its draft and recording.
    if(shell.open){if(shell.close)shell.close();else shell.removeAttribute('open');}
    if(handheld.matches){
     shell.removeAttribute('role');
     if(shell.showModal)shell.showModal();else shell.setAttribute('open','');
    }else{
     shell.setAttribute('role','region');shell.setAttribute('open','');
    }
   }
   doc.documentElement.classList.toggle('gc-owner-chat-open',Boolean(doc.querySelector('dialog.gc-owner-handheld[open]')));
   keyboard.layout();sizeInline();
   port?.postMessage({type:'DP_EZI_OWNER_LAYOUT_V1',handheld:handheld.matches,portalResize:allowOverlay&&!handheld.matches});
  }
  chatWindow.addEventListener('pageshow',event=>{
   if(event.persisted&&enlarged&&isActive()&&host.hasAttribute('popover')){
    try{if(!host.matches(':popover-open'))host.showPopover();}catch{}
   }
  },{signal:channelLife.signal});
  handheld.addEventListener?.('change',syncLayout,{signal:channelLife.signal});
  syncLayout();
  return {back,dispose,syncLayout,openSize};
 }
 function enterHistory(){
  if(!win.history.state?.[marker]){win.history.pushState({...win.history.state,[marker]:true},'');ownsBack=true;}
 }
 function openChat(row,from,caseId=null){
  if(!current()||dialog.open||selected||!roomId.test(row.id))return;
  restoreFocus=from;const container=view.closest('.dp-main');
  restoreScroll={x:win.scrollX,y:win.scrollY,container,left:container?.scrollLeft,top:container?.scrollTop};
  dialog.classList.toggle('gc-intake-case-dialog',!!caseId);
  const chat=mountChat(row,dialog,()=>dialog.open,()=>closeChat(),{caseId});closeFrame=chat.dispose;dialog.showModal();chat.syncLayout();enterHistory();rememberChat(row.id,'dialog');
 }
 let railTop=0,collectionScroll=null,nextAfterBack=null,bookingOrigin=null;
 function openBookingChat(booking,button){
  if(!current()||tab!=='bookings'||selected||dialog.open||!roomId.test(booking.roomId))return;
  const row={id:booking.roomId,name:booking.guardianName,pet:booking.petName,phone:booking.phone};
  bookingOrigin={row,button,bookingId:booking.id};
  openCollection(row);
  if(!loaded&&!pending)void load({quiet:true});
 }
 function mountInline(row){
  const shell=make('dialog','',detail);shell.className='gc-inline-shell';shell.setAttribute('aria-label','보호자 대화');
  shell.addEventListener('cancel',e=>{e.preventDefault();closeCollection();});
  const inline=make('div','',shell);inline.dataset.inlineChat='1';
  const frame=mountChat(row,inline,()=>selected===row.id,()=>closeCollection(),{allowOverlay:true,shell});
  closeFrame=()=>frame.dispose();return frame;
 }
 function closeCollection(useHistory=true){
  if(!selected)return;
  if(useHistory&&ownsBack&&win.history.state?.[marker]){ownsBack=false;win.history.back();return;}
  ownsBack=false;const previous=selected,origin=bookingOrigin;selected=null;bookingOrigin=null;closeFrame();detail.replaceChildren();split.removeAttribute('data-selected');
  emptyDetail();draw();
  rail.scrollTop=railTop;if(collectionScroll){const {x,y,container,top}=collectionScroll;win.scrollTo(x,y);if(container)container.scrollTop=top;collectionScroll=null;}
  if(origin){
   const launch=origin.button.isConnected?origin.button:[...managementHost.querySelectorAll('[data-booking-chat]')].find(b=>b.dataset.bookingChat===origin.bookingId);
   (launch||bookings).focus({preventScroll:true});
  }else{
   (split.hidden?list:rail).querySelector('[data-room="'+previous+'"]')?.focus({preventScroll:true});
  }
 }
 function openCollection(row,reopenOverlay=false){
  if(!current()||!roomId.test(row.id)||selected===row.id)return;
  if(!selected){railTop=rail.scrollTop;const container=view.closest('.dp-main');collectionScroll={x:win.scrollX,y:win.scrollY,container,top:container?.scrollTop};enterHistory();}
  closeFrame();detail.replaceChildren();selected=row.id;split.setAttribute('data-selected','');
  if(bookingOrigin){managementHost.hidden=true;split.hidden=false;}
  const chat=mountInline(row);rememberChat(row.id,'inline');
  if(tab==='guardians')installHide(row,detail);
  draw();if(reopenOverlay)chat.openSize();else chat.back.focus({preventScroll:true});
 }
 function emptyDetail(){
  detail.replaceChildren();
  if(tab==='inbox'){
   const waiting=make('section','',detail);waiting.className='gc-inbox-chat-ready';waiting.setAttribute('aria-label','보호자 채팅 안내');
   make('h2','보호자 채팅',waiting);
   make('p','왼쪽에서 대화를 선택하면 이곳에서 확인하고 답장할 수 있어요.',waiting).className='gc-chat-empty';
   make('p','대화를 선택한 뒤 메시지를 입력해 주세요.',waiting).className='gc-inbox-chat-placeholder';
   return;
  }
  make('p',tab==='guardians'?'왼쪽에서 보호자를 선택하세요.':'왼쪽에서 보호자 대화를 선택하세요.',detail).className='gc-chat-empty';
 }
 const validDate=value=>Number.isSafeInteger(value)&&value>0&&value<=8640000000000000;
 const byName=new Intl.Collator('ko-KR',{numeric:true,sensitivity:'base'});
 function sortedGuardians(){
  return [...rows].sort((a,b)=>(sort.value==='name'?byName.compare(a.name,b.name):0)||(b.createdAt||0)-(a.createdAt||0)||a.id.localeCompare(b.id));
 }
 function allClinicChats(){
  const byId=new Map((collectionRows||[]).map(row=>[row.id,{...row,hasInquiry:1}]));
  for(const row of rows)if(!byId.has(row.id))byId.set(row.id,{...row,latestAt:null,unread:0});
  // The reservation may belong to a room outside the most recent page of chats.
  const bookedRoom=bookingOrigin&& (byId.get(bookingOrigin.row.id)||bookingOrigin.row);
  if(bookedRoom)byId.delete(bookedRoom.id);
  const sorted=[...byId.values()].sort((a,b)=>(b.unread||0)-(a.unread||0)||
   (b.latestAt||0)-(a.latestAt||0)||(b.createdAt||0)-(a.createdAt||0)||a.id.localeCompare(b.id));
  if(bookedRoom)sorted.unshift(bookedRoom);
  return sorted;
 }
 function drawCollection(){
  if(!current())return;
  const guardianMode=tab==='guardians',allMode=tab==='chats'||!!bookingOrigin;
  rail.setAttribute('aria-label',guardianMode?'등록한 보호자 목록':'보호자 대화 목록');
  const focused=rail.contains(doc.activeElement)?doc.activeElement.dataset.room:null,y=rail.scrollTop;
  const q=bookingOrigin?'':search.value.trim().toLocaleLowerCase('ko-KR').replace(/[\s-]+/g,'');
  const visible=(guardianMode?sortedGuardians():allMode?allClinicChats():collectionRows||[]).filter(row=>!q||[row.name,row.pet,row.phone].some(v=>v.toLocaleLowerCase('ko-KR').replace(/[\s-]+/g,'').includes(q)));
  if(guardianMode){if(loaded)status.textContent=visible.length?(q?'검색 결과 ':'등록 보호자 ')+visible.length+'명':q?'검색 결과가 없습니다.':'아직 등록한 보호자가 없습니다.';}
  else if(allMode){
   if(visible.length)status.textContent=(q?'검색 결과 ':'보호자별 1:1 대화 ')+visible.length+'건'+((collectionMore||rosterMore)?' · 최근 목록 기준':'')+
    ((rosterError||collectionError)?' · 일부 목록을 불러오지 못했습니다.':'');
   else status.textContent=rosterError||collectionError?'목록 일부를 불러오지 못했습니다. 새로고침해 주세요.':
    !loaded||collectionRows===null?'대화 목록을 불러오는 중입니다.':q?'검색 결과가 없습니다.':'아직 등록한 보호자가 없습니다.';
  }
  else status.textContent=collectionError&&!collectionRows?'대화 목록을 불러오지 못했습니다. 새로고침해 주세요.':collectionRows===null?'대화 목록을 불러오는 중입니다.':visible.length?(q?'검색 결과 ':'대화 ')+visible.length+'건'+(collectionMore?' · 최대 50건 표시':'')+(!q&&collectionError?' · 새로고침에 실패했습니다.':''):q?'검색 결과가 없습니다.':'아직 보호자가 보낸 문의가 없습니다.';
  rail.replaceChildren();
  if(!visible.length&&(guardianMode?loaded:allMode?(loaded&&collectionRows!==null):collectionRows!==null))make('p',q?'다른 검색어를 입력해 주세요.':(guardianMode||allMode)?'새로 등록한 보호자가 여기에 표시됩니다.':'새 문의가 오면 여기에 표시됩니다.',rail).className='gc-chat-empty';
  for(const row of visible){
   const b=button('',rail);b.className='gc-chat-row';b.dataset.room=row.id;b.setAttribute('aria-pressed',String(row.id===selected));
   const name=make('strong',row.name+' · '+row.pet,b);
   if(allMode&&row.hasInquiry===0)make('span','문의 전',name).className='gc-chat-read';
   else if(!guardianMode&&row.unread){const badge=make('span','안 읽음',name);badge.className='gc-chat-unread';badge.title='원장님이 아직 읽지 않은 보호자 메시지';badge.setAttribute('aria-label',badge.title);}
   else if(!guardianMode&&(!allMode||validDate(row.latestAt)))make('span','읽음',name).className='gc-chat-read';
   const freshest=guardianMode?collectionRows?.find(item=>item.id===row.id):row;
   const arrival=ownerIntakeArrivalLabel(freshest?.pendingIntake||(!freshest&&guardianMode?row.pendingIntake:null));
   const intakeBadge=ownerIntakeLabel(freshest?.intakeState);
   if(arrival)make('strong',arrival,name).className='gc-intake-arrival';
   else if(!guardianMode&&intakeBadge)make('span','최근 문진 · '+intakeBadge,name).className='gc-chat-read';
   const showRegistration=guardianMode||(allMode&&!validDate(row.latestAt));
   const stamp=showRegistration?row.createdAt:row.latestAt;
   let time;
   if(validDate(stamp)){
    const hasIntake=!guardianMode&&(row.textIntake||row.voiceIntake);
    time=make('time',(showRegistration?'등록 ':hasIntake?'최근 대화 ':'')+dateFormat.format(stamp),b);
    time.dateTime=new Date(stamp).toISOString();
   }
   if(!guardianMode&&appendIntake(b,row)===stamp)time?.remove();
   b.onclick=()=>openCollection(row);
  }
  rail.scrollTop=y;if(focused)rail.querySelector('[data-room="'+focused+'"]')?.focus({preventScroll:true});
 }
 async function loadCollection({quiet=false}={}){
  if(!current())return;
  if(collectionPending){if(quiet)collectionStale=true;return;}
  collectionPending=true;if(!quiet)drawCollection();
  try{
   const r=await client.directCareOwnerRequest(clinic,null,'/conversations',{signal:life.signal});
   if(!r.ok)throw new Error('CARE_CONVERSATIONS');const result=await r.json();if(!current())return;
   if(!Array.isArray(result?.items)||result.items.length>50||result.items.some(row=>!roomId.test(row?.id||'')||typeof row.name!=='string'||typeof row.pet!=='string'||!/^010[0-9]{8}$/.test(row.phone||'')||![0,1].includes(row.unread)||!Number.isSafeInteger(row.latestAt)||row.latestAt<=0||row.latestAt>8640000000000000))throw new Error('CARE_CONVERSATIONS');
   const changed=collectionError||JSON.stringify(collectionRows)!==JSON.stringify(result.items)||collectionMore!==(result.hasMore===true);
   updateCounts(result.counts);collectionError=false;collectionRows=result.items;collectionMore=result.hasMore===true;if(changed||!quiet)draw();restoreChat();
  }catch{if(current())updateIntakeCount(null);if(current()&&(!quiet||collectionRows===null)){collectionError=true;draw();if(collectionRows===null&&tab==='inbox')void load();}}
  finally{collectionPending=false;if(collectionStale){collectionStale=false;void loadCollection({quiet:true});}}
 }
 function draw(){
  if(!current())return;
  split.toggleAttribute('data-handheld',handheld.matches);
  const managing=tab==='bookings'||tab==='news',cases=tab==='intakeCases';
  caseHost.hidden=!cases;
  if(managementHost)managementHost.hidden=!managing||!!bookingOrigin;
  for(const [tabName,b] of [['inbox',inbox],['guardians',guardians],['chats',chats],['bookings',bookings],['intakeCases',caseTab],['news',news]]){if(!b)continue;b.classList.toggle('gc-main',tab===tabName);b.setAttribute('aria-pressed',String(tab===tabName));}
  archivedToggle.hidden=tab!=='guardians';
  archivedToggle.textContent=showArchived?'등록 보호자 보기':'숨긴 보호자 보기';
  archivedToggle.setAttribute('aria-pressed',String(tab==='guardians'&&showArchived));
  sortLabel.hidden=tab!=='guardians'||showArchived;
  status.hidden=feedback.hidden=search.hidden=managing||cases;
  if(cases){list.hidden=split.hidden=true;return;}
  if(managing){
   list.hidden=true;split.hidden=!bookingOrigin;
   if(bookingOrigin)drawCollection();
   return;
  }
  if(tab==='guardians'&&showArchived){
   split.hidden=true;list.hidden=false;drawArchived();return;
  }
  const useCollection=tab==='chats'||(tab==='inbox'&&!(collectionError&&collectionRows===null))||(tab==='guardians'&&(!handheld.matches||!!selected));
  split.hidden=!useCollection;list.hidden=useCollection;
  if(dialog.open)return;
  if(useCollection){drawCollection();return;}
  if(!loaded)return;
  list.replaceChildren();const q=search.value.trim().toLocaleLowerCase('ko-KR').replace(/[\s-]+/g,'');
  const scoped=tab==='inbox'?rows.filter(row=>row.hasInquiry===1):sortedGuardians();
  const visible=q?scoped.filter(row=>[row.name,row.pet,row.phone].some(v=>v.toLocaleLowerCase('ko-KR').replace(/[\s-]+/g,'').includes(q))):scoped;
  status.textContent=visible.length?(q?'검색 결과 '+visible.length+'건':'최근 '+visible.length+'건'):q?'검색 결과가 없습니다.':(tab==='inbox'?'아직 보호자가 보낸 문의가 없습니다.':'아직 등록한 보호자가 없습니다.');
  for(const row of visible){
   const card=make('article','',list);card.className='gc-card';card.style.marginTop='8px';
   make('strong',row.name+' · '+row.pet,card);make('p',phoneLabel(row.phone),card);
   if(tab==='inbox')appendIntake(card,row);
   const open=button('대화 열기',card);open.dataset.room=row.id;open.onclick=()=>tab==='guardians'?openCollection(row):openChat(row,open);
   if(tab==='guardians')installHide(row,card);
  }
 }
 function installHide(row,host){
    const hide=button('목록에서 숨기기',host);
    hide.onclick=async()=>{
     if(!current()||hide.disabled||!win.confirm('이 보호자를 목록에서 숨길까요? 대화 기록은 지워지지 않습니다.'))return;
     hide.disabled=true;
     try{
      const res=await client.directCareOwnerRequest(clinic,row.id,'/archive',{method:'POST',signal:life.signal});
      if(!res.ok)throw new Error('ARCHIVE');if(!current())return;
      rows=rows.filter(entry=>entry.id!==row.id);if(selected===row.id)closeCollection();else draw();void loadCollection({quiet:true});
      feedback.textContent='보호자를 목록에서 숨겼습니다. ';
      const undo=button('되돌리기',feedback);undo.onclick=async()=>{
       undo.disabled=true;
       try{const r=await client.directCareOwnerRequest(clinic,row.id,'/archive',{method:'DELETE',signal:life.signal});if(!r.ok)throw new Error('UNDO');if(current()){feedback.textContent='보호자를 목록에 복원했습니다.';void load();void loadCollection({quiet:true});}}catch{if(current()){undo.disabled=false;undo.title='잠시 뒤 다시 시도해 주세요.';}}
      };
     }catch{if(current()){hide.disabled=false;feedback.textContent='숨기지 못했습니다. 다시 시도해 주세요.';}}
    };
 }
 function drawArchived(){
  if(tab!=='guardians'||!showArchived)return;
  list.replaceChildren();
  if(!archivedRows){status.textContent=archivedPending?'숨긴 보호자 목록을 불러오는 중입니다.':'숨긴 보호자 목록을 확인해 주세요.';return;}
  const q=search.value.trim().toLocaleLowerCase('ko-KR').replace(/[\s-]+/g,'');
  const visible=archivedRows.filter(row=>!q||[row.name,row.pet,row.phone].some(v=>v.toLocaleLowerCase('ko-KR').replace(/[\s-]+/g,'').includes(q)));
  status.textContent=visible.length?'숨긴 보호자 '+visible.length+'명'+(archivedMore?' · 최근 50명 표시':''):q?'검색 결과가 없습니다.':'숨긴 보호자가 없습니다.';
  for(const row of visible){
   const card=make('article','',list);card.className='gc-card';card.style.marginTop='8px';
   make('strong',row.name+' · '+row.pet,card);make('p',phoneLabel(row.phone),card);
   const restore=button('복원',card);restore.setAttribute('aria-label',row.name+' 보호자 복원');
   restore.onclick=async()=>{
    if(!current()||!showArchived||restore.disabled)return;restore.disabled=true;
    try{
     const r=await client.directCareOwnerRequest(clinic,row.id,'/archive',{method:'DELETE',signal:life.signal});
     if(!r.ok)throw Error('RESTORE');if(!current())return;
     archivedRows=archivedRows?.filter(x=>x.id!==row.id)||[];feedback.textContent='보호자를 등록 목록에 복원했습니다.';
     draw();void load({quiet:true});void loadCollection({quiet:true});void loadArchived();
    }catch{if(current()){restore.disabled=false;feedback.textContent='복원하지 못했습니다. 다시 시도해 주세요.';}}
   };
  }
 }
 async function loadArchived(){
  if(!current()||archivedPending)return;
  archivedPending=true;drawArchived();
  try{
   const r=await client.directCareOwnerRequest(clinic,null,'/archived',{signal:life.signal});
   if(!r.ok)throw Error('ARCHIVED');
   const result=await r.json();if(!current())return;
   if(!Array.isArray(result?.items)||result.items.length>50||result.items.some(row=>!roomId.test(row?.id||'')||typeof row.name!=='string'||typeof row.pet!=='string'||!/^010[0-9]{8}$/.test(row.phone||'')))throw Error('ARCHIVED');
   archivedRows=result.items;archivedMore=result.hasMore===true;drawArchived();
  }catch{if(current()&&tab==='guardians'&&showArchived)status.textContent='숨긴 보호자 목록을 불러오지 못했습니다. 새로고침해 주세요.';}
  finally{archivedPending=false;}
 }
 let rosterMore=false,rosterError=false;
 async function load({quiet=false}={}){
  if(!current()||pending)return;
  pending=true;refresh.disabled=true;if(!quiet&&(tab!=='inbox'||collectionError))status.textContent='목록을 불러오는 중입니다.';
  try{
   const res=await client.directCareOwnerRequest(clinic,null,null,{signal:life.signal});
   if(!res.ok)throw new Error('CARE_LIST');
   const result=await res.json();
   if(!current())return;
   if(!Array.isArray(result?.items)||result.items.length>50||result.items.some(row=>!roomId.test(row?.id||'')||typeof row.name!=='string'||typeof row.pet!=='string'||!/^010[0-9]{8}$/.test(row.phone||'')||![0,1].includes(row.hasInquiry)))throw new Error('CARE_LIST');
   const changed=!loaded||rosterError||rosterMore!==(result.hasMore===true)||JSON.stringify(rows)!==JSON.stringify(result.items);rows=result.items;loaded=true;rosterError=false;rosterMore=result.hasMore===true;if(changed||!quiet)draw();restoreChat();
  }catch{if(current()&&(!quiet||!loaded)){rosterError=true;if(tab==='chats'){draw();}else{loaded=false;rows=[];list.replaceChildren();if(tab!=='inbox'||collectionError)status.textContent='목록을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.';}}}
  finally{pending=false;refresh.disabled=false;}
 }
 function switchTab(next){
  returnChat=null;
  if(bookingOrigin&&next==='bookings'){closeCollection();return;}
  if(selected){
   if(ownsBack&&win.history.state?.[marker]){
    // Clear the owned child entry and return before switching top-level views.
    nextAfterBack=next;
    ownsBack=false;win.history.back();return;
   }
   closeCollection(false);
  }
  const manage=next==='bookings'||next==='news';
  if(manage&&!management)return;
  feedback.textContent='';tab=next;showArchived=false;emptyDetail();draw();management?.open(manage?next:'');
  if(manage)return;
  if(next==='intakeCases'){void caseList.refresh();return;}
  if(tab==='inbox')void loadCollection();else if(tab==='chats'){void load();void loadCollection();}else void load();
 }
 inbox.onclick=()=>{if(tab!=='inbox')switchTab('inbox');};
 guardians.onclick=()=>switchTab('guardians');
 chats.onclick=()=>{if(tab!=='chats')switchTab('chats');};
 refresh.onclick=()=>{if(bookingOrigin){void load();void loadCollection();return;}if(tab==='bookings'||tab==='news'){void management.refresh();return;}if(tab==='intakeCases'){void caseList.refresh();void loadCollection({quiet:true});return;}if(tab==='inbox')void loadCollection();else if(tab==='chats'){void load();void loadCollection();}else{if(showArchived)void loadArchived();else void load();void loadCollection({quiet:true});}};
 draw();void loadCollection();if(returnChat)void load({quiet:true});void management?.refreshBadge();
 const refreshTimer=win.setInterval(()=>{if(doc.visibilityState!=='visible'||dialog.open)return;void management?.refreshBadge();if(!collectionPending)void loadCollection({quiet:true});if((tab==='chats'||(tab==='guardians'&&!showArchived))&&!pending)void load({quiet:true});},20000);
 return {dispose(){win.clearInterval(refreshTimer);life.abort();if(ownsBack&&win.history.state?.[marker]){const next={...win.history.state};delete next[marker];delete next[chatState];win.history.replaceState(next,'');}closeFrame();section.remove();shareHost.remove();}};
}
