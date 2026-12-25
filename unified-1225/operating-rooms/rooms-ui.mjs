import {mountSeminarCategory,SEMINAR_CATEGORY,canOpenSeminarCategory} from './seminar-category.mjs?v=20261225-rooms';
import {mountPetSearch} from '../industry032/native/search.mjs?v=20261215-kakao-address';
const PET_INDUSTRY_PAGE='publicIndustry';
const canReadPetDirectory=kind=>['hospital','vet','enterprise'].includes(kind);
import {renderHQ} from '../shared/hq-spotlight.mjs?v=1';
import {isRoomNewsLink} from './room-public-links.mjs';
import {homeCalendarHighlights,showHomeCalendar,showHomeEnterpriseEvents} from './home-calendar-card.mjs?v=13';
import {isEnterpriseUxPilot,setEnterpriseUxPilot} from '../shared/enterprise-pilot.mjs?v=20261202-ux-pilot';
import {enterpriseInteriorHref} from '../shared/enterprise-interior.mjs?v=20261202-enterprise-interiors';
import {createMemberFeatureAdapter} from './feature-adapter.mjs';
import {roomPublicSearch,publicSearchPage,clickPublicSearch,mountRoomPublicSearch} from './room-public-search.mjs?v=20261225-rooms';
import {roomStyleEnabled} from './room-style-mode.mjs';
import {careServiceRoute,mountPinnedCareService,pinnedCareClick} from './pinned-care-service.mjs?v=20261205-public-jobs-slim';
import {createOwnerPageSwitch} from './owner-page-switch.mjs?v=20261203-smooth';
import {createCareFloatingDock} from './direct-care-floating-dock.mjs';
import {mountGroupEntry,mountBenefitsEntry,mountEnterpriseCampaignEntry,mountOperatingCampaigns} from '../platform/room-entry.mjs?v=20261225-rooms';
import {mountOwnerCategorySource,mountOwnerHomepageInfo,syncRoomMenuCurrent} from './room-experience.mjs?v=20261225-rooms-r2';
import {mountCommunityEntrypoints,revealRoomCategory} from './community-entry.mjs?v=20261225-rooms-r2';
import {professionalDestination} from './professional-entry.mjs?v=20261218-owner-room';
import {PLATFORM_RUNTIME_ENABLED,readPlatformAvailability} from '../platform/release-policy.mjs?v=20261225-campaign';
import {mountEnterpriseAds,isAdPage} from './enterprise-ads.mjs';
import {mountEnterpriseInquiry} from './enterprise-inquiry.mjs?v=20261120-inquiry-scoped';
import {enterprisePublicPageEnabled,publicEnterpriseMenu,publicEnterpriseOverview} from './public-enterprise-overview.mjs?v=20261225-rooms';
import {renderEnterpriseShell} from './reused/enterprise-shell.mjs?v=enterprise-parity-r1'; import {resolvePublicEnterpriseDestination,enterpriseServicePageEnabled,resolveEnterpriseServiceDestination} from './public-enterprise-destination.mjs?v=20261202-enterprise-workspace';
import {mountGuardianService} from './guardian-services.mjs?v=20261218-owner-room';
import {polishRoomHeader} from './header-polish.mjs?v=20261128-owner-care-compact';
import {mountCompactHeader,restoreCompactHeader} from './compact-header.mjs?v=20261204-ezi-wrap';
import {applyVetR1} from './vet-r1/adapter.mjs?v=20261218-vet-qa';
import {mountOwnApplications} from './applications-view.mjs?v=20261218-owner-room';
import {mountAccountIdentity} from './account-identity.mjs';
import {hospitalZipShell} from './zip-ui/hospital-zip-shell.mjs?v=20261127-marketplace1';
import {hospitalZipHome} from './zip-ui/hospital-zip-home.mjs';
import {hospitalServices,hospitalServiceEntries,hospitalServiceByPage} from './hospital-menu-order.mjs?v=20261218-owner-room';
import {mountPersonalNotifications} from './notifications-view.mjs';
import {hospitalPageVisible,hospitalVisibleEntries,applyHospitalMenuVisibility} from './hospital-menu-visibility.mjs?v=20261124-expansion1';
import {createRoomHistory,isBackToLoginDocument,rememberRoom,roomReturnRoute,roomRouteTitle} from './room-history.mjs?v=20261225-rooms';
import {bindAssistantCreateEntries} from './assistant-entry.mjs';
import{mountMemberFeature}from'./feature-view.mjs?v=20261218-draft-preview';
import {mountOriginalPromotion} from '../promotion032/promotion-view.mjs?v=20261218-owner-room';
import {createOnboardingRoomBridge} from './onboarding-room-bridge.mjs?v=20261203-smooth';
import {workspaceShell} from './reused/product-presentation.mjs?v=20261124-expansion1';
import {hospitalDashboard} from './reused/hospital-ui.mjs?v=20261124-expansion1';
import {vetDashboard} from './reused/vet-ui.mjs?v=20261124-expansion1';
import {primaryNavigation,roleMenuEntries} from './reused/role-navigation.mjs?v=20261124-expansion1';
import {arrangeRoomHome} from './reused/launch-room-layout-1112.mjs';
import {hospitalShortcuts} from './reused/original-shortcuts.mjs';
import {composeFrameHome} from './reused/frame-home.mjs';
import {icon} from './reused/original-icons.mjs';
import {PUBLIC_HOME_PATH,isPublicHomeLink} from '../public-home-navigation.mjs?v=20261122-home-alignment';
import {roomSwitchOptions} from './reused/room-switch.mjs';
import {mountAdminRoomLink} from '../login/admin-room-access.mjs?v=20261120-enterprise-admin-referral';
const publicReads=new Set(['https://www.dailygaewon.com/news/articleView.html?idxno=18655','https://www.dailygaewon.com/news/articleView.html?idxno=18654','https://www.dailygaewon.com/news/articleView.html?idxno=18653','/unified-1225/hospitals-public/','/unified-1225/vet-information/search/','/unified-1225/vet-information/media/','/unified-1225/benefits/','/unified-1225/vet-information/search/']);
// Only these four public directories navigate in the current tab. Keep referrer suppression.
const sameTabPublic=new Set(['/unified-1225/hospitals-public/','/unified-1225/vet-information/search/','/unified-1225/vet-information/media/','/unified-1225/benefits/']);
function focusRoomStart(host){const main=host.querySelector('.dp-main');if(!main)return;const heading=main.querySelector('h1,h2')||main;heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true});window.scrollTo({top:0,left:0,behavior:'instant'});}
function openPublicHere(url){if(!sameTabPublic.has(url)&&!isRoomNewsLink(url,location.origin))return;const a=document.createElement('a');a.href=url;a.rel='noreferrer';a.referrerPolicy='no-referrer';document.body.append(a);a.click();a.remove();}
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
import {addMyClinicButton} from '../clinic-share/clinic-link.mjs?v=20261202-clinic-aliases';
import {usesSharedHomepageFront,mountPilotHomepageFront,RETURN_TO_PILOT_HOME,RESTORE_PILOT_VIEW} from './owner-homepage-front.mjs?v=20261218-draft-preview';
import {isPilotEditorState} from './pilot-homepage-history.mjs?v=20261202-clinic-aliases';
const vetOwnerServiceNumbers=Object.freeze({'hospital-1':1,'hospital-3':3,'hospital-6':6,'hospital-14':14,'hospital-2':2});
export function vetOwnerServiceRoute(room,itemId){
 if(room?.kind!=='hospital'||room.isOwner!==true||!Object.hasOwn(vetOwnerServiceNumbers,itemId))return null;
 const service=hospitalServices(room).find(row=>row.number===vetOwnerServiceNumbers[itemId]&&row.enabled);
 return service?.href?{page:'pinnedService',path:service.href}:service?.feature?{page:service.feature}:null;
}
export function createRoomUi({client,host,onClose,onLogout}){
 const bridge=createOnboardingRoomBridge(client);let generation=0,featureDispose=null,currentRoom=null,adminMenu=null;let ownerPages=null,ownerAccount=null;let tabStorage;try{tabStorage=sessionStorage;}catch{}
 const careDock=createCareFloatingDock({doc:host.ownerDocument,contextCurrent:({account,room},expectedRoom)=>client.signedIn&&client.accountId===account&&currentRoom?.kind==='hospital'&&currentRoom.isOwner===true&&currentRoom.roomId===room&&(!expectedRoom||expectedRoom===room)});
 window.addEventListener('pagehide',event=>{if(!event.persisted)careDock.clear();});
 const isOwnerRoom=room=>Boolean(room?.kind==='hospital'&&room.isOwner&&client.signedIn&&currentRoom?.roomId===room.roomId&&client.accountId===ownerAccount);
 const navigation=createRoomHistory({
  history:window.history,entryUrl:location.pathname+location.search,
  canKeepBoundary:route=>client.signedIn&&currentRoom?.roomId===route.roomId&&!host.hidden,
  keepOwnerHome:route=>isOwnerRoom(currentRoom)&&currentRoom.roomId===route.roomId&&!host.hidden,
  onNavigate:async(route,state)=>{
   if(state?.doctorpetPublicHome===true){clear();location.replace('/unified-1225/home/');return;}
   if(!client.signedIn){clear();return;}
   const destination=route||roomReturnRoute(state,currentRoom);
   if(!destination){clear();onClose('');return;}
   if(destination.page==='homepage'&&usesSharedHomepageFront(currentRoom)&&destination.roomId===currentRoom.roomId&&ownerPages?.visible()?.page==='homepage'){
    const pilot=host.querySelector('[data-owner-view]:not([hidden]) [data-pilot-homepage-front]');
    if(pilot){pilot.dispatchEvent(new CustomEvent(RESTORE_PILOT_VIEW,{detail:{editing:isPilotEditorState(state,currentRoom.roomId)}}));return;}
   }
   if(!host.hidden&&destination.roomId===currentRoom?.roomId&&(currentRoom.kind!=='enterprise'||(Object.hasOwn(roomPublicSearch,destination.page)||destination.page===PET_INDUSTRY_PAGE||destination.page===SEMINAR_CATEGORY))&&!['home','pinnedService','category'].includes(destination.page)){
    await showFeature(currentRoom,destination.page,false);return;
   }
   await open(destination.roomId,{...destination,record:false});
  }
 });
 window.addEventListener('popstate',event=>navigation.restore(event.state));
 const browserNav=window.navigation;
 browserNav?.addEventListener('navigate',event=>{
  if(client.signedIn&&currentRoom&&!host.hidden&&isBackToLoginDocument(event,browserNav.currentEntry?.index,location.href))event.preventDefault();
 });const loginStyles=[...document.querySelectorAll('link[rel=stylesheet]:not([data-room-shell-style])')].map(link=>({link,disabled:link.disabled}));
 const styleNames=['product-base','product-ui','frame-home','vet-home-dashboard','workspace-member-header','indigo-foundation','indigo-02','launch-room-layout-1112','hospital-color-verified-1112','indigo-light-review','room-entry','hospital-zip-shell','account-identity','vet-r1','enterprise-room'];const styles=styleNames.map(name=>{const installed=document.querySelector('link[data-room-shell-style="'+name+'"]');if(installed)return installed;const link=document.createElement('link');link.rel='stylesheet';const url=new URL('./styles/'+name+'.css',import.meta.url);if(name==='enterprise-room')url.searchParams.set('v','enterprise-parity-r1');else if(name==='vet-r1')url.searchParams.set('v','20261218-vet-qa');else if(name==='account-identity')url.searchParams.set('v','20261122-home-alignment');link.href=url.href;link.disabled=true;document.head.insertBefore(link,document.querySelector('link[data-room-shell-style]'));return link;});
 let homeCalendarRead=null,homeCalendarTimer=null;
 let calendarNotice;
 try{calendarNotice=new BroadcastChannel('doctorpet-shared-calendar');calendarNotice.onmessage=({data})=>{if(data==='published'&&['hospital','vet'].includes(currentRoom?.kind))refreshHomeCalendar(currentRoom);};}catch{}
 async function refreshMyAcademic(card,signal){
  const req=client.communityMembership?.bind(client);
  if(!req)return;
  const opts={signal};
  try{
   const [profile,list]=await Promise.all([req('board_context',{},opts),req('board_list',{kind:'EVENT',view:'MINE'},opts)]);
   if(signal.aborted||!card.isConnected)return;
   const rows=(list?.posts??[]).filter(p=>p.authorPersonId===profile?.personId&&p.kind==='EVENT'&&p.roomId===null&&p.status==='PUBLISHED'&&['HOSPITAL','VET','ENTERPRISE','STAFF'].every(kind=>p.audience?.includes(kind))&&!p.audience.includes('GUARDIAN')&&/^[0-9a-f-]{36}$/i.test(p.id??'')&&typeof p.body?.title==='string').sort((a,b)=>String(b.publishedAt).localeCompare(String(a.publishedAt))).slice(0,5);
   const panel=card.querySelector('[data-my-academic]')??card.ownerDocument.createElement('section');
   panel.dataset.myAcademic='';panel.replaceChildren();
   if(!rows.length){panel.remove();return;}
   const heading=card.ownerDocument.createElement('h3');heading.textContent='내가 올린 공동행사';panel.append(heading);
   for(const p of rows){const a=card.ownerDocument.createElement('a');a.className='dr-home-calendar-event';a.href='/unified-1225/events/?postId='+encodeURIComponent(p.id);a.textContent=p.body.title;panel.append(a);}
   if(!panel.isConnected)card.append(panel);
  }catch{/* The existing calendar remains available. */}
 }

 function stopHomeCalendar(){homeCalendarRead?.abort();homeCalendarRead=null;clearTimeout(homeCalendarTimer);homeCalendarTimer=null;}
 function refreshHomeCalendar(room,readMine=true){
  stopHomeCalendar();
  const card=host.querySelector('[data-dr-home-calendar]');
  if(!card||!client.signedIn||currentRoom?.roomId!==room.roomId)return;
  const control=new AbortController();homeCalendarRead=control;
  const account=client.accountId;
  if(readMine&&['hospital','vet'].includes(room.kind))void refreshMyAcademic(card,control.signal);
  if(['hospital','vet','enterprise'].includes(room.kind))void client.hqSpotlight('list').then(items=>{if(!control.signal.aborted&&client.signedIn&&client.accountId===account&&currentRoom?.roomId===room.roomId&&card.isConnected)renderHQ({host:card,items,zone:'home'});}).catch(()=>{});
  void homeCalendarHighlights(client.communityMembership?.bind(client),{signal:control.signal}).then(({event,enterprise})=>{
   if(!control.signal.aborted&&client.signedIn&&client.accountId===account&&currentRoom?.roomId===room.roomId&&card.isConnected){
    const soonest=Math.min(event?.start??Infinity,enterprise[0]?.start??Infinity);
    const delay=Math.max(1000,Math.min(300000,soonest-Date.now()+1));
    showHomeCalendar(card,event?.start>=Date.now()?event:null);
    showHomeEnterpriseEvents(card,enterprise.filter(item=>item.start>=Date.now()));
    homeCalendarTimer=setTimeout(()=>refreshHomeCalendar(room,false),delay);
   }
  }).catch(()=>{if(!control.signal.aborted&&card.isConnected){showHomeCalendar(card,null);showHomeEnterpriseEvents(card,[]);homeCalendarTimer=setTimeout(()=>refreshHomeCalendar(room,false),300000);}});
 }
 const initialRoomTitle=document.title;
 function setRoomTitle(route){document.title=roomRouteTitle(route)+' | 닥터펫';}
 function clear(){document.title=initialRoomTitle;stopHomeCalendar();setEnterpriseUxPilot(tabStorage,false);ownerPages?.dispose();ownerPages=null;ownerAccount=null;careDock.clear();restoreCompactHeader(host);adminMenu?.dispose();adminMenu=null;currentRoom=null;host.inert=false;host.removeAttribute('aria-busy');featureDispose?.();featureDispose=null;loginStyles.forEach(({link,disabled})=>link.disabled=disabled);styles.forEach(s=>{if(!s.hasAttribute('data-room-shell-style'))s.disabled=true;});document.body.classList.add('dp-entry');document.body.classList.remove('dp-product');generation++;bridge.clear();host.replaceChildren();host.hidden=true;document.body.classList.remove('operating-room-open');}
 async function open(roomId,{record=true,page='home',path,category}={}){
  if(isOwnerRoom(currentRoom)&&currentRoom.roomId===roomId&&ownerPages&&!host.hidden){
   if(isAdPage(page)||['business:CAMPAIGN','business:APPLICATION'].includes(page))page='home';
   if(page==='pinnedService'&&showPinnedService(path,currentRoom,record))return;
   if(page!=='home'&&page!=='category'&&page!=='pinnedService'){await showFeature(currentRoom,page,record);return;}
   await showOwnerHome(currentRoom,record,page==='category'?category:null);return;
  }
  stopHomeCalendar();careDock.keep(roomId);ownerPages?.dispose();ownerPages=null;ownerAccount=null;
  restoreCompactHeader(host);adminMenu?.dispose();adminMenu=null;const run=++generation;host.inert=true;host.setAttribute('aria-busy','true');
  try{
   const {rooms,status}=await bridge.loadSnapshot(),room=rooms.find(candidate=>candidate.roomId===roomId);
   if(!room)throw Error('OPERATING_ROOM_ACCESS_DENIED');
   if(room.kind!=='enterprise'&&(isAdPage(page)||['business:CAMPAIGN','business:APPLICATION'].includes(page)))page='home';
   let enterpriseOverview=null;if(room.kind==='enterprise'){const [destination,inquiry]=await Promise.all([resolvePublicEnterpriseDestination({status,requestedRoomId:roomId,client,isCurrent:()=>run===generation}),status.emailVerified===true?client.enterpriseInquiryList(roomId).catch(()=>null):Promise.resolve(null)]);if(destination.state!=='READY'||destination.roomId!==roomId)throw Error('OPERATING_ROOM_ACCESS_DENIED');enterpriseOverview={...destination.overview,uxPilot:await isEnterpriseUxPilot(room,destination.overview.name,rooms,client.accountEmail),inquiryVisible:inquiry?.status==='READY'&&(inquiry.canSubmit===true||(Array.isArray(inquiry.rows)&&inquiry.rows.length>0))};}if(run!==generation||!client.signedIn)return;const selected=room;setEnterpriseUxPilot(tabStorage,enterpriseOverview?.uxPilot===true);const roomPage=selected.kind==='enterprise'&&enterprisePublicPageEnabled(page)&&(page!=='enterpriseInquiry'||enterpriseOverview?.inquiryVisible===true)?page:'home';render(selected,rooms,{enterpriseOverview,roomPage});currentRoom=selected;ownerAccount=client.accountId;host.hidden=false;if(page==='home')refreshHomeCalendar(selected);host.inert=false;host.removeAttribute('aria-busy');careDock.keep(selected.roomId);rememberRoom(tabStorage,client.accountId,{roomId:selected.roomId,page:'home'});if(selected.kind==='enterprise'&&roomPage==='enterpriseInquiry'){const target=host.querySelector('[data-enterprise-inquiry-host]');if(target)featureDispose=mountEnterpriseInquiry(target,client,selected.roomId);}if(selected.kind==='enterprise'&&['business:CAMPAIGN','business:APPLICATION','campaign'].includes(roomPage)){const target=host.querySelector('[data-enterprise-campaign-draft-host]');if(target){const view=await mountEnterpriseCampaignEntry({host:target,client,room:selected,page:roomPage,isCurrent:()=>run===generation});if(run!==generation||!client.signedIn)view.dispose();else featureDispose=view.dispose;}}if(run!==generation||!client.signedIn)return;if(isOwnerRoom(selected)){
   const main=host.querySelector('.dp-main'),account=client.accountId;
   ownerPages=createOwnerPageSwitch({main,roomId:selected.roomId,isAuthorized:()=>isOwnerRoom(selected)&&client.accountId===account,
    onVisible:route=>{
     styles.forEach((style,i)=>style.disabled=!roomStyleEnabled(styleNames[i],selected.kind,['pinnedService','category'].includes(route.page)?'home':route.page));
     syncRoomMenuCurrent(host,route);
     const alerts=route.page==='pinnedService'&&route.path==='/unified-1225/work-hub/?view=notifications';
     host.querySelectorAll('.dr-room-notification-link,[data-dp-header-card=notifications]').forEach(el=>alerts?el.setAttribute('aria-current','page'):el.removeAttribute('aria-current'));
     if(alerts){main.scrollTop=0;window.scrollTo({top:0,behavior:'instant'});}
     const overlay=host.querySelector('.operating-room-overlay');if(overlay&&!overlay.hidden)overlay.click();
     if(route.page==='category'){revealRoomCategory(host,route.category);return;}
     const heading=main.querySelector('[data-owner-view]:not([hidden]) h1,[data-owner-view]:not([hidden]) h2')||main;
     heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});
    }});
   if(page==='pinnedService'&&path&&showPinnedService(path,selected,record))return;
   if(page==='category'){await showOwnerHome(selected,record,category);return;}
   if(page!=='home'&&page!=='pinnedService'){await showFeature(selected,page,record);return;}
  }
  if(selected.kind==='enterprise'&&isAdPage(roomPage)){
   const target=host.querySelector('[data-enterprise-ads-host]');
   if(target)featureDispose=mountEnterpriseAds({host:target,room:selected,client,page:roomPage,isCurrent:()=>run===generation});
  }
  navigation.visit({roomId:selected.roomId,page:roomPage},record);setRoomTitle({page:roomPage});
  if(page!=='home'&&(selected.kind!=='enterprise'||(Object.hasOwn(roomPublicSearch,page)||page===PET_INDUSTRY_PAGE||page===SEMINAR_CATEGORY)))await showFeature(selected,page,false);
  if(record&&run===generation)focusRoomStart(host);}catch{if(run===generation){clear();onClose('이 공간의 이용 권한을 확인하지 못했습니다. 다시 상태를 확인해 주세요.');}}}
 async function showOwnerHome(room,record,category){
  const route=category?{roomId:room.roomId,page:'category',category}:{roomId:room.roomId,page:'home'};
  navigation.visit(route,record);setRoomTitle(route);
  const wasHere=ownerPages.visible();
  await ownerPages.show(route);
  if(!category)refreshHomeCalendar(room);
  if(wasHere.page===route.page&&wasHere.category===category&&category)revealRoomCategory(host,category);
  if(!category&&wasHere.page==='home')focusRoomStart(host);
 }
 function showPinnedService(href,room=currentRoom,record=true){
  if(!isOwnerRoom(room)||!ownerPages)return false;
  let path=careServiceRoute(href,location.origin,room.roomId);
  if(path&&room.kind==='hospital'&&room.isOwner===true){
   const u=new URL(path,location.origin);
   const target=professionalDestination('support',room.kind,room.roomId,room.hospitalId);
   if(u.pathname==='/unified-1225/support-center/'&&u.searchParams.get('view')==='create'&&!u.searchParams.has('hospitalId')&&target){
    const id=new URL(target,location.origin).searchParams.get('hospitalId');if(id){u.searchParams.set('hospitalId',id);path=u.pathname+u.search;}
   }
  }
  if(!path)return false;
  careDock.keep(room.roomId);
  const route={roomId:room.roomId,page:'pinnedService',path};
  const url=new URL(path,location.origin);
  const search=url.pathname==='/unified-1225/work-hub/'&&url.searchParams.get('view')==='search';
  navigation.visit(route,record);setRoomTitle(route);
  void ownerPages.show(route,async(pane,isCurrent,signal)=>{
   const view=mountPinnedCareService({host:pane,path,roomId:room.roomId,accountId:client.accountId,signal,
    onHome:()=>{if(isCurrent())void open(room.roomId);},
    onCloseSearch:()=>{if(!isCurrent())return;if(navigation.current()?.path===path){window.history.back();}else void showOwnerHome(room,false);},
    onApplications:()=>{if(isCurrent()&&client.signedIn&&currentRoom?.roomId===room.roomId&&isOwnerRoom(currentRoom))void showFeature(room,'applications');},
    onNavigate:next=>{if(isCurrent())showPinnedService(next,room);}
   });
   if(!await view.ready&&isCurrent()){view.dispose();throw Error('SERVICE_UNAVAILABLE');}
   return view;
  },{search});
  return true;
 }
 host.addEventListener('click',event=>{
  const publicPage=clickPublicSearch(event,location.origin);
  if(publicPage&&client.signedIn&&currentRoom){event.preventDefault();event.stopImmediatePropagation();void showFeature(currentRoom,publicPage);return;}
  const path=pinnedCareClick(event,{origin:location.origin,roomId:currentRoom?.roomId});
  if(path&&showPinnedService(path)){event.preventDefault();event.stopImmediatePropagation();}
 },true);
 async function showFeature(room,feature,record=true,focusApplicationId){
  const destination=professionalDestination(feature,room.kind,room.roomId,room.hospitalId);if(destination){if(!showPinnedService(destination,room,record))location.assign(destination);return;}
  if(!(feature===SEMINAR_CATEGORY&&canOpenSeminarCategory(room.kind))&&!(feature===PET_INDUSTRY_PAGE&&canReadPetDirectory(room.kind))&&!Object.hasOwn(roomPublicSearch,feature)&&(room.kind==='enterprise'||!hospitalPageVisible(room.kind,feature)||!['homepage','health','assistant','promotion','publicIndustry','notifications','applications','productRequest','guardianIntro','guardianInbox','groupLocal','campaign'].includes(feature)||(feature==='homepage'&&!room.isOwner)||(feature==='campaign'&&!PLATFORM_RUNTIME_ENABLED)))return;
  const owner=isOwnerRoom(room)&&ownerPages;
  if(owner&&feature==='assistant'){showPinnedService('/unified-1225/work-hub/?view=assistant',room,record);return;}
  if(owner&&feature==='groupLocal'&&new URLSearchParams(location.search).get('localGroups')!=='1'){
   showPinnedService('/unified-1225/community/?view=groups&fromRoomId='+encodeURIComponent(room.roomId),room,record);return;
  }
  const route={roomId:room.roomId,page:feature};
  if(owner){
   if(record&&feature==='homepage'&&usesSharedHomepageFront(room)&&ownerPages.visible()?.page==='homepage'){
    const pilot=host.querySelector('[data-owner-view]:not([hidden]) [data-pilot-homepage-front]');
    if(pilot){pilot.dispatchEvent(new Event(RETURN_TO_PILOT_HOME));return;}
   }
   navigation.visit(route,record);setRoomTitle(route);
   await ownerPages.show(route,(pane,isCurrent,signal,onLayoutReady)=>mountFeatureContent(pane,room,feature,record,isCurrent,focusApplicationId,onLayoutReady));return;
  }
  const main=host.querySelector('.dp-main');if(!main)return;
  const run=++generation,stage=main.ownerDocument.createElement('div');
  main.querySelector(':scope > [data-room-pending-view]')?.remove();
  stage.dataset.roomPendingView='';stage.hidden=true;stage.inert=true;main.append(stage);main.dataset.roomNavigating='';
  navigation.visit(route,record);setRoomTitle(route);
  const current=()=>run===generation&&client.signedIn&&currentRoom?.roomId===room.roomId;
  let shown=false;
  function present(){
   if(shown||!current())return;
   shown=true;featureDispose?.();featureDispose=null;
   styles.forEach((style,i)=>style.disabled=!roomStyleEnabled(styleNames[i],room.kind,feature));main.dataset.currentPage=feature;syncRoomMenuCurrent(host,route);
   for(const node of [...main.childNodes])if(node!==stage)node.remove();
   stage.hidden=false;stage.inert=false;delete stage.dataset.roomPendingView;delete main.dataset.roomNavigating;
   if(record)focusRoomStart(host);
  }
  try{
   const view=await mountFeatureContent(stage,room,feature,record,current,focusApplicationId,present);
   if(!current()){view?.dispose?.();stage.remove();}else{present();featureDispose=view?.dispose??null;}
  }catch{
   if(!current()){stage.remove();return;}
   const note=main.ownerDocument.createElement('p'),retry=main.ownerDocument.createElement('button');
   note.setAttribute('role','alert');note.textContent='이 메뉴를 열지 못했습니다. 다시 시도해 주세요.';
   retry.type='button';retry.textContent='다시 열기';retry.onclick=()=>{if(current())void showFeature(room,feature,false,focusApplicationId);};
   stage.replaceChildren(note,retry);present();
  }
 }
 async function mountFeatureContent(main,room,feature,record,isCurrent,focusApplicationId,onLayoutReady){
  if(feature===SEMINAR_CATEGORY)return mountSeminarCategory({host:main,client,roomBridge:bridge,roomId:room.roomId,isCurrent,onHome:()=>open(room.roomId)});
  if(Object.hasOwn(roomPublicSearch,feature))return mountRoomPublicSearch(main,feature,{onLayoutReady});
  if(feature==='promotion'&&room.kind==='vet'){
   const d=main.ownerDocument,section=d.createElement('section'),heading=d.createElement('h1'),copy=d.createElement('p'),go=d.createElement('button'),status=d.createElement('p');
   section.className='panel section dp-vet-promotion-guide';heading.textContent='우리 동물병원 무료 홍보';
   copy.textContent='병원 명의 신청은 원장방에서만 할 수 있습니다.';
   go.type='button';go.className='primary';go.textContent='원장방으로 이동해 신청하기';status.setAttribute('role','status');
   go.onclick=async()=>{if(!isCurrent()||!client.signedIn||go.disabled)return;go.disabled=true;
    try{const rooms=await bridge.load();if(isCurrent()&&client.signedIn)openVetOwnerService(go,rooms,'hospital-1');}
    catch{if(isCurrent())status.textContent='원장방을 확인하지 못했어요. 잠시 후 다시 눌러 주세요.';}
    finally{if(isCurrent())go.disabled=false;}
   };
   section.append(heading,copy,go,status);main.replaceChildren(section);onLayoutReady?.();return{dispose(){section.remove();}};
  }
  const args={host:main,client,bridge,roomBridge:bridge,roomId:room.roomId,feature,isCurrent,onLayoutReady};
  if(feature==='homepage'&&usesSharedHomepageFront(room))return mountPilotHomepageFront({host:main,room,isCurrent,onLayoutReady,mountOverviewInfo:mountOwnerHomepageInfo,readPublication:()=>createMemberFeatureAdapter({client,bridge,roomId:room.roomId,feature:'homepage',isCurrent}).request('/functions/v1/clinic-owner-site/site?publication=1'),readOwnerProfile:typeof client.communityMembership==='function'?()=>client.communityMembership('workspace_overview',{}):undefined,mountEditor:(target,current)=>mountMemberFeature({...args,host:target,isCurrent:current,onLayoutReady:undefined,editOnly:true})});
  const view=feature==='groupLocal'?await mountGroupEntry({...args,navigate:href=>{if(!showPinnedService(href,room,record))location.assign(href);},onHome:()=>open(room.roomId)}):feature==='campaign'?await mountOperatingCampaigns({...args,room,onBack:()=>open(room.roomId)}):feature==='productRequest'?await mountBenefitsEntry({...args,onBack:async()=>{await open(room.roomId);host.querySelector('#hzip-benefits')?.scrollIntoView({block:'start'});},request:(path,options)=>client.productRequest(path,options)}):['guardianIntro','guardianInbox'].includes(feature)?await mountGuardianService({...args,careDock,displayRoomName:room.name,hideRoomHome:room.isOwner===true,onHomepage:async()=>{try{await showFeature(room,'homepage');}catch{if(client.signedIn&&currentRoom?.roomId===room.roomId){const target=host.querySelector('.dp-main');if(target){target.replaceChildren();const note=host.ownerDocument.createElement('p');note.setAttribute('role','alert');note.textContent='현재 병원의 홈페이지 관리 화면을 열지 못했습니다. 로그인·원장 권한 또는 서버 연결을 확인해 주세요. 기존 저장 내용은 변경하지 않았습니다.';target.append(note);}}}},onHome:()=>open(room.roomId)}):feature==='applications'?await mountOwnApplications({...args,focusApplicationId}):feature==='notifications'?await mountPersonalNotifications(args):feature==='publicIndustry'?await mountPetSearch({...args,onHome:()=>open(room.roomId)}):feature==='promotion'?await mountOriginalPromotion({...args,onOpenApplications:id=>{
   if(isCurrent())void showFeature(room,'applications',true,id);
  }}):await mountMemberFeature(args);
  return view;
 }
 function openVetOwnerService(trigger,rooms,itemId){
  if(!client.signedIn||currentRoom?.kind!=='vet'||!trigger.isConnected)return;
  if(!Object.hasOwn(vetOwnerServiceNumbers,itemId))return;
  const candidates=rooms.filter(room=>room.kind==='hospital'&&room.isOwner===true);
  const go=async room=>{
   const route=vetOwnerServiceRoute(room,itemId);
   if(route)await open(room.roomId,route);
  };
  if(candidates.length===1){void go(candidates[0]);return;}
  const d=host.ownerDocument,picker=d.createElement('dialog');
  picker.className='dr-vet-owner-picker';picker.setAttribute('aria-label','원장방 선택');
  const heading=d.createElement('h2');heading.textContent='원장방 선택';picker.append(heading);
  const note=d.createElement('p');note.textContent=candidates.length?'이 서비스를 이용할 병원을 선택해 주세요.':'현재 계정에서 이용할 수 있는 원장방이 없어요.';picker.append(note);
  for(const room of candidates){
   const option=d.createElement('button');option.type='button';option.textContent=room.name;
   option.onclick=()=>{picker.close();void go(room);};picker.append(option);
  }
  const close=d.createElement('button');close.type='button';close.textContent='닫기';close.onclick=()=>picker.close();picker.append(close);
  picker.onclose=()=>{picker.remove();if(trigger.isConnected)trigger.focus();};
  (trigger.closest('.dr-vet-room')||trigger.closest('#dp-vet-room')||host).append(picker);picker.showModal();
 }
 function render(room,rooms,{enterpriseOverview,roomPage='home'}={}){adminMenu?.dispose();adminMenu=null;featureDispose?.();featureDispose=null;const contexts=rooms.map(r=>({key:r.roomId,kind:r.kind,name:r.name,room:{id:r.roomId}}));const kind=room.kind,title=kind==='enterprise'?'기업방':kind==='hospital'?'동물병원방':'수의사방';const menu=kind==='enterprise'?publicEnterpriseMenu(enterpriseOverview):kind==='hospital'?hospitalServiceEntries(room):hospitalVisibleEntries(kind,primaryNavigation(kind));const allMenu=kind==='enterprise'?menu:kind==='hospital'?[...menu,['account','계정 전환','user'],['business:notifications','개인 일정 알림','bell']]:hospitalVisibleEntries(kind,roleMenuEntries(kind,room.isOwner?[['homepage','병원 홈페이지','business'],['health','건강수첩','grid']]:[['health','건강수첩','grid']]));
 const originalContent=(kind==='hospital'?hospitalDashboard({name:room.name,overview:undefined},icon):vetDashboard({},icon));const services=`<section class="panel section" aria-label="운영 회원 서비스" data-operating-member-services><div class="section-head"><h2>운영 회원 서비스</h2><span>닥터펫 운영 계정으로 이용하세요.</span></div><div class="dp-form-actions">${(room.isOwner?[["homepage","병원 홈페이지 관리"],["health","개인 건강수첩 · 내 반려동물"],["assistant","내 개인비서"],["promotion","홍보체험단 신청"]]:[["health","개인 건강수첩 · 내 반려동물"],["assistant","내 개인비서"]]).map(([page,label])=>`<button class="secondary" data-page="${page}">${label} →</button>`).join('')}</div></section>`;const content=kind==='enterprise'?publicEnterpriseOverview(enterpriseOverview,roomPage):kind==='hospital'?hospitalZipHome(room,hospitalServices(room)):services+originalContent;
 host.innerHTML='<div id="app">'+(kind==='enterprise'?renderEnterpriseShell({context:room.roomId,contexts,profile:{display_name:client.accountEmail},page:roomPage,content,menu},icon):(kind==='hospital'?hospitalZipShell:workspaceShell)({kind,title,currentName:room.name,profileName:'',menu,allMenu,mobile:menu.slice(0,4),page:'home',content,switchOptions:roomSwitchOptions(contexts,room.roomId),icon}))+'</div>';if(kind!=='hospital')composeFrameHome(host);const dashboard=host.querySelector('.hp-dashboard,.vp-dashboard');const activity=dashboard?.querySelector('.hp-activity,.vp-activity');const servicesGrid=dashboard?.querySelector('.product-home-grid,.product-section');if(activity&&servicesGrid)servicesGrid.before(activity);if(kind!=='hospital')arrangeRoomHome(host);
 if(kind==='hospital')host.querySelector('.hospital-shell')?.classList.add('zip-hospital-shell');
 if(kind==='hospital'&&room.isOwner){const roomGeneration=generation;addMyClinicButton(host,{room,active:()=>client.signedIn&&generation===roomGeneration,onOpen:()=>showFeature(room,'homepage')});}
 mountAccountIdentity(host,{room,rooms,email:client.accountEmail});
 if(kind==='vet'){applyVetR1(host,{room});host.querySelectorAll('[data-page="business:publicIndustry"]').forEach(n=>n.remove());}
 polishRoomHeader(host,room);
 if(kind==='vet')host.querySelectorAll('a[href^="#vr-"]:not([data-page])').forEach(a=>a.addEventListener('click',async event=>{event.preventDefault();const id=a.getAttribute('href').slice(1);if(host.querySelector('.dp-main')?.dataset.currentPage!=='home')await open(room.roomId);if(!client.signedIn)return;host.querySelector('#'+id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}));
 if(kind==='hospital')host.querySelectorAll('a[href^="#hzip-"]').forEach(a=>a.addEventListener('click',async event=>{event.preventDefault();const id=a.getAttribute('href').slice(1);if(host.querySelector('.dp-main')?.dataset.currentPage!=='home')await open(room.roomId);if(!client.signedIn)return;host.querySelector('#'+id)?.scrollIntoView({behavior:'smooth',block:'start'});}));
 applyHospitalMenuVisibility(host,kind);
 const ownNav=host.querySelector(kind==='hospital'?'.hzip-sidebar':'.dp-sidebar .dp-nav');
 const ownStyle=document.createElement('style');ownStyle.textContent='.hzip-surface button.hzip-side-item{width:100%;border:0;background:transparent;text-align:left;cursor:pointer}.hzip-surface button.hzip-side-item:hover{background:#f1f6ff;color:var(--indigo)}.hzip-own-mobile{display:none}.hzip-bottom-nav .dp-pet-industry-mobile{flex:1;align-self:stretch;background:none;border:0;font:inherit;font-size:10px;font-weight:850;color:#2563eb;cursor:pointer}@media(max-width:850px){.hzip-own-mobile{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0}.hzip-own-mobile button{flex:1;min-width:120px;padding:13px;border:1px solid #d6e4ff;border-radius:13px;background:#fff;color:#2563eb;font-weight:750;cursor:pointer}}';host.append(ownStyle);
 for(const [page,label,symbol]of (kind==='enterprise'?[]:[['applications','내 신청·업무','briefcase'],['assistant','개인비서','calendar']])){
  const button=document.createElement('button');button.type='button';button.dataset.page=page;
  if(kind==='hospital'){button.className='hzip-side-item';button.innerHTML='<svg class="hzip-icon" aria-hidden="true"><use href="#hzip-i-'+symbol+'"/></svg><span>'+label+'</span>';const note=ownNav?.querySelector('.hzip-sidebar-note');if(note)note.before(button);else ownNav?.append(button);}
  else {button.innerHTML=icon(symbol==='briefcase'?'grid':symbol)+'<span>'+label+'</span>';ownNav?.append(button);}
 }
 if(kind==='hospital'){const mobile=document.createElement('nav');mobile.className='hzip-own-mobile';mobile.setAttribute('aria-label','내 신청과 개인비서');for(const [page,label]of [['applications','내 신청·업무'],['assistant','개인비서']]){const button=document.createElement('button');button.type='button';button.dataset.page=page;button.textContent=label;mobile.append(button);}host.querySelector('#hzip-work')?.append(mobile);}
 applyHospitalMenuVisibility(host,kind);
 if(kind!=='enterprise')bindAssistantCreateEntries(host,()=>showFeature(room,'assistant'));
 // Expose only verified operating entry points. No legacy DEV command handler is installed.
 host.querySelectorAll('[data-page]').forEach(button=>{const key=button.dataset.page;
 if(Object.hasOwn(roomPublicSearch,key)){button.addEventListener('click',()=>showFeature(room,key));return;}
 const destination=professionalDestination(key,kind,room.roomId,room.hospitalId);if(destination){button.disabled=false;button.hidden=false;button.removeAttribute('aria-disabled');button.removeAttribute('aria-hidden');button.style.removeProperty('display');button.title='';button.addEventListener('click',event=>{event.preventDefault();if(!showPinnedService(destination,room))location.assign(kind==='enterprise'?enterpriseInteriorHref(destination):destination);});return;}
 if(kind==='enterprise'&&enterpriseServicePageEnabled(key)){
  button.disabled=false;button.removeAttribute('aria-disabled');button.title='현재 기업의 편집 권한을 확인합니다.';
  button.addEventListener('click',async event=>{
   event.preventDefault();if(button.disabled)return;const run=generation;button.disabled=true;
   const active=()=>run===generation&&client.signedIn&&button.isConnected;
   const result=await resolveEnterpriseServiceDestination({page:key,room,client,isCurrent:active});
   if(!active())return;
   if(result.state==='READY'){location.assign(enterpriseInteriorHref(result.href));return;}
   button.disabled=false;const main=host.querySelector('.dp-main');if(main){let note=main.querySelector('[data-enterprise-service-status]');if(!note){note=document.createElement('p');note.dataset.enterpriseServiceStatus='';note.setAttribute('role','alert');main.prepend(note);}note.textContent='현재 기업의 편집 권한을 확인하지 못했습니다. 소속·권한을 확인한 뒤 다시 열어 주세요.';}
  });return;
 }
 if(kind==='enterprise'&&key==='space'){
  button.disabled=false;button.removeAttribute('aria-disabled');
  button.addEventListener('click',()=>{
   const picker=host.querySelector('#contextSwitch');if(!picker||picker.disabled)return;
   picker.scrollIntoView({block:'nearest',inline:'nearest'});picker.focus({preventScroll:true});
   if(typeof picker.showPicker==='function'){try{picker.showPicker();}catch{/* Keep the existing select focused when native picker opening is unavailable. */}}
  });
  return;
 }
 if(kind==='enterprise'){if(enterprisePublicPageEnabled(key)){button.addEventListener('click',()=>{if(key===roomPage)host.querySelector('#dp-main')?.focus();else void open(room.roomId,{page:key});});}else{button.disabled=true;button.setAttribute('aria-disabled','true');button.title='운영 연결 준비 중';}return;}if(key==='applications'){button.addEventListener('click',async()=>{if(kind!=='hospital'){void showFeature(room,'applications');return;}if(!host.querySelector('#hzip-applications'))await open(room.roomId);if(client.signedIn)host.querySelector('#hzip-applications')?.scrollIntoView({behavior:'smooth',block:'start'});});return;}const service=kind==='hospital'?hospitalServiceByPage(room,key):null;if(service){button.disabled=!service.enabled;button.title=service.status;if(service.enabled)button.addEventListener('click',()=>service.href?(publicSearchPage(service.href,location.origin)?showFeature(room,publicSearchPage(service.href,location.origin)):showPinnedService(service.href,room)||(sameTabPublic.has(service.href)?openPublicHere(service.href):window.open(service.href,'_blank','noopener,noreferrer'))):showFeature(room,service.feature));return;}if(kind==='vet'&&['vetGroups','groupLocal'].includes(key)){button.textContent='동료 초대 · 그룹방';button.title='내가 참여한 소모임과 대화를 확인합니다.';button.addEventListener('click',()=>showFeature(room,'groupLocal'));return;}if(key==='business:CAMPAIGN'&&kind==='vet'){button.disabled=true;button.setAttribute('aria-disabled','true');button.title=PLATFORM_RUNTIME_ENABLED?'캠페인 연결 상태 확인 중':'운영 연결 준비 중';if(PLATFORM_RUNTIME_ENABLED){button.setAttribute('data-platform-campaign-entry','');button.addEventListener('click',()=>showFeature(room,'campaign'));}return;}if(key==='business:notifications'&&['hospital','vet'].includes(kind)){button.addEventListener('click',()=>showFeature(room,'notifications'));return;}if(key==='business:publicIndustry'){button.addEventListener('click',()=>showFeature(room,'publicIndustry'));return;}if(['homepage','health','assistant','business:assistant'].includes(key)){const feature=key==='business:assistant'?'assistant':key;if(feature==='homepage'&&!room.isOwner){button.disabled=true;return;}button.addEventListener('click',()=>showFeature(room,feature));return;}if(['space','vetAffiliations'].includes(key)){button.addEventListener('click',()=>{const picker=host.querySelector('.workspace-switch');if(picker){picker.open=true;picker.querySelector('select')?.focus();}});return;}if(key==='account'){button.addEventListener('click',()=>{clear();onClose('');});return;}if(key==='vetNewsExternal'){button.addEventListener('click',()=>openPublicHere('/unified-1225/vet-information/media/'));return;}if(['promotion','influencers'].includes(key)){button.addEventListener('click',()=>showFeature(room,'promotion'));return;}if(key==='home'){button.addEventListener('click',event=>{event.preventDefault();if(host.querySelector('.dp-main')?.dataset.currentPage==='home'){host.querySelector('.dp-main')?.scrollIntoView({block:'start'});return;}void open(room.roomId);});return;}const routes={homepage:'#homepage-pilot',promotion:'#promotion',assistant:'#assistant',health:'#health','business:assistant':'#assistant',influencers:'#promotion'};if(routes[key]&&(!['homepage','promotion','influencers'].includes(key)||room.isOwner)){button.addEventListener('click',async()=>{const run=generation;try{const check=await bridge.select(room.roomId);if(run!==generation)return;const url=new URL('/'+routes[key],location.origin);if(key==='homepage'){url.searchParams.set('hospitalId',check.hospitalId);url.searchParams.set('roomId',check.roomId);}location.href=url.href;}catch{clear();onClose('이용 권한을 다시 확인해 주세요.');}});}else{button.disabled=true;button.title='운영 계정 연결 준비 중';button.setAttribute('aria-label',(button.textContent?.trim()||'기능')+' · 운영 계정 연결 준비 중');}});
 // Original pure presentation contains legacy relative/demo links. Do not expose them as working operating routes.
 host.querySelectorAll('a').forEach(a=>{const href=a.getAttribute('href')||'';if(href.startsWith('#'))return;if(isPublicHomeLink(href,location.href)){a.href=PUBLIC_HOME_PATH;a.removeAttribute('target');a.removeAttribute('aria-disabled');a.setAttribute('aria-label','닥터펫 홈페이지');a.title='닥터펫 홈페이지';a.referrerPolicy='no-referrer';a.rel='noreferrer';return;}let publicUrl;try{publicUrl=new URL(href,location.href).href;}catch{}if(publicReads.has(publicUrl)||isRoomNewsLink(publicUrl,location.origin)||publicSearchPage(publicUrl,location.origin)){a.href=publicUrl;if(sameTabPublic.has(publicUrl)||isRoomNewsLink(publicUrl,location.origin)){a.removeAttribute('target');a.referrerPolicy='no-referrer';a.rel='noreferrer';}else{a.target='_blank';a.rel='noopener noreferrer';}return;}a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.title='운영 계정 연결 준비 중';});
 const bar=document.createElement('div');bar.className='operating-room-session';if(kind==='vet')bar.classList.add('vr-live-session');const note=document.createElement('span');note.textContent='본인 승인 공간입니다. 같은 탭에서는 로그인 유효시간 동안 새로고침 후 공간으로 돌아옵니다. 다른 서비스는 별도 로그인이 필요할 수 있습니다. 일부 기능은 운영 계정 연결 준비 중입니다.';const back=document.createElement('button');back.type='button';back.textContent='내 계정으로';back.addEventListener('click',()=>{clear();onClose('');});const logout=document.createElement('button');logout.type='button';logout.textContent='로그아웃';logout.addEventListener('click',()=>{clear();onLogout();});bar.className='dp-profile-session-actions';if(kind!=='enterprise'){const home=document.createElement('a');home.href=PUBLIC_HOME_PATH;home.className='operating-public-home-link';home.textContent='닥터펫 홈페이지';home.referrerPolicy='no-referrer';bar.append(home);}bar.append(back,logout);(host.querySelector('.workspace-profile .workspace-popover-panel')||(kind==='enterprise'?host.querySelector('.dp-top-actions'):null))?.append(bar);
 const shell=host.querySelector('.dp-shell');const overlay=document.createElement('button');overlay.type='button';overlay.className='operating-room-overlay';overlay.hidden=true;overlay.setAttribute('aria-label','메뉴 닫기');host.append(overlay);const toggle=open=>{shell?.classList.toggle('drawer-open',open);overlay.hidden=!open;host.querySelectorAll('[data-drawer-toggle]').forEach(b=>b.setAttribute('aria-expanded',String(open)));};overlay.onclick=()=>toggle(false);host.querySelectorAll('[data-drawer-toggle]').forEach(b=>b.onclick=()=>toggle(!shell.classList.contains('drawer-open')));host.querySelectorAll('[data-drawer-close]').forEach(b=>b.onclick=()=>toggle(false));host.querySelectorAll('[data-room-picker]').forEach(b=>b.onclick=()=>{const d=host.querySelector('.workspace-switch');if(d){d.open=true;d.querySelector('select')?.focus();}});host.querySelector('.vet-ocean-panel')?.replaceChildren(Object.assign(document.createElement('p'),{textContent:'휴식 영상 운영 계정 연결 준비 중'}));
 mountCommunityEntrypoints(host,room,{page:roomPage,inquiryVisible:enterpriseOverview?.inquiryVisible===true,onFeature:feature=>showFeature(room,feature),onPage:page=>open(room.roomId,{page}),onCategory:room.kind==='hospital'&&room.isOwner?id=>open(room.roomId,{page:'category',category:id}):undefined,onHome:()=>open(room.roomId),onOwnerService:kind==='vet'?(button,itemId)=>openVetOwnerService(button,rooms,itemId):undefined});
 mountOwnerCategorySource(host.querySelector('.dp-main'),room);
 mountCompactHeader(host,room,client);
 if(kind==='enterprise'&&roomPage==='home'){
  const list=host.querySelector('#dr-enterprise-all .dr-enterprise-grid');
  if(list&&!list.querySelector('[data-enterprise-seminar-tile]')){
   const tile=host.ownerDocument.createElement('article'),heading=host.ownerDocument.createElement('h3'),note=host.ownerDocument.createElement('p'),button=host.ownerDocument.createElement('button');
   tile.dataset.enterpriseSeminarTile='';heading.textContent='기업 세미나';note.textContent='라이브·영상 등록과 제품 데모';button.type='button';button.className='dr-enterprise-link';button.textContent='세미나 관리';
   button.onclick=()=>{if(client.signedIn&&currentRoom?.roomId===room.roomId)void showFeature(room,SEMINAR_CATEGORY);};tile.append(heading,note,button);
   const catalog=[...list.children];const related=catalog.find(item=>/캠페인|홍보/.test(item.querySelector('h3')?.textContent||''));if(related)related.after(tile);else list.prepend(tile);
  }
  if(list&&!list.querySelector('[data-pet-industry-inline]')){
   const tile=host.ownerDocument.createElement('article'),heading=host.ownerDocument.createElement('h3'),button=host.ownerDocument.createElement('button');
   tile.dataset.petIndustryInline='';heading.textContent='반려산업관';button.type='button';button.className='dr-enterprise-link';button.textContent='업체 찾기';
   button.onclick=()=>{if(client.signedIn&&currentRoom?.roomId===room.roomId)void showFeature(room,PET_INDUSTRY_PAGE);};
   tile.append(heading,button);list.append(tile);
  }
 }

 const switcher=host.querySelector('#contextSwitch');
 switcher?.addEventListener('change',event=>open(event.target.value));
 if(switcher)adminMenu=mountAdminRoomLink({client,host,anchor:switcher,menu:switcher.closest('details')});
 // Embed the existing scoped application reader, not a second data source.
 if(kind==='hospital'&&!host.querySelector('.dr-room-home')){
  const section=document.createElement('section');section.id='hzip-applications';section.className='hzip-section';section.setAttribute('aria-label','내 신청');section.style.scrollMarginTop='104px';section.style.minHeight='calc(100vh - 200px)';
  host.querySelector('#hzip-community')?.after(section);
  const run=generation;
  void mountOwnApplications({host:section,client,roomBridge:bridge,roomId:room.roomId,cardView:true,isCurrent:()=>run===generation&&section.isConnected}).then(view=>{if(run!==generation||!client.signedIn||!section.isConnected)view.dispose();else featureDispose=view.dispose;});
 }
 const renderRun=generation;if(PLATFORM_RUNTIME_ENABLED&&host.querySelector('[data-platform-campaign-entry]'))void readPlatformAvailability(client).then(state=>{if(renderRun!==generation||!client.signedIn)return;host.querySelectorAll('[data-platform-campaign-entry]').forEach(button=>{button.disabled=state?.campaigns?.read!==true;button.title=button.disabled?'캠페인 연결 준비 중':'현재 계정으로 캠페인 확인';if(!button.disabled)button.removeAttribute('aria-disabled');});});
 loginStyles.forEach(({link})=>link.disabled=true);styles.forEach((s,i)=>s.disabled=!roomStyleEnabled(styleNames[i],kind));document.body.classList.remove('dp-entry');document.body.classList.add('dp-product','operating-room-open');
 }
 return Object.freeze({open,clear,resume:async()=>{const route=navigation.current();if(route)await open(route.roomId,{...route,record:false});},resetHistory:()=>navigation.reset()});
}
