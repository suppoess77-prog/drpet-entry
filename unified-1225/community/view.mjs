import {watchGroup,mountGroupInvitations,mountGroupPins} from '../login/groups-v2.mjs?v=20261225';
import {customerLink} from '../shared/customer-links.mjs';
import {vetUrl} from '../vet-network/model.mjs?v=20261125-session-recovery1';
import {mountNetwork} from './network.mjs?v=20261203-owner-partner-management';
import {UUID,MAX_ATTACHMENTS,MAX_TEXT,fileMime,fileIssue,sizeLabel,parseBootstrap,readMessages,createScopedStore,roomTitle,roomLabel} from './model.mjs?v=20261124-expansion1';
import {startVoiceRecording} from './voice-recorder.mjs';
import {mountWorkspace} from './workspace.mjs?v=20261225-groups';
import {mountCommercial} from './commercial.mjs?v=20261202-ux-pilot';
import {mountEngagement} from './engagement.mjs?v=20261203-owner-meeting-materials';
import {mountMembers} from './members.mjs?v=20261124-workspace2';
import {mountServices} from './services.mjs?v=20261124-expansion1';
import {mountOrders} from './orders.mjs?v=20261124-community3';
import {createModal,isManager} from './ui.mjs?v=20261124-community3';
import {renderLinkQr,shareLink,downloadLinkQr} from '../shared/link-share.mjs?v=20261124-workspace2';
import {uploadWorkspaceMedia,fetchWorkspaceMedia} from '../network-workspace/media.mjs?v=20261124-workspace2';

