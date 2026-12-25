import {formatEziDisplayName} from '../shared/ezi-display-name.mjs?v=20261204-ezi-wrap';
import {enterpriseInteriorHref} from '../shared/enterprise-interior.mjs?v=20261202-enterprise-interiors';
// v150 presentation adapter: existing identity, controls, scopes and event handlers stay authoritative.
import {icon} from './reused/original-icons.mjs';
import {PUBLIC_HOME_PATH} from '../public-home-navigation.mjs';
const moved=new WeakMap();
const roles={hospital:'동물병원방',vet:'수의사방',enterprise:'기업방'};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function verifiedMemberName(response,personId){
 if(typeof personId!=='string'||!UUID.test(personId)||!response||response.personId!==personId||typeof response.displayName!=='string')return '';
 const name=response.displayName.trim();return name&&name.length<=100&&!/[\u0000-\u001f\u007f@]/.test(name)?name:'';
}
function placeClinicalRoomCard(host,header,actions,record,kind){
 const vet=kind==='vet',doc=host.ownerDocument,sidebar=host.querySelector(vet?'.vr-sidebar':'.hzip-sidebar');
 const brand=sidebar?.querySelector(vet?'.vr-brand':'.hzip-brand');
 if(!brand)return;
 const publicHome=doc.createElement('a');
 publicHome.className=(vet?'vr-brand':'hzip-brand')+' dr-owner-brand';publicHome.href=PUBLIC_HOME_PATH;
 publicHome.setAttribute('aria-label','닥터펫 동물병원 성장 플랫폼 홈');
 publicHome.append(...brand.childNodes);brand.remove();
 sidebar.querySelector('.dp-verified-identity')?.remove();
 header.querySelector('.hzip-mobile-logo,.vr-mobile-brand')?.remove();
 if(vet){header.querySelector('.vr-identity')?.remove();header.querySelector('.vr-breadcrumb')?.remove();}
 actions.querySelector('.hzip-hospital-name')?.remove();
 header.className='dr-owner-card';actions.className='dr-owner-controls';
 const shell=sidebar.closest(vet?'#dp-vet-room':'.hzip-surface');
 const bell=actions.querySelector('[data-dp-header-card="notifications"]');
 const roomSwitch=actions.querySelector('.workspace-switch'),profile=actions.querySelector('.workspace-profile');
 const panel=doc.createElement('section');panel.className='dr-owner-room-menu';panel.id='dr-owner-room-menu';
 panel.hidden=true;panel.setAttribute('aria-label','내 방 메뉴');
 const menuTitle=doc.createElement('strong');menuTitle.className='dr-owner-room-menu-title';menuTitle.textContent='내 방';
 const mobileBell=doc.createElement('a');mobileBell.className='dr-owner-menu-notifications';mobileBell.href='/unified-1225/work-hub/?view=notifications';mobileBell.innerHTML=icon('bell')+'<span>알림</span>';
 panel.append(menuTitle,mobileBell);
 if(roomSwitch)panel.append(roomSwitch);if(profile)panel.append(profile);
 if(bell)bell.classList.add('dr-owner-desktop-bell');
 const desktop=doc.createElement('button');desktop.type='button';desktop.className='dr-owner-desktop-room-trigger dr-owner-top-room-trigger';desktop.setAttribute('aria-label','내 방');desktop.title='내 방';desktop.innerHTML=icon('grid');
 const mobile=host.querySelector('.dr-mobile-nav [data-dr-rooms]');
 const triggers=[desktop,mobile].filter(Boolean);let lastTrigger=null;
 const setOpen=open=>{panel.hidden=!open;for(const trigger of triggers)trigger.setAttribute('aria-expanded',String(open));};
 for(const trigger of triggers){
  trigger.setAttribute('aria-controls',panel.id);trigger.setAttribute('aria-expanded','false');
  trigger.addEventListener('click',()=>{lastTrigger=trigger;if(trigger===desktop&&panel.hidden){const y=desktop.getBoundingClientRect().bottom;panel.style.setProperty('--dr-room-menu-anchor',Math.ceil(y+8)+'px');}setOpen(panel.hidden);});
 }
 mobileBell.addEventListener('click',()=>setOpen(false));
 const onClick=event=>{if(!panel.hidden&&!panel.contains(event.target)&&!triggers.some(t=>t.contains(event.target)))setOpen(false);};
 const onKey=event=>{if(event.key==='Escape'&&!panel.hidden){event.preventDefault();setOpen(false);lastTrigger?.focus();}};
 doc.addEventListener('click',onClick);doc.addEventListener('keydown',onKey);
 record.controller.signal.addEventListener('abort',()=>{doc.removeEventListener('click',onClick);doc.removeEventListener('keydown',onKey);},{once:true});
 const dots=[mobile,bell].filter(Boolean).map(node=>{const dot=doc.createElement('span');dot.className='dr-owner-alert-dot';dot.hidden=true;dot.setAttribute('aria-hidden','true');node.append(dot);return {node,dot};});
 sidebar.prepend(header);actions.append(desktop);sidebar.append(publicHome);shell?.append(panel);shell?.classList.add(vet?'dr-vet-room':'dr-owner-room','dr-owner-header-small');
 return count=>{for(const {node,dot} of dots){dot.hidden=count===0;const label=node===mobile?'내 방':'알림';node.setAttribute('aria-label',count?label+' · 확인하지 않은 대화·모임 알림 '+count+'개':label);}};

}
export function restoreCompactHeader(host){
 const record=moved.get(host);moved.delete(host);
 record?.controller.abort();
 if(record?.section){
  record.section.classList.remove('dp-compact-referral');
  if(record.section.isConnected&&record.original.isConnected)record.original.append(record.section);
 }
}
export function mountCompactHeader(host,room,client){
 if(room?.source!=='OPERATING_STATUS'||!roles[room.kind]||!UUID.test(room.personId||'')||client?.signedIn!==true)return;
 const doc=host.ownerDocument,header=host.querySelector('.hzip-topbar,.vr-topbar,.enterprise-shell .dp-top');
 const actions=header?.querySelector('.hzip-header-actions,.vr-header-actions,.dp-top-actions');
 if(!actions||header.querySelector('.dp-compact-identity'))return;
 const identity=doc.createElement('div');identity.className='dp-compact-identity';
 const name=doc.createElement('strong');name.textContent=room.name||roles[room.kind];name.title=name.textContent;if(room.kind==='hospital')formatEziDisplayName(name,name.textContent);
 const caption=doc.createElement('small'),role=room.kind==='hospital'?(room.isOwner?'원장님':'동물병원 회원'):room.kind==='vet'?'수의사님':'기업 담당자';
 caption.textContent=room.kind==='vet'?roles.vet:role;identity.append(name);
 if(room.kind==='hospital'&&room.isOwner===true){
  const row=doc.createElement('div');row.className='dr-owner-caption-row';
  const badge=doc.createElement('span');badge.className='dr-owner-private-badge';
  const tick=doc.createElement('span');tick.setAttribute('aria-hidden','true');tick.textContent='✓';
  badge.append(tick,doc.createTextNode('전용 공간'));row.append(caption,badge);identity.append(row);
 }else identity.append(caption);
 header.classList.add('dp-compact-header');actions.classList.add('dp-compact-actions');header.prepend(identity);
 const record={controller:new AbortController(),section:null,original:null};moved.set(host,record);
 const alive=()=>moved.get(host)===record&&!record.controller.signal.aborted&&client.signedIn===true&&header.isConnected&&host.contains(header);
 // Keep the verified room actions mounted across category views. Style the
 // existing controls rather than replacing menus, listeners, or role data.
 const account=actions.querySelector('.workspace-profile,.dr-account-menu');
 const panel=account?.querySelector('.workspace-popover-panel,.hzip-popover-panel,.dr-account-panel');
 if(room.kind==='enterprise'){
  const old=actions.querySelector('.ep-context-label'),select=old?.querySelector('#contextSwitch');
  if(old&&select){
   const details=doc.createElement('details');details.className='dp-compact-switch';
   const summary=doc.createElement('summary');summary.innerHTML=icon('grid');summary.setAttribute('aria-label','내 방 전환');summary.title='내 방 전환';
   const box=doc.createElement('div');box.className='dp-compact-popover';const label=doc.createElement('label');label.htmlFor='contextSwitch';label.textContent='내 방 전환';box.append(label,select);details.append(summary,box);old.replaceWith(details);
  }
 }
 for(const [control,kind,label] of [
  [actions.querySelector('a[href="/unified-1225/work-hub/?view=notifications"]'),'notifications','알림'],
  [actions.querySelector(':is(.workspace-switch,.dp-compact-switch)>summary'),'switch','내 방 전환'],
  [account?.querySelector(':scope > summary'),'profile','프로필'],
 ]){
  if(!control)continue;
  control.dataset.dpHeaderCard=kind;
  control.setAttribute('aria-label',label);
  const current=Array.from(control.children).find(node=>node.matches('span:not([role]):not([aria-live]):not([hidden]):not([aria-hidden="true"]):not([class]),span.workspace-action-label'));
  if(current){current.classList.add('dp-header-card-label');current.textContent=label;}
  else {const caption=doc.createElement('span');caption.className='dp-header-card-label';caption.textContent=label;control.append(caption);}
 }
 for(const control of actions.querySelectorAll(':scope > a,:scope > button,:scope > details > summary')){
  const label=control.getAttribute('aria-label')||control.textContent.trim()||'회원 메뉴';control.setAttribute('aria-label',label);control.title=label;
 }
 const original=doc.getElementById('member-referral-host'),section=original?.querySelector('section');
 if(panel&&section){section.classList.add('dp-compact-referral');panel.append(section);record.original=original;record.section=section;}
 if(panel&&doc.fullscreenEnabled&&typeof doc.documentElement.requestFullscreen==='function'&&typeof doc.exitFullscreen==='function'){
  const button=doc.createElement('button');button.type='button';button.className='dp-compact-fullscreen';button.textContent='전체 화면 전환';
  const status=doc.createElement('p');status.setAttribute('role','status');
  button.addEventListener('click',async()=>{if(!alive())return;try{if(doc.fullscreenElement)await doc.exitFullscreen();else await doc.documentElement.requestFullscreen();if(alive())status.textContent='';}catch{if(alive())status.textContent='이 브라우저에서는 전체 화면을 사용할 수 없습니다.';}});
  panel.append(button,status);
 }
 if(room.kind==='vet'||room.kind==='hospital'&&room.isOwner===true){
  const setUnread=placeClinicalRoomCard(host,header,actions,record,room.kind);
  if(setUnread&&typeof client.communityRequest==='function'){
   let pending=false;
   const refreshUnread=async()=>{if(!alive()||pending||doc.visibilityState==='hidden')return;pending=true;
    try{const value=await client.communityRequest('engagement',{section:'notifications'},{signal:record.controller.signal});
     if(alive()&&value?.personId===room.personId&&value.section==='notifications'&&Number.isSafeInteger(value.totalUnread)&&value.totalUnread>=0)setUnread(value.totalUnread);
    }catch{}finally{pending=false;}
   };
   void refreshUnread();doc.defaultView?.addEventListener('focus',refreshUnread);
   record.controller.signal.addEventListener('abort',()=>doc.defaultView?.removeEventListener('focus',refreshUnread),{once:true});
  }
 }
 if(room.kind==='enterprise'&&header.closest('.dr-enterprise-workspace')){
  const shell=header.closest('.dr-enterprise-workspace'),mobile=shell.querySelector('.dr-mobile-nav [data-dr-rooms]');
  const menu=doc.createElement('section');menu.className='dr-enterprise-account';menu.id='dr-enterprise-account';menu.hidden=true;menu.setAttribute('aria-label','내 방');
  menu.append(...actions.children);
  const enterpriseBell=menu.querySelector('a[data-dp-header-card="notifications"]');if(enterpriseBell)enterpriseBell.href=enterpriseInteriorHref(enterpriseBell.getAttribute('href'));
  const desktop=doc.createElement('button');desktop.type='button';desktop.className='dr-enterprise-account-trigger';desktop.setAttribute('aria-label','내 방');desktop.title='내 방';desktop.innerHTML=icon('grid');
  const desktopActions=doc.createElement('div');desktopActions.className='dr-enterprise-desktop-actions';
  if(enterpriseBell){
   const bell=doc.createElement('a');bell.href=enterpriseBell.getAttribute('href');bell.setAttribute('aria-label','알림');bell.title='알림';bell.innerHTML=icon('bell');
   desktopActions.append(bell);
  }
  desktopActions.append(desktop);header.append(desktopActions);
  const triggers=[desktop,mobile].filter(Boolean);let last=null;
  const toggle=open=>{menu.hidden=!open;for(const el of triggers)el.setAttribute('aria-expanded',String(open));};
  for(const el of triggers){el.setAttribute('aria-controls',menu.id);el.setAttribute('aria-expanded','false');el.onclick=()=>{last=el;if(el===desktop&&menu.hidden)menu.style.setProperty('--dr-room-menu-anchor',Math.ceil(desktop.getBoundingClientRect().bottom+8)+'px');toggle(menu.hidden);};}
  const closeOnOutside=event=>{if(!menu.hidden&&!menu.contains(event.target)&&!triggers.some(el=>el.contains(event.target)))toggle(false);};
  const closeOnKey=event=>{if(event.key==='Escape'&&!menu.hidden){toggle(false);last?.focus();}};
  doc.addEventListener('click',closeOnOutside);doc.addEventListener('keydown',closeOnKey);
  record.controller.signal.addEventListener('abort',()=>{doc.removeEventListener('click',closeOnOutside);doc.removeEventListener('keydown',closeOnKey);},{once:true});
  shell.append(menu);actions.hidden=true;
 }
 if(typeof client.communityMembership==='function'){
  Promise.resolve().then(()=>alive()?client.communityMembership('workspace_overview',{}, {signal:record.controller.signal}):null).then(value=>{
   if(!alive())return;
   const personal=verifiedMemberName(value,room.personId);if(!personal)return;
   if(room.kind==='vet'){name.textContent=personal+' 수의사님';name.title=name.textContent;if(room.kind==='hospital')formatEziDisplayName(name,name.textContent);}
   else caption.textContent=personal+' '+role;
   caption.title=caption.textContent;
  }).catch(()=>{});
 }
}