const icons={
  chat:'<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  join:'<path d="M10 17l5-5-5-5M15 12H3M15 3h5v18h-5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 11.7-1L20 9M4 15l2.3 3A7 7 0 0 0 18 17"/>',
  back:'<path d="m14 5-7 7 7 7"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
  people:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.9"/><circle cx="9" cy="7" r="4"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1z"/>',
  more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>',
};
function icon(name){const box=document.createElement('span');box.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]||icons.chat}</svg>`;return box.firstElementChild;}
function el(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
function button(label,action,className='small-button',symbol){const b=el('button',undefined,className);b.type='button';if(label)b.setAttribute('aria-label',label);if(symbol)b.append(icon(symbol));b.append(el('span',label));if(action)b.addEventListener('click',action);return b;}
const timeFormat=new Intl.DateTimeFormat('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'});
const INVITE=/^[0-9a-f]{64}$/i;
const isPairRoom=room=>['CLINICAL_ENTERPRISE_PAIR','PLATFORM_SUPPORT_PAIR','MEMBER_PAIR'].includes(room.roomKind);
export function inviteFrom(value){
  const plain=String(value||'').trim();if(INVITE.test(plain))return plain.toLowerCase();
  const link=customerLink(plain,'invite');
  return link?new URL(link).hash.slice('#invite='.length).toLowerCase():null;
}

export async function mountCommunity({host,client,personId,onLogin,onBack,initialRoomId,fromRoomId,embedded=false,navigateRoom,pendingInvite,onInviteConsumed,initialView,organizations=[],initialOrganizationId,isCurrent=()=>true}){
  let alive=true,generation=0,bootstrapRun=0,bootstrapController=null,active=null,person=null,rooms=[],recording=null,recordingClock=null,recordingAttempt=0,recordingPending=false,refreshing=false,listFilter=embedded&&initialView==='groups'?'all':['contacts','groups'].includes(initialView)?initialView:'all',nextRooms=null,totalRooms=0,searchTimer=null,commercePending=initialView==='commerce',entryPending=initialView,roomUnread=new Map();
  let browserStore;try{browserStore=localStorage;}catch{browserStore={getItem:()=>null,setItem:()=>{throw Error('LOCAL_STORAGE_UNAVAILABLE');},removeItem:()=>{}};}
  const store=createScopedStore(browserStore),roomStates=new Map();
  const current=()=>alive&&isCurrent()&&client.signedIn;
  const atScope=s=>current()&&active===s&&s.generation===generation;
  const stateKey=room=>`${personId}:${room.roomId}:${room.admissionId}`;
  const header=embedded?'':`<header class="community-top"><a class="brand" href="/unified-1225/home/"><span class="brand-mark" aria-hidden="true">+</span><span>닥터펫<small>모임방·채팅</small></span></a><div class="top-actions"><span class="member-name"></span><a class="quiet-link home-link" href="/unified-1225/home/">홈으로</a></div></header>`;
  host.innerHTML=`${header}<nav class="member-workbar" aria-label="내 소식과 서비스"><p class="member-type"></p><div class="member-work-actions"></div></nav><div class="global-notice" role="status" hidden></div><main class="community-frame"><aside class="sidebar" aria-label="내 대화와 소모임 목록"><div class="sidebar-head"><div class="sidebar-heading"><h1>모임방·채팅 <span class="room-count">0</span></h1></div><p>동문·지역·학회 모임을 만들고, 모임별로 함께 채팅하세요.</p><label class="search-field"><span class="search-icon"></span><span class="sr-only">내 소모임 검색</span><input type="search" id="community-search" placeholder="기업·대화·소모임 이름 검색" autocomplete="off"></label><div class="sidebar-tools"></div><div class="list-filters" aria-label="목록 구분"></div></div><nav class="room-list" aria-label="참여한 소모임"></nav><div class="sidebar-foot"><p class="connection-state">참여 정보를 확인하는 중</p></div></aside><section class="chat-panel" aria-label="소모임 대화"><header class="chat-head" hidden><button class="icon-button mobile-back" type="button" aria-label="소모임 목록"></button><span class="room-avatar chat-avatar" aria-hidden="true"></span><div class="chat-title"><h2></h2><p></p></div><div class="chat-head-tools"></div></header><nav class="workspace-tabs" hidden></nav><section class="workspace-panel" role="tabpanel" hidden></section><div class="center-state no-room"><div class="state-symbol"></div><h2>우리의 이야기가 모이는 곳</h2><p>참여한 소모임을 선택하고<br>동료들과 이야기를 나눠 보세요.</p><div class="state-actions"></div></div><div class="message-area" hidden><button class="previous-button" type="button" hidden>이전 대화 보기</button><ol class="message-list" aria-label="대화 내용"></ol><div class="center-state empty-chat" hidden><div class="state-symbol"></div><h3>첫 이야기를 나눠 보세요</h3><p>반가운 인사부터 음성, 사진, 자료까지<br>함께하는 동료들에게 전해 보세요.</p></div></div><button class="new-messages" type="button" hidden>새 대화 보기</button><div class="composer-wrap" hidden><p class="conversation-status" role="status" aria-live="polite"></p><form class="composer"><div class="selected-files" hidden></div><div class="recording-bar" hidden><span class="recording-dot" aria-hidden="true"></span><span class="recording-label">녹음 중 0:00</span><button type="button" class="record-cancel">취소</button><button type="button" class="record-finish">녹음 완료</button></div><label class="sr-only" for="community-message">소모임에 보낼 메시지</label><textarea id="community-message" rows="2" maxlength="2400" placeholder="동료들에게 이야기를 남겨 주세요."></textarea><div class="composer-tools"><div class="compose-spacer"></div><span class="text-count">0 / 1,200</span><button class="send-button" type="submit">보내기</button></div></form><div class="composer-note"><span>이 소모임의 참여 회원끼리 나누는 대화예요.</span><span class="keyboard-hint">Enter 전송 · Shift+Enter 줄바꿈</span></div></div></section></main><dialog class="dialog"><div class="dialog-inner"></div></dialog>`;
  const q=selector=>host.querySelector(selector),frame=q('.community-frame'),list=q('.room-list'),head=q('.chat-head'),title=q('.chat-title h2'),subtitle=q('.chat-title p'),area=q('.message-area'),messageList=q('.message-list'),noRoom=q('.no-room'),emptyChat=q('.empty-chat'),composerWrap=q('.composer-wrap'),composer=q('.composer'),input=q('#community-message'),fileTray=q('.selected-files'),notice=q('.conversation-status'),connection=q('.connection-state'),loadPrevious=q('.previous-button'),newMessages=q('.new-messages'),dialog=q('.dialog'),dialogInner=q('.dialog-inner');
  const experienceStyle=el('link');experienceStyle.rel='stylesheet';experienceStyle.href='/unified-1225/community/experience.css?v=20261124-workspace2';host.prepend(experienceStyle);
  const mediaUsage=el('p','','media-usage');mediaUsage.setAttribute('aria-live','polite');composerWrap.append(mediaUsage);
  q('.search-icon').append(icon('search'));q('.mobile-back').append(icon('back'));q('.no-room .state-symbol').append(icon('chat'));q('.empty-chat .state-symbol').append(icon('people'));
  const supportPin=el('div',undefined,'support-pin');supportPin.hidden=true;supportPin.style.marginBlock='8px';q('.sidebar-tools').before(supportPin);
  q('.sidebar-tools').append(button('소모임 만들기',()=>membershipDialog('create'),'small-button','plus'),button('초대로 참여',()=>membershipDialog('join'),'small-button','join'));
  q('.sidebar-foot').append(button('',()=>void refresh(),'icon-button','refresh'));q('.sidebar-foot button').setAttribute('aria-label','소모임 목록 새로고침');
  q('.no-room .state-actions').append(button('새 소모임 만들기',()=>membershipDialog('create'),'primary-button'),button('초대로 참여하기',()=>membershipDialog('join')));
  if(!embedded&&UUID.test(fromRoomId||'')){
    const back=q('.home-link');back.href='/unified-1225/login/?roomId='+encodeURIComponent(fromRoomId);back.textContent='내 공간';
    const old=el('a','이전 기기 기록','quiet-link');old.href='/unified-1225/login/?roomId='+encodeURIComponent(fromRoomId)+'&localGroups=1';q('.top-actions').prepend(old);
  }
  const imageInput=el('input'),fileInput=el('input'),fileChoices=new WeakMap();
  for(const item of [imageInput,fileInput]){item.type='file';item.multiple=true;item.hidden=true;composer.append(item);}
  imageInput.accept='image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,video/3gpp';
  const toolbar=q('.composer-tools'),imageButton=button('사진',()=>chooseFiles(imageInput),'compose-action','image'),fileButton=button('파일',()=>chooseFiles(fileInput),'compose-action','file'),voiceButton=button('음성',()=>void toggleRecording(),'compose-action','mic'),libraryButton=button('자료실',()=>void chooseLibrary(),'compose-action','file');
  toolbar.prepend(imageButton,fileButton,voiceButton,libraryButton);
  q('.mobile-back').addEventListener('click',()=>{
    stopGroup(active);
    cancelRecording();
    if(embedded&&navigateRoom)navigateRoom(groupPath());
    else frame.classList.remove('chat-open');
  });
  q('#community-search').maxLength=100;q('#community-search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>void refresh({quiet:true}),250);});
  q('.record-cancel').addEventListener('click',cancelRecording);q('.record-finish').addEventListener('click',()=>void finishRecording());
  imageInput.addEventListener('change',()=>addFiles(imageInput));fileInput.addEventListener('change',()=>addFiles(fileInput));
  newMessages.addEventListener('click',()=>{if(active?.followLatest===false)void latestMessages(active);else scrollBottom();});area.addEventListener('scroll',()=>{if(active?.followLatest!==false&&area.scrollHeight-area.scrollTop-area.clientHeight<75)newMessages.hidden=true;});
  composer.addEventListener('submit',event=>{event.preventDefault();void sendNew();});
  input.addEventListener('input',()=>{if(active){active.draft=input.value;if(!store.saveDraft(active,input.value))setStatus('이 브라우저에는 임시 글을 보관할 수 없습니다. 전송한 대화는 다시 불러올 수 있어요.');}updateComposer();});
  input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing&&!event.ctrlKey&&!event.metaKey&&!event.altKey){event.preventDefault();void sendNew();}});
  loadPrevious.addEventListener('click',()=>{if(active)void fetchMessages(active,true);});
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});

  const commercial=mountCommercial({host,client,rooms:()=>rooms,isCurrent:current,isEnterprise:()=>person?.actorKind==='ENTERPRISE',onError:handleError});
  const orders=mountOrders({host,client,isCurrent:current,onError:handleError});
  const services=mountServices({host,client,rooms:()=>rooms,person:()=>person,isCurrent:current,onError:handleError});
  const network=mountNetwork({host,client,personId,person:()=>person,ownerPartnerView:()=>ownerLayout()&&ownerTab==='partners',isCurrent:current,onError:handleError,onOpenRoom:roomId=>refresh({selectRoomId:roomId})});
  const members=mountMembers({host,client,isCurrent:current,onError:handleError,onChanged:()=>refresh({quiet:true}),onInvite:room=>{if(active?.roomId===room.roomId)invitationDialog(active);}});
  const trialModal=createModal(host,'trial-host-dialog');let trialBridge=null;
  const notificationButton=button('알림',()=>void engagement.open('notifications'),'workbar-button');
  const engagement=mountEngagement({host,client,personId,rooms:()=>rooms,isCurrent:current,onError:handleError,onOpenRoom:openSource,onUnread:({total,counts})=>{roomUnread=counts;notificationButton.textContent=total?'알림 '+(total>99?'99+':total):'알림';notificationButton.setAttribute('aria-label',`알림 ${total}개`);renderRooms();}});
  const referralButton=button('추천·거래처 연결',()=>void network.open(),'workbar-button');
  const inquiryButton=button('제품 문의·견적',()=>void network.open('inquiries'),'workbar-button');
  const benefitsButton=button('내 혜택',()=>void network.open('benefits'),'workbar-button');
  const workActions=q('.member-work-actions');
  workActions.append(notificationButton,referralButton,inquiryButton,benefitsButton,button('내 개인비서',()=>void engagement.open('desk'),'workbar-button'),button('서비스·피드백',()=>void services.open(),'workbar-button'));

  const ownerTabs=[['peers','동료·학회 모임','people'],['partners','거래처 소통','chat']];
  let ownerTab=initialView==='contacts'?'partners':'peers',ownerHomeReady=false;
  const ownerLayout=()=>person?.actorKind==='CLINICAL'&&(embedded||UUID.test(fromRoomId||''));
  const tabForRoom=room=>room?.roomKind==='CLINICAL_ENTERPRISE_PAIR'?'partners':'peers';
  const baseFilter=()=>ownerTab==='partners'?'contacts':'all';
  function updateOwnerTabs(){
    for(const [id] of ownerTabs){const item=q('[data-community-owner-tab="'+id+'"]');item?.setAttribute('aria-pressed',String(id===ownerTab));}
    const partner=ownerTab==='partners';
    const more=q('.owner-community-more');if(more){more.hidden=partner;if(partner)more.open=false;}
    q('.sidebar-heading h1').firstChild.textContent=partner?'거래처 대화 ':'내 모임 ';
    q('.sidebar-head > p').textContent=partner?'기업 담당자를 초대하고 1:1로 이야기하세요.':'동문·학회·지역 동료를 초대하고 이야기하세요.';
    q('#community-search').placeholder=partner?'거래처·대화 이름 검색':'동료·소모임 이름 검색';
    q('.search-field .sr-only').textContent=partner?'거래처 검색':'동료·소모임 검색';
    noRoom.querySelector('h2').textContent=partner?'거래처와 이야기해 볼까요?':'동료들과 이야기해 볼까요?';
    noRoom.querySelector('p').textContent=partner?'왼쪽에서 거래처를 고르면 대화가 열려요.':'왼쪽에서 모임을 고르면 대화가 열려요.';
  }
  function selectOwnerTab(id){
    if(ownerTab===id)return;
    if(active?.sending||recording||recordingPending){pageNotice('메시지 전송이나 녹음을 마친 뒤 다른 탭으로 이동해 주세요.');return;}
    pageNotice('');ownerTab=id;
    if(active){active.draft=input.value;store.saveDraft(active,input.value);noSelection();}
    const target=groupPath();if(target!==location.pathname+location.search)history.replaceState(history.state,'',target);
    q('#community-search').value='';rooms=[];nextRooms=null;
    changeListFilter(baseFilter());renderRooms();
  }
  function renderOwnerHome(){
    if(ownerHomeReady)return;ownerHomeReady=true;host.dataset.ownerCommunity='true';
    const nav=q('.member-workbar'),tabs=el('div',undefined,'owner-community-tabs');
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label','모임방·그룹 채팅 종류');
    for(const [id,label,symbol]of ownerTabs){
      const item=button(label,()=>selectOwnerTab(id),'owner-community-tab',symbol);item.dataset.communityOwnerTab=id;item.setAttribute('aria-controls','owner-community-list');tabs.append(item);
    }
    q('.sidebar').id='owner-community-list';
    const more=el('details',undefined,'owner-community-more');more.append(el('summary','더 보기'),workActions);
    for(const action of [referralButton,inquiryButton,benefitsButton])action.remove();
    nav.replaceChildren(tabs,more);
    noRoom.querySelector('.state-actions').replaceChildren();
  }

  const workspace=mountWorkspace({nav:q('.workspace-tabs'),panel:q('.workspace-panel'),client,getScope:()=>active,isCurrent:current,embedded,isEnterprise:()=>person?.actorKind==='ENTERPRISE',onError:handleError,renderAttachment:attachmentNode,renderResource:resourceNode,onSource:(s,messageId)=>void openSource(s.roomId,'chat',{messageId}),onCommerce:()=>void commercial.open(),onOrder:(room,card)=>orders.request(room,card),onOrders:()=>void orders.open(),onBookmark:(room,kind,id)=>engagement.bookmark(room,kind,id),onSaved:room=>void engagement.open('bookmarks',{roomId:room.roomId,kind:'MATERIAL'}),onRead:(room,kind,seq)=>void engagement.markRead(room,kind,seq),onAdEvent:(room,id,event)=>void engagement.adEvent(room,id,event),onSelect:(tab,refreshChat)=>{area.hidden=!active||tab!=='chat';composerWrap.hidden=!active||tab!=='chat';newMessages.hidden=true;if(tab!=='chat')cancelRecording();else if(refreshChat&&active&&active.followLatest!==false)void fetchMessages(active);}});
  function changeListFilter(value){listFilter=value;renderSidebarTools();void refresh({quiet:true});}
  function vetPeerNetwork(){
    const group=el('nav',undefined,'community-vet-network');
    group.setAttribute('aria-label','수의사 네트워크');
    group.append(el('strong','수의사 네트워크'));
    const links=el('div',undefined,'community-vet-network-links');
    for(const [view,label] of [['questions','분야별 Q&A'],['directory','동료 수의사 찾기'],['associations','학회·협회·동문 모임']]){
      const a=el('a',label);a.href=vetUrl({view});a.target='_blank';a.rel='noopener noreferrer';links.append(a);
    }
    group.append(links);return group;
  }
  async function openPinnedSupport(trigger){
    if(!current()||trigger?.disabled)return;
    if(trigger)trigger.disabled=true;
    try{
      const existing=rooms.filter(r=>r.roomKind==='PLATFORM_SUPPORT_PAIR');
      if(existing.length===1){openRoomFromList(existing[0]);return;}
      const reply=parseBootstrap(await client.communityRequest('room_list',{filter:'all',q:'닥터펫 운영 상담'}));
      if(!current()||reply.personId!==personId)return;
      const candidates=[...new Map([...existing,...reply.rooms.filter(r=>r.roomKind==='PLATFORM_SUPPORT_PAIR')].map(r=>[r.roomId,r])).values()];
      if(candidates.length===1){openRoomFromList(candidates[0]);return;}
      const modal=createModal(host,'support-entry-dialog');
      if(candidates.length){
        modal.show('닥터펫 1:1 운영 상담','이어갈 상담을 선택해 주세요.');
        for(const r of candidates)modal.body.append(button(roomTitle(r)+(Number.isFinite(Date.parse(r.summary?.lastMessage?.createdAt))?' · '+timeFormat.format(new Date(r.summary.lastMessage.createdAt)):''),()=>{modal.dispose();openRoomFromList(r);},'small-button','chat'));
      }else{
        modal.show('닥터펫 1:1 운영 상담','아직 연결된 1:1 채팅이 없어요. 이용 문의를 남기면 운영팀 답변을 확인할 수 있어요.');
        modal.body.append(button('이용 문의 남기기',()=>{modal.dispose();void services.create('SUPPORT');},'primary-button'),button('내 문의 확인',()=>{modal.dispose();void services.open();}));
      }
    }catch(error){if(current())handleError(error);}
    finally{if(trigger)trigger.disabled=false;}
  }
  function renderSupportPin(){
    const slot=q('.support-pin'); if(!slot)return;
    const allowed=ownerLayout()||person?.actorKind==='CLINICAL';
    slot.hidden=!allowed;if(!allowed||slot.firstChild)return;
    const pinned=button('닥터펫 1:1 운영 상담',()=>void openPinnedSupport(pinned),'primary-button','chat');
    pinned.style.width='100%';slot.append(pinned);
  }
  function renderSidebarTools(){
    renderSupportPin();
    const tools=q('.sidebar-tools'),focused=tools.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;tools.replaceChildren();
    const invite=button(ownerLayout()?'기업 담당자 초대':'기업 초대 링크',contactInvitation,'primary-button','people');
    const trial=button('체험 대화',()=>void openTrialHost(),'small-button','chat');
    const create=button('소모임 만들기',()=>membershipDialog('create'),'small-button','plus');
    const join=button('초대로 참여',()=>membershipDialog('join'),'small-button','join');
    const hall=el('a','기업 입점관 · 상품 혜택','small-button');hall.href='/unified-1225/enterprise-hall/';
    const orderHistory=button('공동구매 신청 내역',()=>void orders.open(),'small-button');
    const more=el('details',undefined,'professional-services'),summary=el('summary','행사·지원·팀 관리');more.append(summary);
    const links=[['공동 행사 캘린더','/unified-1225/events/'],['구인·구직','/unified-1225/jobs/'],['무료지원센터','/unified-1225/support-center/'],['직원·담당자 관리','/unified-1225/organization/']].map(([label,url])=>{const a=el('a',label,'small-button');a.href=url;return a;});
    if(ownerLayout()){
      renderOwnerHome();updateOwnerTabs();
      if(ownerTab==='peers'){tools.append(create,join,button('모임 일정·자료',()=>void engagement.open('desk',{meeting:true}),'small-button','calendar'),vetPeerNetwork());}
      else{
        const manage=button('내 거래처·추천 관리',()=>void network.open(),'small-button owner-partner-manage');
        manage.setAttribute('aria-describedby','owner-partner-manage-note');
        const manageNote=el('p','연결된 거래처, 보낸·받은 초대, 가입 추천을 확인하세요.','owner-partner-manage-note');
        manageNote.id='owner-partner-manage-note';
        const historyTools=el('div',undefined,'owner-partner-history');
        historyTools.setAttribute('role','group');historyTools.setAttribute('aria-label','거래처 내역과 혜택');
        historyTools.append(button('문의·견적',()=>void network.open('inquiries')),
          button('공동구매 내역',()=>void orders.open()),
          button('내 이용 혜택',()=>void network.open('benefits')));
        tools.append(invite,manage,manageNote,historyTools);
      }
    }else{
      if(person?.actorKind==='CLINICAL')tools.append(invite);
      if(person?.actorKind==='ENTERPRISE')tools.append(button('병원·수의사 초대 링크',()=>void network.open(),'primary-button','people'));
      if(person?.actorKind==='CLINICAL'||rooms.some(isManager))tools.append(trial);
      tools.append(create,join);
      if(person?.actorKind==='CLINICAL'&&listFilter!=='contacts')tools.append(vetPeerNetwork());
      if(person?.actorKind==='ENTERPRISE'){tools.append(button('공동구매·광고·스폰서',()=>void commercial.open(),'commercial-entry'));const profile=el('a','무료 기업 홈페이지','small-button');profile.href='/unified-1225/enterprise-site/';const business=el('a','기업 상품·캠페인','small-button');business.href='/unified-1225/enterprise-business/';tools.append(profile,business);}
      more.append(...links);tools.append(hall,orderHistory,more);
    }
    if(focused){const target=[...tools.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===focused);target?.focus({preventScroll:true});}
    const filters=q('.list-filters');filters.replaceChildren();
    for(const [value,label]of (ownerLayout()?[[baseFilter(),'전체'],['unread','안 읽음']]:[['all','전체'],['contacts','1:1'],['groups','소모임'],['unread','안 읽음']])){const b=button(label,()=>changeListFilter(value),'list-filter');b.setAttribute('aria-pressed',String(listFilter===value));filters.append(b);}
  }
  function setStatus(text,error=false){notice.textContent=text;notice.dataset.error=String(error);}
  function pageNotice(text){const n=q('.global-notice');n.textContent=text;n.hidden=!text;}
  function persist(s){if(!store.saveOutbox(s,s.outbox)&&atScope(s))setStatus('전송 대기 중인 글을 이 브라우저에 보관할 수 없습니다. 페이지를 닫기 전에 전송 결과를 확인해 주세요.',true);}

  function watchActiveGroup(s){
    if(!s||s.stopGroupWatch||isPairRoom(s.room)||!atScope(s))return;
    const pinCurrent=()=>atScope(s)&&frame.classList.contains('chat-open');
    s.groupPins=mountGroupPins({client,scope:s,head,current:pinCurrent,
      open:itemId=>workspace.select('notices',{itemId}),onDenied:error=>handleError(error,s),
      onError:error=>pageNotice(error?.status===403?'공지 고정 권한을 확인해 주세요.':'고정 공지를 확인하지 못했습니다. 다시 시도해 주세요.')});
    s.stopGroupWatch=watchGroup({
      client,scope:s,current:()=>atScope(s)&&frame.classList.contains('chat-open'),
      onDenied:error=>handleError(error,s),
      onReady:()=>void s.groupPins?.refresh(),
      onEvents:async events=>{
        if(!atScope(s))return;
        if(events.some(e=>e.kind==='NOTICE'&&['PIN','REMOVE'].includes(e.change)))void s.groupPins?.refresh();
        for(const e of events)if(e.kind==='MESSAGE'&&e.change==='REMOVE'&&s.messages.delete(e.itemId))renderMessages(s);
        if(events.some(e=>e.change!=='READ'))void engagement.refreshNotifications();
        if(events.some(e=>e.kind==='MESSAGE'))await fetchMessages(s);
      }
    });
  }
  function stopGroup(s){if(s?.stopGroupWatch){s.stopGroupWatch();s.stopGroupWatch=null;s.groupPins?.dispose();s.groupPins=null;}}
  function clearRoom(s,{forget=false}={}){
    stopGroup(s);
    if(!s)return;clearTimeout(s.timer);s.controller?.abort();s.sendController?.abort();s.mediaControllers?.forEach(c=>c.abort());s.mediaControllers?.clear();
    for(const value of s.urls?.values()||[])URL.revokeObjectURL(value);s.urls?.clear();
    if(forget){store.clear(s);s.outbox=[];s.draft='';s.selectedFiles=[];s.messages.clear();roomStates.delete(`${s.personId}:${s.roomId}:${s.admissionId}`);}
  }
  function noSelection(){cancelRecording();clearRoom(active);active=null;generation++;workspace.clear();q('.workspace-tabs').hidden=true;q('.workspace-panel').hidden=true;head.hidden=true;area.hidden=true;composerWrap.hidden=true;noRoom.hidden=false;newMessages.hidden=true;messageList.replaceChildren();frame.classList.remove('chat-open');}
  function updateComposer(){
    const count=[...input.value].length,ready=!!active&&current()&&active.room.canWrite&&(!active.sending)&&!recording&&!recordingPending;
    q('.text-count').textContent=`${count.toLocaleString('ko-KR')} / 1,200`;q('.text-count').classList.toggle('over',count>MAX_TEXT);
    q('.send-button').disabled=!ready||count>MAX_TEXT||(!input.value.trim()&&!active?.selectedFiles.length&&!active?.selectedRefs?.length);
    for(const b of [imageButton,fileButton,voiceButton,libraryButton])b.disabled=!active||!current()||active.sending||!active.room.canWrite;
    imageButton.disabled||=!!recording||recordingPending;fileButton.disabled||=!!recording||recordingPending;voiceButton.disabled||=recordingPending;input.disabled=!active||!current()||!active.room.canWrite;
  }
  function groupPath(roomId){
    const url=new URL(location.href);
    if(roomId)url.searchParams.set('roomId',roomId);else url.searchParams.delete('roomId');
    if(ownerLayout())url.searchParams.set('view',ownerTab==='partners'?'contacts':'groups');
    url.searchParams.delete('messageId');
    url.searchParams.delete('shareId');
    return url.pathname+url.search;
  }
  function openRoomFromList(room){
    if(embedded&&navigateRoom&&room.roomId!==active?.roomId)navigateRoom(groupPath(room.roomId));
    else selectRoom(room);
  }
  function renderRooms(){
    list.replaceChildren();
    const search=q('#community-search').value.trim(),filtered=ownerLayout()?rooms.filter(room=>tabForRoom(room)===ownerTab):rooms;
    q('.room-count').textContent=String(ownerLayout()?filtered.length:totalRooms);
    if(ownerLayout())connection.textContent=ownerTab==='partners'?'거래처 대화 · 최근 대화순':'내 모임 · 최근 대화순';
    if(!filtered.length){list.append(el('p',search?'검색한 이름이 없습니다.':listFilter==='unread'?'확인하지 않은 새 내용이 없습니다.':ownerLayout()&&ownerTab==='partners'?'거래처가 초대를 수락하면 이곳에서 1:1 대화할 수 있어요.':listFilter==='contacts'?'아는 회원에게 초대 링크를 보내거나 받은 초대를 수락하면 1:1 대화가 이곳에 모입니다.':'아직 참여한 소모임이 없습니다. 새 모임을 만들거나 받은 초대로 참여해 보세요.','sidebar-empty'));if(nextRooms)list.append(button('다음 대화 목록 보기',()=>void refresh({quiet:true,more:true}),'load-more'));return;}
    for(const room of filtered){
      const name=roomTitle(room),b=button('',()=>openRoomFromList(room),'room-item'),avatar=el('span',name.slice(0,1),'room-avatar'),copy=el('span',undefined,'room-copy');b.replaceChildren(avatar,copy);
      copy.append(el('strong',name),el('span',roomLabel(room,person?.actorKind)+(room.memberCount===null?'':' · '+room.memberCount+'명')));
      const last=room.summary?.lastMessage;if(last){copy.append(el('span',last.text||(last.attachmentCount?'첨부 자료':'새 대화'),'room-preview'));const at=new Date(last.createdAt);if(Number.isFinite(at.getTime()))copy.append(el('time',timeFormat.format(at),'room-activity'));}else copy.append(el('span','첫 이야기를 나눠 보세요.','room-preview'));
      if(room.role==='OWNER'&&!['CLINICAL_ENTERPRISE_PAIR','PLATFORM_SUPPORT_PAIR','MEMBER_PAIR'].includes(room.roomKind))b.append(el('span','방장','room-owner'));
      const unread=roomUnread.has(room.roomId)?roomUnread.get(room.roomId):room.summary?.unreadCount||0;if(unread){const badge=el('span',unread>99?'99+':String(unread),'unread-badge');badge.setAttribute('aria-label','미확인 '+unread+'개');b.append(badge);}
      if(active?.roomId===room.roomId)b.setAttribute('aria-current','true');list.append(b);
    }
    if(nextRooms){const more=button('대화 목록 더 보기',()=>void refresh({quiet:true,more:true}),'load-more');more.disabled=refreshing;list.append(more);}
  }
  async function refresh({selectRoomId,initialAnchor=null,quiet=false,more=false}={}){
    if(!current()||more&&(refreshing||!nextRooms))return;refreshing=true;const run=++bootstrapRun;bootstrapController?.abort();bootstrapController=new AbortController();
    if(!quiet&&!embedded)connection.textContent='참여 정보를 확인하는 중';
    try{
      const raw=await client.communityRequest('room_list',{filter:listFilter,...(q('#community-search').value.trim()?{q:q('#community-search').value.trim()}:{}),...(more&&nextRooms?{before:nextRooms}:{})},{signal:bootstrapController.signal}),data=parseBootstrap(raw);
      if(!current()||run!==bootstrapRun)return;if(data.personId!==personId)throw Object.assign(Error('로그인한 회원 정보가 변경되었습니다. 다시 로그인해 주세요.'),{status:401});
      person=data;rooms=more?[...rooms.filter(r=>!data.rooms.some(n=>n.roomId===r.roomId)),...data.rooms]:data.rooms;nextRooms=data.nextBefore;totalRooms=data.totalRooms;
      renderSidebarTools();if(!embedded)q('.member-name').textContent=data.displayName?data.displayName+' 님':'';q('.member-type')?.replaceChildren(el('span','내 회원 유형'),el('strong',embedded&&ownerLayout()?'동물병원 원장방':data.actorKind==='ENTERPRISE'?'기업 회원':data.actorKind==='CLINICAL'?'수의사 회원':'승인 회원'));
      const requested=selectRoomId||active?.roomId;let selected=requested?rooms.find(r=>r.roomId===requested):null;
      if(requested&&!selected){const scoped=parseBootstrap(await client.communityMembership('room_scopes',{roomIds:[requested]},{signal:bootstrapController.signal}));if(!current()||run!==bootstrapRun)return;if(scoped.personId!==personId)throw Object.assign(Error('현재 회원을 다시 확인해 주세요.'),{status:401});selected=scoped.rooms[0]||null;}
      if(active&&requested===active.roomId&&(!selected||selected.admissionId!==active.admissionId)){clearRoom(active,{forget:true});noSelection();pageNotice('이 대화의 현재 참여 권한을 확인할 수 없습니다.');}
      else if(active&&selected?.roomId===active.roomId){active.room=selected;renderHeader(active);}
      renderRooms();if(!ownerLayout())connection.textContent='내 대화·소모임 '+totalRooms+'개 · 최근 대화순';
      if(selectRoomId){if(selected)await selectRoom(selected,initialAnchor);else pageNotice('현재 계정으로 참여 중인 대화만 열 수 있습니다.');}
      if(!totalRooms&&!ownerLayout()){q('.no-room h2').textContent='첫 소모임을 시작해 보세요';q('.no-room>p').textContent='마음 맞는 동료를 초대하고, 대화와 자료를 한곳에 모아보세요.';}
      if(commercePending){commercePending=false;void commercial.open();}
      if(entryPending){const entry=entryPending;entryPending=null;if(['desk','notifications','bookmarks'].includes(entry))void engagement.open(entry);if(entry==='services')void services.open();if(entry==='operating-support')void openPinnedSupport();if(entry==='orders')void orders.open();if(['network','inquiries','benefits'].includes(entry))void network.open(entry);}
      void engagement.refreshNotifications();
      if(pendingInvite){const invitation=pendingInvite;pendingInvite=null;membershipDialog('join',invitation);}
    }catch(error){if(current()&&run===bootstrapRun&&error.name!=='AbortError'){connection.textContent='연결을 확인해 주세요';handleError(error);}}
    finally{if(run===bootstrapRun){refreshing=false;const moreButton=list.querySelector('.load-more');if(moreButton)moreButton.disabled=false;}}
  }
  function renderHeader(s){
    s.groupPins?.syncRole();
    title.textContent=roomTitle(s.room);subtitle.textContent=roomLabel(s.room,person?.actorKind)+(s.room.memberCount===null?'':' · '+s.room.memberCount+'명 참여')+' · 내 역할 '+({OWNER:'방장',MODERATOR:'운영진',MEMBER:'회원'}[s.room.role]||'회원');q('.chat-avatar').textContent=roomTitle(s.room).slice(0,1);
    const actions=q('.chat-head-tools');actions.replaceChildren();
    const support=s.room.roomKind==='PLATFORM_SUPPORT_PAIR';
    if(isManager(s.room)&&!isPairRoom(s.room))actions.append(button('동료 초대',()=>invitationDialog(s),'small-button','people'));
    if(!support)actions.append(button('회원 관리',()=>members.open({...s.room,personId}),'small-button','people'));
    actions.append(button('검색',()=>void engagement.open('search',{roomId:s.roomId}),'small-button','search'));if(!support)actions.append(button('모임 정보',()=>roomInfo(s),'small-button','more'));
    input.placeholder=support?'닥터펫 운영팀과 이야기를 나눠 주세요.':'동료들에게 이야기를 남겨 주세요.';q('.composer-note>span').textContent=support?'닥터펫 운영팀과 해당 회원의 전용 1:1 상담입니다.':isPairRoom(s.room)?'초대를 수락한 두 회원의 전용 1:1 대화입니다.':'이 소모임의 참여 회원끼리 나누는 대화예요.';updateComposer();void renderGroupPhoto(s);
  }
  function selectRoom(room,initialAnchor=null){
    if(!current())return;if(ownerLayout()&&ownerTab!==tabForRoom(room)){ownerTab=tabForRoom(room);listFilter=baseFilter();renderSidebarTools();}if(active?.roomId===room.roomId&&active.admissionId===room.admissionId){frame.classList.add('chat-open');watchActiveGroup(active);return;}
    if(active){active.draft=input.value;store.saveDraft(active,input.value);}cancelRecording();clearRoom(active);generation++;
    let s=roomStates.get(stateKey(room));
    if(!s){s={personId,roomId:room.roomId,admissionId:room.admissionId,room,outbox:[],draft:'',selectedFiles:[],selectedRefs:[],messages:new Map(),urls:new Map(),mediaControllers:new Set(),nextBefore:null,loaded:false,loading:false,sending:false,followLatest:true,focusedMessage:null};s.draft=store.draft(s);s.outbox=store.outbox(s);roomStates.set(stateKey(room),s);}
    s.room=room;s.generation=generation;active=s;workspace.setRoom();q('.workspace-tabs').hidden=room.roomKind==='PLATFORM_SUPPORT_PAIR';head.hidden=false;area.hidden=false;composerWrap.hidden=false;noRoom.hidden=true;frame.classList.add('chat-open');messageList.replaceChildren();input.value=s.draft;setStatus(embedded?'':'대화를 불러오고 있습니다.');pageNotice('');newMessages.hidden=true;
    const url=new URL(location.href);url.searchParams.set('roomId',room.roomId);if(ownerLayout())url.searchParams.set('view',ownerTab==='partners'?'contacts':'groups');
    if(initialAnchor){s.followLatest=false;s.focusedMessage=initialAnchor;}
    else url.searchParams.delete('messageId');
    if(url.href!==location.href)history.replaceState(history.state,'',url.pathname+url.search);
    mediaUsage.textContent='';renderRooms();renderHeader(s);renderSelected();renderMessages(s);
    watchActiveGroup(s);
    return fetchMessages(s,false,initialAnchor);
  }
  function scrollBottom(){area.scrollTop=area.scrollHeight;newMessages.hidden=true;}
  async function openSource(roomId,tab='chat',source={}){
    await refresh({selectRoomId:roomId,quiet:true});const s=active;if(!s||s.roomId!==roomId)return;
    if(source.admissionId&&source.admissionId!==s.admissionId){pageNotice('이 기록을 저장했을 때와 현재 모임 참여 권한이 달라졌습니다. 현재 이용할 수 있는 기록을 확인해 주세요.');return;}
    if(tab!=='chat'){workspace.select(tab,{itemId:source.itemId});return;}
    s.followLatest=false;workspace.select('chat');const target=source.messageId||source.itemId;
    if(UUID.test(target||'')){s.controller?.abort();s.loading=false;s.focusedMessage=target;await fetchMessages(s,false,target);}
    else await latestMessages(s);
  }
  async function latestMessages(s){if(!atScope(s))return;s.controller?.abort();s.loading=false;s.followLatest=true;s.focusedMessage=null;s.messages.clear();s.loaded=false;const url=new URL(location.href);url.searchParams.delete('messageId');history.replaceState(null,'',url.pathname+url.search);newMessages.textContent='새 대화 보기';await fetchMessages(s);}
  async function fetchMessages(s,older=false,around=null){
    if(!atScope(s)||s.loading||document.visibilityState==='hidden'||workspace.section!=='chat'||older&&!s.nextBefore||!around&&!older&&s.followLatest===false)return;
    clearTimeout(s.timer);s.loading=true;const controller=new AbortController();s.controller=controller;if(older)loadPrevious.disabled=true;
    try{
      const response=await client.communityRequest('list',{roomId:s.roomId,admissionId:s.admissionId,...(around?{around}:older?{before:s.nextBefore}:{})},{signal:controller.signal});
      if(!atScope(s)||s.controller!==controller)return;const rows=readMessages(response,s),wasLoaded=s.loaded,oldHeight=area.scrollHeight,oldTop=area.scrollTop;
      // After a long offline interval, reopen pagination from the latest window
      // when it no longer overlaps cached history. Do not silently skip a gap.
      const shiftedWindow=!older&&s.messages.size>0&&rows.length>0&&Number.isSafeInteger(response.nextBefore)&&!rows.some(row=>s.messages.has(row.id));
      if(shiftedWindow||around)s.messages.clear();
      for(const row of rows)s.messages.set(row.id,row);
      const had=s.outbox.length;s.outbox=s.outbox.filter(row=>!s.messages.has(row.id));if(s.outbox.length!==had)persist(s);
      if(older||!wasLoaded||shiftedWindow||around)s.nextBefore=Number.isSafeInteger(response.nextBefore)?response.nextBefore:null;
      s.loaded=true;renderMessages(s);if(older)area.scrollTop=area.scrollHeight-oldHeight+oldTop;else if(!wasLoaded)scrollBottom();
      if(around){const target=[...messageList.children].find(node=>node.dataset.id===response.targetId);target?.classList.add('source-highlight');if(target){target.tabIndex=-1;target.scrollIntoView?.({block:'center',behavior:'smooth'});target.focus?.({preventScroll:true});}newMessages.textContent='최신 대화로 돌아가기';newMessages.hidden=false;const url=new URL(location.href);url.searchParams.set('messageId',around);history.replaceState(null,'',url.pathname+url.search);}
      if(response.mediaUsage){const u=response.mediaUsage;if([u.files,u.bytes,u.maxFiles,u.maxBytes].every(Number.isSafeInteger))mediaUsage.textContent=`대화 첨부 ${u.files}/${u.maxFiles}개 · ${u.bytes?sizeLabel(u.bytes):'0 MB'} / ${sizeLabel(u.maxBytes)} · 파일 20MB, 영상 90MB, 음성 12MB까지`;}
      if(!older&&!around&&s.followLatest!==false&&!area.hidden&&!host.querySelector('dialog[open]')&&area.getClientRects().length&&area.scrollHeight-area.scrollTop-area.clientHeight<100&&rows.length)void engagement.markRead(s,'MESSAGE',Math.max(...rows.map(row=>row.seq)));
      if(!s.sending&&!recording)setStatus('');connection.textContent='마지막 연결 '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Seoul'});
    }catch(error){if(atScope(s)&&error.name!=='AbortError'){if(around){newMessages.textContent='최신 대화로 돌아가기';newMessages.hidden=false;}handleError(error,s);}}
    finally{if(s.controller===controller){s.controller=null;s.loading=false;if(atScope(s)){loadPrevious.disabled=false;if(s.followLatest!==false)s.timer=setTimeout(()=>void fetchMessages(s),s.room.memberCount>=100?12000:s.room.memberCount>=30?6000:3500);}}}
  }
  function handleError(error,s=active){
    if((error?.status===401 && error.authRequired !== false)){onLogin?.('로그인이 만료되었습니다. 다시 로그인해 주세요.');return;}
    if(error?.status===403&&s&&!/^(?:WORKSPACE_|LIBRARY_)/.test(String(error.code||''))){clearRoom(s,{forget:true});if(active===s)noSelection();pageNotice('현재 소모임의 참여 권한을 다시 확인해 주세요.');void refresh({quiet:true});return;}
    const text=error?.message||'연결이 잠시 끊겼어요. 다시 시도해 주세요.';if(s&&atScope(s))setStatus(text,true);else pageNotice(text);
  }
  function renderMessages(s){
    if(!atScope(s))return;const nearBottom=area.scrollHeight-area.scrollTop-area.clientHeight<95;
    const ordered=[...s.messages.values()].sort((a,b)=>a.seq-b.seq),all=[...ordered,...s.outbox];
    const ids=new Set(all.map(row=>row.id));for(const node of [...messageList.children])if(!ids.has(node.dataset.id))node.remove();
    const existing=new Map([...messageList.children].map(node=>[node.dataset.id,node]));let added=false;
    for(const row of all){
      const pending=!s.messages.has(row.id),signature=pending?`${row.status}|${row.error}|${row.files.map(f=>f.uploaded).join(',')}`:'saved|'+JSON.stringify([row.receipt,row.resourceRefs]);
      let node=existing.get(row.id);
      if(node?.dataset.signature!==signature){const replacement=messageNode(s,row,pending);replacement.dataset.id=row.id;replacement.dataset.signature=signature;if(node){node.replaceWith(replacement);}else{messageList.append(replacement);added=true;}node=replacement;existing.set(row.id,node);}
    }
    // Prepending older records moves only newly loaded nodes, preserving active media.
    let reference=messageList.firstElementChild;for(const row of all){const node=existing.get(row.id);if(node!==reference)messageList.insertBefore(node,reference);reference=node.nextElementSibling;}
    emptyChat.hidden=all.length>0||!s.loaded;loadPrevious.hidden=!s.nextBefore;
    if(s.followLatest!==false){if(added&&nearBottom)scrollBottom();else if(added)newMessages.hidden=false;}
  }
  function messageNode(s,row,pending){
    const mine=pending||row.personId===personId,li=el('li',undefined,'message-row'+(mine?' mine':'')+(pending?' message-pending':'')+(pending&&row.status==='failed'?' message-failed':''));
    const body=el('div',undefined,'message-body'),bubble=el('div',undefined,'message-bubble'),name=mine?'나':row.senderName||'소모임 회원';
    li.append(el('span',name.slice(0,1),'sender-avatar'),body);if(!mine)body.append(el('div',name,'message-name'));
    bubble.append(el('div',row.text||'','message-text'));
    const attachments=pending?row.files:row.attachments;
    if(attachments.length){const holder=el('div',undefined,'attachments');for(const file of attachments)holder.append(pending?pendingAttachment(file):attachmentNode(s,file));bubble.append(holder);}
    if(row.resourceRefs?.length){const refs=el('div',undefined,'attachments');for(const ref of row.resourceRefs)refs.append(pending?el('p',ref.name||'자료실 공유 파일','library-reference-pending'):resourceNode(s,ref));bubble.append(refs);}
    body.append(bubble);const meta=el('div',undefined,'message-meta');
    if(pending){meta.append(el('span',row.status==='sending'?'보내는 중':row.error||'전송을 확인하지 못했어요.'));
      if(row.status!=='sending'){
        const missing=row.files.some(f=>!f.uploaded&&!f.file);
        meta.append(button(missing?'다시 작성':'다시 보내기',()=>missing?restorePending(s,row):void sendPending(s,row),''));
        meta.append(button('대기 취소',()=>{if(!atScope(s))return;s.outbox=s.outbox.filter(item=>item.id!==row.id);persist(s);renderMessages(s);},''));
      }
    }else{const date=new Date(row.createdAt);if(Number.isFinite(date.getTime())){const time=el('time',timeFormat.format(date));time.dateTime=date.toISOString();meta.append(time);}if(mine){const count=row.receipt?.readCount;meta.append(el('span',Number.isSafeInteger(count)&&count>0?(isPairRoom(s.room)?'읽음':`${count}명 읽음`):'전송됨'));}const save=button('저장',async()=>{save.disabled=true;try{await engagement.bookmark(s,'MESSAGE',row.id);if(atScope(s))save.textContent='저장됨';}catch(error){if(atScope(s)){save.disabled=false;setStatus(error.message||'저장하지 못했습니다.',true);}}},'');meta.append(save);}
    body.append(meta);return li;
  }
  function pendingAttachment(file){const box=el('div',undefined,'attachment'),b=el('div',undefined,'attachment-button'),mark=el('span',undefined,'attachment-icon'),copy=el('span',undefined,'attachment-copy');mark.append(icon(file.type.startsWith('audio/')?'mic':file.type.startsWith('image/')?'image':'file'));copy.append(el('strong',file.name),el('small',sizeLabel(file.size)));b.append(mark,copy);box.append(b);return box;}
  function attachmentNode(s,file){
    const box=pendingAttachment(file),original=box.firstElementChild,control=el('button',undefined,'attachment-button');control.type='button';control.append(...original.childNodes);original.replaceWith(control);
    const playable=file.type.startsWith('image/')||file.type.startsWith('audio/')||file.type.startsWith('video/');
    control.setAttribute('aria-label',file.name+(playable?' 열기':' 다운로드'));
    control.addEventListener('click',async()=>{
      if(!atScope(s)||control.disabled)return;control.disabled=true;const detail=control.querySelector('small');detail.textContent='불러오는 중…';const controller=new AbortController();s.mediaControllers.add(controller);
      try{
        let url=s.urls.get(file.id);
        if(!url){const blob=await client.communityRequest('download',{roomId:s.roomId,admissionId:s.admissionId,id:file.id},{signal:controller.signal});if(!atScope(s))return;if(!(blob instanceof Blob))throw Error('자료를 불러오지 못했습니다.');url=URL.createObjectURL(blob);s.urls.set(file.id,url);}
        if(!atScope(s))return;
        if(playable){
          const tag=file.type.startsWith('image/')?'img':file.type.startsWith('audio/')?'audio':'video',media=el(tag);media.src=url;if(tag==='img')media.alt=file.name;else{media.controls=true;media.preload='metadata';if(tag==='video')media.playsInline=true;}box.prepend(media);control.hidden=true;
          const link=el('a',file.name+' · 다운로드');link.href=url;link.download=file.name;box.append(link);
        }else{const link=el('a');link.href=url;link.download=file.name;box.append(link);link.click();link.remove();detail.textContent=sizeLabel(file.size);}
      }catch(error){if(atScope(s)&&error.name!=='AbortError'){detail.textContent='불러오지 못했어요. 다시 눌러 주세요.';handleError(error,s);}}
      finally{s.mediaControllers.delete(controller);if(atScope(s))control.disabled=false;}
    });return box;
  }
  function resourceNode(s,ref){
    const box=el('article',undefined,'library-reference');
    if(ref?.kind!=='LIBRARY'||!UUID.test(ref.shareId||'')||ref.available!==true||!UUID.test(ref.assetId||'')){box.classList.add('unavailable');box.append(el('strong','공유 자료 연결이 종료되었습니다.'),el('p','자료가 보관 처리되었거나 현재 이용 권한이 달라졌습니다.'));return box;}
    box.append(el('strong',ref.name||'공유 자료'),el('p',sizeLabel(ref.size)+' · 자료실에서 공유'));const status=el('p',''),open=button('파일 열기',async()=>{
      if(!atScope(s)||open.disabled)return;open.disabled=true;status.textContent='현재 자료 권한을 확인하고 있습니다.';const controller=new AbortController();s.mediaControllers.add(controller);
      try{const blob=await fetchWorkspaceMedia({client,assetId:ref.assetId,shareId:ref.shareId,signal:controller.signal});if(!atScope(s)||!box.isConnected)return;if(!(blob instanceof Blob))throw Error('자료를 확인하지 못했습니다.');const url=URL.createObjectURL(blob);s.urls.set('library:'+crypto.randomUUID(),url);
        const a=el('a');a.href=url;a.download=ref.name||'공유자료';a.click();status.textContent='다운로드를 시작했습니다.';
      }catch(error){if(atScope(s)&&box.isConnected)status.textContent=[403,404].includes(error.status)?'현재 이 자료를 열 수 없습니다. 공유한 회원에게 확인해 주세요.':error.message||'자료를 불러오지 못했습니다.';}
      finally{s.mediaControllers.delete(controller);if(open.isConnected)open.disabled=false;}
    });box.append(open,status);return box;
  }
  async function renderGroupPhoto(s){
    if(!atScope(s)||!UUID.test(s.room.photoAssetId||''))return;const id=s.room.photoAssetId,key='cover:'+id,avatar=q('.chat-avatar');
    try{let url=s.urls.get(key);if(!url){const blob=await fetchWorkspaceMedia({client,assetId:id,...(s.room.photoShareId?{shareId:s.room.photoShareId}:{})});if(!atScope(s)||s.room.photoAssetId!==id)return;url=URL.createObjectURL(blob);s.urls.set(key,url);}if(!atScope(s)||s.room.photoAssetId!==id)return;const img=el('img',undefined,'group-photo');img.src=url;img.alt=s.room.name+' 모임 사진';avatar.replaceChildren(img);}catch{/* The accessible initial remains when an optional cover is unavailable. */}
  }
  async function chooseLibrary(){
    const s=active;if(!s||!atScope(s))return;dialogFrame('자료실에서 공유','선택한 자료만 이 대화의 현재 참여 회원에게 공유합니다. 원본 파일을 복제하지 않습니다.');
    const form=el('form'),scope=field(form,'자료실','select'),term=field(form,'자료 이름·내용 검색','input',{type:'search',maxLength:100,placeholder:'검색어를 입력해 주세요'}),submit=button('찾기',null,'primary-button');submit.type='submit';
    for(const [value,label]of [['PERSONAL','내 개인 자료실'],['GROUP','이 모임 자료실']]){const option=el('option',label);option.value=value;scope.append(option);}form.append(submit);const status=el('p','자료실을 확인하고 있습니다.','dialog-status'),holder=el('div',undefined,'library-picker-list');dialogInner.append(form,status,holder);let cursor=null,loading=false,queryRun=0;
    const live=()=>atScope(s)&&holder.isConnected&&dialog.open;
    try{const overview=await client.communityMembership('workspace_overview',{});if(!live())return;for(const company of overview.enterprises||[])if(UUID.test(company.enterpriseId||'')){const option=el('option',company.name||'기업 자료실');option.value=company.enterpriseId;scope.append(option);}}catch(error){if(live()&&(error.status===401 && error.authRequired !== false)){handleError(error);return;}}
    async function load(more=false){if(!live()||loading)return;loading=true;const run=++queryRun;if(!more){holder.replaceChildren();cursor=null;}status.textContent='자료를 불러오고 있습니다.';
      try{const selected=scope.value,payload={scope:selected==='PERSONAL'||selected==='GROUP'?selected:'ENTERPRISE',...(selected==='GROUP'?{roomId:s.roomId}:UUID.test(selected)?{enterpriseId:selected}:{}),...(term.value.trim()?{search:term.value.trim()}:{}),...(more&&cursor?{cursor}:{})},answer=await client.communityMembership('library_list',payload);if(!live()||run!==queryRun)return;
        if(!Array.isArray(answer.items))throw Error('자료 목록을 확인하지 못했습니다.');holder.querySelector('.load-more')?.remove();
        for(const item of answer.items)if(UUID.test(item.id||'')&&item.asset){const row=el('article',undefined,'library-picker-row'),copy=el('div'),shareRequestId=crypto.randomUUID();copy.append(el('strong',item.title||item.asset.name||'자료'),el('p',sizeLabel(item.asset.size)));const add=button('공유할 자료 선택',async()=>{if(!live()||add.disabled)return;if((s.selectedRefs||[]).length>=10){status.textContent='자료실 파일은 한 번에 최대 10개까지 공유할 수 있습니다.';return;}add.disabled=true;status.textContent='이 대화에 공유할 권한을 확인하고 있습니다.';
          try{const result=await client.communityMembership('library_share_create',{requestId:shareRequestId,itemId:item.id,roomId:s.roomId});if(!live())return;const ref=result.share;if(!UUID.test(ref?.shareId||ref?.id||'')||ref.roomId!==s.roomId||ref.groupId!==s.room.groupId||ref.admissionId!==s.admissionId)throw Error('공유할 모임의 현재 권한을 다시 확인해 주세요.');s.selectedRefs||=[];if(!s.selectedRefs.some(r=>r.shareId===(ref.shareId||ref.id)))s.selectedRefs.push({kind:'LIBRARY',shareId:ref.shareId||ref.id,name:ref.name||item.title});dialog.close();renderSelected();setStatus('자료를 선택했습니다. 보내기를 누르면 대화에 공유됩니다.');}
          catch(error){if(live()){status.textContent=error.message||'자료를 공유하지 못했습니다.';add.disabled=false;}}
        });row.append(copy,add);holder.append(row);}
        cursor=UUID.test(answer.nextCursor||'')?answer.nextCursor:null;if(cursor)holder.append(button('자료 더 보기',()=>void load(true),'load-more'));status.textContent=holder.children.length?'선택한 자료를 확인하고 대화에서 보내 주세요.':'저장한 자료가 없습니다. 자료실에서 먼저 파일을 올려 주세요.';
      }catch(error){if(live())status.textContent=error.message||'자료실을 불러오지 못했습니다.';}finally{loading=false;}
    }
    form.addEventListener('submit',event=>{event.preventDefault();void load();});scope.addEventListener('change',()=>void load());const library=el('a','내 자료실 열기','small-button');library.href='/unified-1225/network-workspace/?view=files';dialogInner.append(library);await load();
  }
  async function prepareSharedDraft(shareId){const s=active;if(!s||!atScope(s)||!UUID.test(shareId||''))return;
    try{const value=await client.communityMembership('library_refs_authorize',{roomId:s.roomId,shareIds:[shareId],action:'WRITE'});if(!atScope(s))return;const ref=value.refs?.find(r=>r.shareId===shareId);if(!ref||value.admissionId!==s.admissionId||value.groupId!==s.room.groupId)throw Error('현재 이 대화에 공유할 수 없는 자료입니다.');s.selectedRefs||=[];if(!s.selectedRefs.some(r=>r.shareId===shareId))s.selectedRefs.push({kind:'LIBRARY',shareId,name:ref.name});renderSelected();setStatus('공유할 자료를 불러왔습니다. 보내기를 눌러 확인해 주세요.');}
    catch(error){if(atScope(s))setStatus(error.message||'자료 공유 권한을 확인하지 못했습니다.',true);}finally{const url=new URL(location.href);url.searchParams.delete('shareId');history.replaceState(null,'',url.pathname+url.search);}
  }
  function chooseFiles(control){if(!active||!atScope(active))return;fileChoices.set(control,{state:active,generation});control.click();}
  function addFiles(control){const chosen=[...control.files],selection=fileChoices.get(control);control.value='';fileChoices.delete(control);if(!selection||!atScope(selection.state)||selection.generation!==generation)return;for(const source of chosen){const error=fileIssue(source);if(error){setStatus(error,true);continue;}if(active.selectedFiles.length>=MAX_ATTACHMENTS){setStatus('한 번에 최대 10개까지 첨부할 수 있어요.',true);break;}const type=fileMime(source),file=source.type===type?source:new File([source],source.name,{type,lastModified:source.lastModified});active.selectedFiles.push({id:crypto.randomUUID(),file,name:file.name,type,size:file.size,uploaded:false});}renderSelected();}
  function renderSelected(){fileTray.replaceChildren();const s=active;fileTray.hidden=!s?.selectedFiles.length&&!s?.selectedRefs?.length;if(s){for(const file of s.selectedFiles){const chip=el('div',undefined,'selected-file'),remove=el('button','×');remove.type='button';remove.setAttribute('aria-label',file.name+' 첨부 취소');remove.addEventListener('click',()=>{if(!atScope(s))return;s.selectedFiles=s.selectedFiles.filter(f=>f.id!==file.id);renderSelected();});chip.append(el('span',file.name),remove);fileTray.append(chip);}for(const ref of s.selectedRefs||[]){const chip=el('div',undefined,'selected-file'),remove=button('취소',()=>{s.selectedRefs=s.selectedRefs.filter(r=>r.shareId!==ref.shareId);renderSelected();});chip.append(el('span',ref.name||'자료실 공유 파일'),remove);fileTray.append(chip);}}updateComposer();}
  async function sendNew(){
    const s=active,text=input.value.replace(/\r\n?/g,'\n').trim();if(!s||!atScope(s)||s.sending||recording||recordingPending||!s.room.canWrite)return;
    if([...text].length>MAX_TEXT){setStatus('메시지는 1,200자까지 보낼 수 있어요.',true);return;}if(!text&&!s.selectedFiles.length&&!s.selectedRefs?.length)return;
    if(s.outbox.length>=20){setStatus('전송 대기 중인 글을 먼저 확인해 주세요.',true);return;}
    const row={id:crypto.randomUUID(),personId:s.personId,roomId:s.roomId,admissionId:s.admissionId,text,files:s.selectedFiles,resourceRefs:s.selectedRefs||[],createdAt:Date.now(),status:'queued'};
    s.outbox.push(row);s.selectedFiles=[];s.selectedRefs=[];s.draft='';input.value='';store.saveDraft(s,'');persist(s);renderSelected();renderMessages(s);scrollBottom();await sendPending(s,row);
  }
  async function sendPending(s,row){
    if(!atScope(s)||s.sending||!s.room.canWrite)return;s.sending=true;row.status='sending';row.error='';const controller=new AbortController();s.sendController=controller;renderMessages(s);updateComposer();
    try{
      for(let i=0;i<row.files.length;i++){
        const file=row.files[i];if(file.uploaded)continue;if(!file.file)throw Error('첨부파일을 다시 선택해 주세요.');if(!atScope(s))throw new DOMException('방이 변경되었습니다.','AbortError');
        setStatus(`자료를 올리는 중이에요. ${i+1} / ${row.files.length}`);
        const result=await client.communityRequest('upload',{roomId:s.roomId,admissionId:s.admissionId,id:file.id,file:file.file},{signal:controller.signal});
        if(result?.id!==file.id)throw Error('자료의 전송 결과를 확인하지 못했습니다.');file.uploaded=true;persist(s);
      }
      if(!atScope(s))throw new DOMException('방이 변경되었습니다.','AbortError');
      setStatus('메시지를 보내는 중이에요.');const result=await client.communityRequest('send',{roomId:s.roomId,admissionId:s.admissionId,id:row.id,text:row.text,attachments:row.files.map(f=>f.id),...(row.resourceRefs?.length?{resourceRefs:row.resourceRefs.map(r=>({kind:'LIBRARY',shareId:r.shareId}))}:{})},{signal:controller.signal});
      if(result?.message?.id!==row.id||result.message.personId!==s.personId||!Number.isSafeInteger(result.message.seq)||!Array.isArray(result.message.attachments))throw Error('전송 결과를 확인하지 못했습니다. 다시 보내기를 눌러 확인해 주세요.');
      s.outbox=s.outbox.filter(item=>item.id!==row.id);persist(s);if(atScope(s)){s.messages.set(row.id,result.message);renderMessages(s);setStatus('메시지를 보냈어요.');scrollBottom();void latestMessages(s);void refresh({quiet:true});}
    }catch(error){row.status='failed';row.error=error.name==='AbortError'?'전송 결과를 다시 확인해 주세요.':error.message||'전송을 확인하지 못했어요.';persist(s);if(atScope(s)){renderMessages(s);handleError(error,s);}}
    finally{s.sending=false;if(s.sendController===controller)s.sendController=null;if(atScope(s))updateComposer();}
  }
  function restorePending(s,row){if(!atScope(s))return;if(input.value.trim()||s.selectedFiles.length||s.selectedRefs?.length){setStatus('현재 작성 중인 글을 먼저 보내거나 비운 뒤 다시 작성해 주세요.',true);return;}input.value=row.text;s.draft=row.text;s.selectedFiles=row.files.filter(f=>f.uploaded||f.file);s.selectedRefs=row.resourceRefs||[];s.outbox=s.outbox.filter(r=>r.id!==row.id);persist(s);store.saveDraft(s,row.text);renderMessages(s);renderSelected();setStatus('저장되지 않은 첨부파일을 다시 선택한 뒤 보내 주세요.');input.focus();}
  async function toggleRecording(){
    if(recordingPending)return;if(recording){await finishRecording();return;}const s=active;if(!s||!atScope(s))return;if(s.selectedFiles.length>=MAX_ATTACHMENTS){setStatus('한 번에 최대 10개까지 첨부할 수 있어요.',true);return;}
    const attempt=++recordingAttempt,startedGeneration=generation;recordingPending=true;updateComposer();
    try{
      const recorder=await startVoiceRecording();if(!atScope(s)||attempt!==recordingAttempt||startedGeneration!==generation||document.visibilityState==='hidden'){recorder.cancel();return;}
      recordingPending=false;recording={recorder,state:s,startedAt:Date.now()};q('.recording-bar').hidden=false;voiceButton.classList.add('recording');voiceButton.replaceChildren(icon('stop'),el('span','완료'));setStatus('녹음 후 완료를 누르면 첨부됩니다. 최대 1분까지 녹음할 수 있어요.');
      const tick=()=>{if(!recording)return;const sec=Math.min(60,Math.floor((Date.now()-recording.startedAt)/1000));q('.recording-label').textContent=`녹음 중 ${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;};tick();recordingClock=setInterval(tick,250);updateComposer();
      recorder.finished.then(file=>{if(recording?.recorder===recorder){finishRecordingUi();if(atScope(s)){const issue=fileIssue(file);if(issue){setStatus(issue,true);return;}s.selectedFiles.push({id:crypto.randomUUID(),file,name:file.name,type:fileMime(file),size:file.size,uploaded:false});renderSelected();setStatus('음성을 첨부했어요. 보내기를 누르면 소모임에 전송됩니다.');}}}).catch(error=>{if(recording?.recorder===recorder){finishRecordingUi();if(atScope(s)&&error.name!=='AbortError')setStatus(error.message||'녹음하지 못했습니다.',true);}});
    }catch(error){if(atScope(s)&&attempt===recordingAttempt)setStatus(error.name==='NotAllowedError'?'마이크 사용을 허용한 뒤 다시 눌러 주세요.':error.message||'마이크를 사용할 수 없습니다.',true);}
    finally{if(attempt===recordingAttempt){recordingPending=false;if(atScope(s))updateComposer();}}
  }
  function finishRecordingUi(){recording=null;clearInterval(recordingClock);recordingClock=null;q('.recording-bar').hidden=true;voiceButton.classList.remove('recording');voiceButton.replaceChildren(icon('mic'),el('span','음성'));updateComposer();}
  async function finishRecording(){if(recording)try{await recording.recorder.stop();}catch{/* The recorder's result handler owns feedback. */}}
  function cancelRecording(){recordingAttempt++;recordingPending=false;if(recording){const recorder=recording.recorder;finishRecordingUi();recorder.cancel();}else if(alive&&frame.isConnected)updateComposer();}

  function dialogFrame(heading,description){
    dialogInner.replaceChildren();const bar=el('div',undefined,'dialog-heading'),close=button('',()=>dialog.close(),'icon-button','close');close.setAttribute('aria-label','닫기');bar.append(el('h2',heading),close);dialogInner.append(bar);if(description)dialogInner.append(el('p',description));dialog.showModal();
  }
  function field(form,label,tag='input',options={}){const l=el('label',label),control=el(tag);Object.assign(control,options);l.append(control);form.append(l);return control;}
  function inviteShare(holder,url,status){const actions=el('div',undefined,'invite-share-actions'),qr=el('div',undefined,'invite-qr');actions.append(button('공유',async()=>{try{const result=await shareLink({url,title:'닥터펫 대화 초대'});if(holder.isConnected)status.textContent=result==='copied'?'초대 주소를 복사했습니다.':result==='cancelled'?'공유를 취소했습니다.':'공유할 초대 주소를 확인해 주세요.';}catch{if(holder.isConnected)status.textContent='초대 주소를 복사해 직접 보내 주세요.';}}),button('QR 보기',()=>{if(holder.isConnected)renderLinkQr(qr,url,{label:'닥터펫 초대 QR코드'});}),button('QR 이미지 저장',async()=>{try{await downloadLinkQr(url,{filename:'doctorpet-invitation-qr.png'});if(holder.isConnected)status.textContent='QR 이미지 다운로드를 시작했습니다.';}catch(error){if(holder.isConnected)status.textContent=error.message||'QR 이미지를 저장하지 못했습니다.';}}));holder.append(actions,qr);}
  function membershipDialog(kind,initial='',parentRoom=null){
    if(!current())return;const create=kind==='create';dialogFrame(create?'새 소모임 만들기':'초대로 참여',create?'동문, 학회, 지부, 친목 모임까지 함께할 동료들을 초대해 보세요. 모임을 만든 회원이 방장이 됩니다.':'받은 초대 링크 또는 코드를 넣어 주세요. 거래처 초대는 병원·수의사와 기업의 개별 1:1 대화로 연결됩니다.');
    const form=el('form'),name=create?field(form,'소모임 이름','input',{required:true,maxLength:80,placeholder:'예: 우리 지역 동물병원 모임'}):null,description=create?field(form,'모임 소개 (선택)','textarea',{maxLength:500,rows:3,placeholder:'동료들과 어떤 이야기를 나누고 싶나요?'}):null,invite=create?null:field(form,'초대 링크 또는 코드','textarea',{required:true,rows:3,maxLength:1024,placeholder:'받은 링크 또는 코드를 붙여 넣으세요.',value:initial,autocomplete:'off',spellcheck:false});
    let roomKind,parent,organization;
    if(create){
      const defaultKind=person?.actorKind==='STAFF'?'STAFF_COMMUNITY':person?.actorKind==='ENTERPRISE'?'ENTERPRISE_COMMUNITY':'CLINICAL_COMMUNITY';roomKind=defaultKind;
      const type=el('p',person?.actorKind==='STAFF'?'초대받은 동료끼리 참여하는 개인 소모임입니다.':person?.actorKind==='ENTERPRISE'?'기업 회원끼리 참여하는 기업 소모임입니다.':'병원·수의사 소모임입니다. 초대받은 기업과 직원도 함께 대화할 수 있습니다.','helper-text');form.prepend(type);
      parent=field(form,'소속 모임 (선택)','select');const none=el('option','독립 소모임');none.value='';parent.append(none);
      for(const row of rooms.filter(r=>r.role==='OWNER'&&r.roomKind===roomKind&&!r.organizationId)){const option=el('option',roomTitle(row)+'의 지부·분과');option.value=row.roomId;parent.append(option);}if(parentRoom&&!parentRoom.organizationId)parent.value=parentRoom.roomId;
      form.append(el('p','지부·분과도 별도의 초대로 참여합니다. 상위 모임 회원에게 대화가 자동으로 공개되지는 않습니다.','helper-text'));
      const managed=organizations.filter(o=>UUID.test(o.organizationId||'')&&o.permissions?.includes('TEAM_MANAGE')&&o.permissions.includes('CHAT_CONNECT'));
      if(managed.length){organization=field(form,'운영할 공간','select');const personal=el('option','개인 소모임');personal.value='';organization.append(personal);for(const o of managed){const option=el('option',o.name+' 내부 업무방');option.value=o.organizationId;organization.append(option);}
        const personalDescription=type.textContent;
        const update=()=>{roomKind=organization.value?'STAFF_COMMUNITY':defaultKind;parent.disabled=!!organization.value;if(organization.value){parent.value='';type.textContent='소속과 업무 채팅 권한이 승인된 동료만 초대로 참여합니다. 소속 권한을 회수하면 이 방의 접근도 종료됩니다.';}else type.textContent=personalDescription;};
        organization.addEventListener('change',update);if(managed.some(o=>o.organizationId===initialOrganizationId)){organization.value=initialOrganizationId;update();}
      }
    }
    const status=el('p','','dialog-status'),actions=el('div',undefined,'dialog-actions'),submit=button(create?'소모임 만들기':'참여하기',null,'primary-button');submit.type='submit';actions.append(button('취소',()=>dialog.close()),submit);form.append(status,actions);dialogInner.append(form);let requestId=null,lastPayload='';
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(!current()||submit.disabled)return;
      const payload=create?{name:name.value.trim(),description:description.value.trim(),roomKind,...(organization?.value?{organizationId:organization.value}:parent.value?{parentRoomId:parent.value}:{})}:{inviteToken:inviteFrom(invite.value)};
      if(create&&!payload.name){status.textContent='소모임 이름을 입력해 주세요.';return;}if(!create&&!payload.inviteToken){status.textContent='닥터펫 소모임 초대 링크 또는 64자리 코드를 확인해 주세요.';status.dataset.error='true';return;}
      const serial=JSON.stringify(payload);if(!requestId||lastPayload!==serial){requestId=crypto.randomUUID();lastPayload=serial;}submit.disabled=true;status.textContent=create?'소모임을 만들고 있습니다.':'참여 정보를 확인하고 있습니다.';status.dataset.error='false';
      try{const result=await client.communityMembership(create?'create_group':'accept_invitation',{requestId,...payload});if(!current())return;if(!UUID.test(result?.room?.roomId||''))throw Error('소모임 결과를 확인하지 못했습니다. 같은 버튼으로 다시 확인해 주세요.');if(!create)onInviteConsumed?.();dialog.close();await refresh({selectRoomId:result.room.roomId});}
      catch(error){if(current()&&form.isConnected){status.textContent=error.message||'처리하지 못했습니다. 잠시 후 다시 확인해 주세요.';status.dataset.error='true';if((error.status===401 && error.authRequired !== false))onLogin?.(status.textContent);}}
      finally{if(form.isConnected)submit.disabled=false;}
    });
  }
  function contactInvitation(){
    if(!current()||person?.actorKind!=='CLINICAL')return;dialogFrame('내 기업 초대 링크','같은 링크를 아는 기업에 전달하세요. 기업이 참여할 때마다 각각의 1:1 대화가 내 기업 목록에 추가됩니다.');
    const status=el('p','','dialog-status'),create=button('기업 초대 링크 만들기',null,'primary-button'),holder=el('div',undefined,'invite-copy');holder.append(create,status);dialogInner.append(holder,el('p','초대받은 기업은 승인된 기업 계정으로 참여합니다. 기업끼리 서로의 1:1 대화를 볼 수 없습니다.','helper-text'));dialogInner.append(button('가입 전 기업 체험 초대',()=>trialInvitation(null),'small-button'),button('만든 기업 초대 관리',()=>{dialog.close();void members.open();},'small-button'));if(ownerLayout())dialogInner.append(button('체험 대화 보기',()=>{dialog.close();void openTrialHost();},'small-button','chat'));const requestId=crypto.randomUUID();
    create.addEventListener('click',async()=>{
      if(!current()||create.disabled)return;create.disabled=true;status.textContent='초대 링크를 만들고 있습니다.';
      try{const result=await client.communityMembership('create_contact_invitation',{requestId});if(!current()||!holder.isConnected)return;if(!INVITE.test(result?.inviteToken||''))throw Error('초대 결과를 확인하지 못했습니다. 다시 눌러 주세요.');
        const url='https://drpet.kr/community/#invite='+result.inviteToken,box=el('input');box.value=url;box.readOnly=true;box.setAttribute('aria-label','내 기업 초대 링크');box.addEventListener('focus',()=>box.select());create.hidden=true;
        holder.prepend(box,button('기업 초대 링크 복사',async()=>{try{await navigator.clipboard.writeText(url);if(holder.isConnected)status.textContent='링크를 복사했어요. 초대할 기업에 직접 보내 주세요.';}catch{box.focus();box.select();status.textContent='링크를 선택한 뒤 복사해 주세요.';}},'primary-button'));inviteShare(holder,url,status);const expiry=new Date(result.expiresAt);status.textContent=Number.isFinite(expiry.getTime())?'초대 유효기간: '+timeFormat.format(expiry):'초대 링크를 만들었습니다.';
      }catch(error){if(current()&&holder.isConnected){status.textContent=error.message||'초대를 만들지 못했습니다.';status.dataset.error='true';create.disabled=false;if((error.status===401 && error.authRequired !== false))onLogin?.(status.textContent);}}
    });
  }
  async function openTrialHost(room=null){
    if(!current())return;trialBridge?.dispose?.();trialBridge=null;const run=trialModal.show('체험 대화','초대받은 방문자의 대화를 확인합니다.');const container=el('div');trialModal.body.append(container);
    try{const module=await import('./trial-bridge.mjs?v=20261124-expansion1');if(!current()||!trialModal.current(run))return;const view=await module.mountTrialHost({container,client,room,isCurrent:()=>current()&&trialModal.current(run),onError:error=>{if((error.status===401 && error.authRequired !== false))handleError(error);}});if(current()&&trialModal.current(run))trialBridge=view;else view?.dispose?.();}
    catch(error){if(current()&&trialModal.current(run))container.textContent=error.message||'체험 대화를 불러오지 못했습니다.';}
  }
  trialModal.dialog.addEventListener('close',()=>{trialBridge?.dispose?.();trialBridge=null;});
  function trialInvitation(s){
    if(!current()||(s?(!atScope(s)||!isManager(s.room)):person?.actorKind!=='CLINICAL'))return;dialogFrame(s?'가입 전 모임 체험 초대':'가입 전 기업 체험 초대',s?'처음 방문한 동료가 가입 전에 이 모임의 체험 대화에 참여할 수 있는 링크입니다.':'처음 방문한 기업이 가입 전에 원장·수의사와 개별 체험 대화를 시작할 수 있습니다.');
    const holder=el('div',undefined,'invite-copy'),status=el('p','','dialog-status'),create=button('체험 초대 링크 만들기',null,'primary-button'),requestId=crypto.randomUUID();holder.append(create,status);dialogInner.append(holder);
    create.addEventListener('click',async()=>{if(!current()||create.disabled||(s&&!atScope(s)))return;create.disabled=true;status.textContent='체험 초대를 만들고 있습니다.';
      try{const result=await client.communityMembership('create_trial_invitation',{requestId,targetKind:s?'GROUP':'CONTACT',...(s?{roomId:s.roomId,admissionId:s.admissionId}:{})});if(!current()||!holder.isConnected||(s&&!atScope(s)))return;if(!/^[a-f0-9]{64}$/.test(result.trialToken||''))throw Error('체험 초대를 확인하지 못했습니다. 다시 확인해 주세요.');const url=location.origin+'/unified-1225/community/try/#'+result.trialToken,box=el('input');box.value=url;box.readOnly=true;box.setAttribute('aria-label','가입 전 체험 초대 링크');box.addEventListener('focus',()=>box.select());create.hidden=true;holder.prepend(box,button('체험 링크 복사',async()=>{try{await navigator.clipboard.writeText(url);if(holder.isConnected)status.textContent='링크를 복사했습니다. 초대할 분에게 직접 보내 주세요.';}catch{box.focus();box.select();status.textContent='링크를 선택한 뒤 복사해 주세요.';}},'primary-button'));inviteShare(holder,url,status);status.textContent='체험 초대 만료: '+timeFormat.format(new Date(result.expiresAt));}
      catch(error){if(current()&&holder.isConnected){status.textContent=error.message||'체험 초대를 만들지 못했습니다.';create.disabled=false;}}
    });
  }
  function invitationDialog(s){
    if(!atScope(s)||!isManager(s.room))return;dialogFrame('동료 초대',s.room.name+'에서 함께 이야기할 동료에게 초대 링크를 전달해 주세요.');
    const status=el('p','','dialog-status'),create=button('초대 링크 만들기',null,'primary-button'),holder=el('div',undefined,'invite-copy');holder.append(create,status);dialogInner.append(holder);if(!isPairRoom(s.room))dialogInner.append(button('가입 전 체험 초대',()=>trialInvitation(s),'small-button'));const requestId=crypto.randomUUID();
    create.addEventListener('click',async()=>{
      if(!atScope(s)||create.disabled)return;create.disabled=true;status.textContent='초대 링크를 만들고 있습니다.';
      try{const result=await client.communityMembership('create_invitation',{requestId,roomId:s.roomId,admissionId:s.admissionId});if(!atScope(s)||!holder.isConnected)return;if(!INVITE.test(result?.inviteToken||''))throw Error('초대 결과를 확인하지 못했습니다. 다시 눌러 주세요.');
        const url='https://drpet.kr/community/#invite='+result.inviteToken,box=el('input');box.value=url;box.readOnly=true;box.setAttribute('aria-label','소모임 초대 링크');box.addEventListener('focus',()=>box.select());create.hidden=true;
        holder.prepend(box,button('초대 링크 복사',async()=>{try{await navigator.clipboard.writeText(url);if(holder.isConnected)status.textContent='링크를 복사했어요. 초대할 동료에게 직접 보내 주세요.';}catch{box.focus();box.select();status.textContent='링크를 길게 누르거나 선택한 뒤 복사해 주세요.';}},'primary-button'));
        inviteShare(holder,url,status);
        const expiry=new Date(result.expiresAt);status.textContent=Number.isFinite(expiry.getTime())?'초대 유효기간: '+timeFormat.format(expiry):'초대 링크를 만들었습니다.';
      }catch(error){if(atScope(s)&&holder.isConnected){status.textContent=error.message||'초대를 만들지 못했습니다.';status.dataset.error='true';create.disabled=false;}}
    });
  }
  function roomInfo(s){
    if(!atScope(s))return;dialogFrame(roomTitle(s.room),s.room.description||'이 소모임에 참여한 회원들과 대화와 자료를 함께 나눕니다.');
    dialogInner.append(el('p',(s.room.memberCount===null?'참여 회원':s.room.memberCount+'명 참여')+' · '+(s.room.role==='OWNER'?'내가 방장인 모임':'참여 중인 모임'),'helper-text'));
    const actions=el('div',undefined,'state-actions');if(isManager(s.room)&&!isPairRoom(s.room))actions.append(button('동료 초대',()=>{dialog.close();invitationDialog(s);},'primary-button','people'),button('모임 소개·사진 편집',()=>editGroup(s)));
    if(s.room.role==='OWNER'&&!isPairRoom(s.room)&&s.room.roomKind!=='REFERRAL_COMMUNITY')actions.append(button('지부·분과 만들기',()=>membershipDialog('create','',s.room)));
    if(isManager(s.room)&&!isPairRoom(s.room))actions.append(button('체험 참여 관리',()=>{dialog.close();void openTrialHost(s.room);}));
    actions.append(button(s.room.role==='OWNER'?'모임 종료':'모임 나가기',()=>confirmLeave(s)));dialogInner.append(actions);
  }
  function editGroup(s){
    if(!atScope(s)||!isManager(s.room)||isPairRoom(s.room))return;dialogFrame('모임 소개와 사진','이름과 소개, 대표 사진은 현재 모임 회원에게 표시됩니다.');
    const form=el('form'),name=field(form,'모임 이름','input',{required:true,maxLength:80,value:s.room.name}),description=field(form,'모임 소개','textarea',{maxLength:1000,rows:4,value:s.room.description||''}),photo=field(form,'대표 사진 · 최대 10MB','input',{type:'file',accept:'image/jpeg,image/png,image/webp,image/gif'}),remove=field(form,'현재 대표 사진 지우기','input',{type:'checkbox'}),status=el('p','','dialog-status'),save=button('변경 저장',null,'primary-button');save.type='submit';form.append(status,save);dialogInner.append(form);let uploaded=null,chosen=null,uploadRequestId=crypto.randomUUID(),requestId=crypto.randomUUID(),last='';
    const live=()=>atScope(s)&&form.isConnected&&dialog.open;photo.addEventListener('change',()=>{chosen=photo.files?.[0]||null;uploaded=null;uploadRequestId=crypto.randomUUID();remove.checked=false;});
    form.addEventListener('submit',async event=>{event.preventDefault();if(!live()||save.disabled)return;save.disabled=true;status.textContent='변경 내용을 저장하고 있습니다.';
      try{let photoAssetId=remove.checked?null:s.room.photoAssetId||null;
        if(chosen&&!remove.checked){if(!/^image\/(jpeg|png|webp|gif)$/.test(chosen.type)||chosen.size>10*1024*1024)throw Error('10MB 이하의 JPG·PNG·WEBP·GIF 사진을 선택해 주세요.');if(!uploaded)uploaded=await uploadWorkspaceMedia({client,scope:'GROUP',roomId:s.roomId,file:chosen,requestId:uploadRequestId});if(!live())return;photoAssetId=uploaded.assetId;}
        const payload={roomId:s.roomId,expectedVersion:s.room.version||1,name:name.value.trim(),description:description.value.trim(),photoAssetId},serial=JSON.stringify(payload);if(serial!==last){requestId=crypto.randomUUID();last=serial;}const result=await client.communityMembership('group_update',{requestId,...payload});if(!live())return;if(result.room?.roomId!==s.roomId)throw Error('모임 변경 결과를 확인하지 못했습니다. 같은 버튼으로 다시 확인해 주세요.');dialog.close();await refresh({selectRoomId:s.roomId,quiet:true});setStatus('모임 소개와 사진을 저장했습니다.');
      }catch(error){if(live()){status.textContent=error.status===409?'다른 운영진이 모임을 수정했습니다. 창을 닫고 최신 내용을 확인한 뒤 다시 편집해 주세요.':error.message||'모임을 수정하지 못했습니다.';status.dataset.error='true';}}
      finally{if(save.isConnected)save.disabled=false;}
    });
  }
  function confirmLeave(s){
    if(!atScope(s))return;const owner=s.room.role==='OWNER';dialogFrame(owner?'소모임을 종료할까요?':'이 소모임에서 나갈까요?',owner?'종료하면 참여 회원의 대화 이용과 남은 초대가 종료됩니다. 보관된 서버 기록은 삭제하지 않습니다.':'나간 뒤 다시 참여하려면 새 초대가 필요합니다. 이 기기의 작성 중인 글과 전송 대기 목록은 지워집니다.');
    const status=el('p','','dialog-status'),actions=el('div',undefined,'dialog-actions'),confirm=button(owner?'모임 종료':'나가기',null,'primary-button'),requestId=crypto.randomUUID();actions.append(button('계속 참여',()=>dialog.close()),confirm);dialogInner.append(status,actions);
    confirm.addEventListener('click',async()=>{
      if(!atScope(s)||confirm.disabled)return;confirm.disabled=true;status.textContent='참여 상태를 변경하고 있습니다.';
      try{await client.communityMembership(owner?'archive_group':'leave_group',{requestId,roomId:s.roomId,admissionId:s.admissionId});if(!atScope(s))return;clearRoom(s,{forget:true});dialog.close();noSelection();await refresh();pageNotice(owner?'소모임을 종료했습니다.':'소모임에서 나왔습니다.');}
      catch(error){if(current()&&status.isConnected){status.textContent=error.message||'변경 결과를 확인하지 못했습니다.';status.dataset.error='true';confirm.disabled=false;}}
    });
  }
  const onVisible=()=>{if(!current())return;if(document.visibilityState==='hidden'){clearTimeout(active?.timer);cancelRecording();}else{void refresh({quiet:true});if(active)void fetchMessages(active);}};
  document.addEventListener('visibilitychange',onVisible);
  const initialQuery=new URL(location.href).searchParams,initialMessageId=initialQuery.get('messageId'),initialShareId=initialQuery.get('shareId');
  await refresh({selectRoomId:UUID.test(initialRoomId||'')?initialRoomId:null,initialAnchor:UUID.test(initialMessageId||'')?initialMessageId:null});
  if(current()&&organizations.some(o=>o.organizationId===initialOrganizationId&&o.permissions?.includes('TEAM_MANAGE')&&o.permissions.includes('CHAT_CONNECT')))membershipDialog('create');
  if(active&&UUID.test(initialShareId||''))await prepareSharedDraft(initialShareId);

  let stopGroupInvitations;
  if(current()&&person?.actorKind==='CLINICAL'){
    const groupSlot=el('div');groupSlot.hidden=true;
    groupSlot.setAttribute('aria-label','추천 모임 초대');
    groupSlot.setAttribute('role','group');
    groupSlot.style.cssText='max-height:9rem;overflow:auto';
    q('.sidebar-tools').before(groupSlot);
    stopGroupInvitations=mountGroupInvitations({client,slot:groupSlot,current,
      onChanged:async()=>{pageNotice('모임에 참여했습니다.');await refresh({quiet:true});},
      onError:error=>{if(error?.status===401)handleError(error);else pageNotice('초대 상태를 다시 확인해 주세요.');}
    });
  }
  const listTimer=setInterval(()=>{if(current()&&document.visibilityState!=='hidden'){if(rooms.length>60)void engagement.refreshNotifications();else void refresh({quiet:true});}},25000);
  return {dispose(){if(!alive)return;alive=false;stopGroupInvitations?.();clearInterval(listTimer);clearTimeout(searchTimer);workspace.dispose();commercial.dispose();engagement.dispose();members.dispose();services.dispose();orders.dispose();network.dispose();trialBridge?.dispose?.();trialModal.dispose();generation++;bootstrapRun++;bootstrapController?.abort();cancelRecording();for(const s of roomStates.values())clearRoom(s);document.removeEventListener('visibilitychange',onVisible);dialog.close();if(frame.isConnected&&host.contains(frame))host.replaceChildren();}};
}
