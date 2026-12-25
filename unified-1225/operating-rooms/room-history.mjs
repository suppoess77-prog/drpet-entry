import {careServiceRoute} from './pinned-care-service.mjs?v=20261130-owner-nav2';
import {enterprisePublicPageEnabled} from './public-enterprise-overview.mjs?v=20261225-rooms';
// Navigation state is a hint only. Every restoration goes through bridge.select.
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const categories=new Set(['care','benefits','community','information','personal','all']);
const pages=new Set(['home','business:CAMPAIGN','business:APPLICATION','business:AD','enterprisePlacement','homepage','health','assistant','promotion','publicIndustry','enterpriseSeminar','notifications','applications','productRequest','guardianIntro','guardianInbox','groupLocal','campaign','regionalBenefits','hospitalDirectory','vetInfoSearch']);
export function readRoomRoute(state){
 const r=state?.doctorpetRoom;if(!r||!uuid.test(r.roomId))return null;
 if(r.page==='category')return categories.has(r.category)?{roomId:r.roomId,page:'category',category:r.category}:null;
 if(r.page==='pinnedService'){const origin='https://drpet.kr',path=careServiceRoute(r.path,origin,r.roomId);return path?{roomId:r.roomId,page:r.page,path}:null;}
 return pages.has(r.page)||enterprisePublicPageEnabled(r.page)?{roomId:r.roomId,page:r.page}:null;
}
export function readRoomRouteFromSearch(search){
 const q=new URLSearchParams(search);if(q.getAll('roomId').length!==1||q.getAll('page').length!==1)return null;
 const page=q.get('page');if(!pages.has(page))return null;
 return readRoomRoute({doctorpetRoom:{roomId:q.get('roomId'),page}});
}
const titles={'business:CAMPAIGN':'캠페인 운영','business:APPLICATION':'캠페인 신청·결과',home:'내 방','business:AD':'광고 신청·내역',enterprisePlacement:'스폰서 배너 신청',homepage:'우리 동물병원 홈페이지',health:'건강관리실',assistant:'내 개인비서',promotion:'우리 동물병원 무료 홍보',applications:'내 신청·업무',productRequest:'펫큐어레이 신청',guardianIntro:'24시 보호자 건강관리실',guardianInbox:'24시 보호자 건강관리실',groupLocal:'소모임방',campaign:'공동 캠페인',regionalBenefits:'지역 지원사업·혜택',hospitalDirectory:'전국 동물병원 검색',vetInfoSearch:'수의정보 검색',publicIndustry:'반려산업관',enterpriseSeminar:'기업 세미나'};
export function roomRouteTitle(route){return titles[route?.page]??'내 방';}
export function roomRouteAddress(entryUrl,route){
 if(!entryUrl)return undefined;
 const u=new URL(entryUrl,'https://drpet.kr');
 if(!['/unified-1225/login','/unified-1225/login/','/unified-1225/login/index.html'].includes(u.pathname))return undefined;
 const q=new URLSearchParams({roomId:route.roomId,page:pages.has(route.page)?route.page:'home'});
 if(route.page==='groupLocal'&&u.searchParams.get('localGroups')==='1')q.set('localGroups','1');
 if(u.searchParams.has('view')&&!['ezi-care','25si-care'].includes(u.searchParams.get('view')))return undefined;
 return '/unified-1225/login/?'+q;
}
const LAST_ROOM_KEY='doctorpet.operating.last-room.v1';
// This tab-local preference is never authorization. Login filters it against a
// fresh server-approved room list, and room opening rechecks the room bridge.
export function readRememberedRoom(storage,accountId){
 if(!uuid.test(accountId||''))return null;
 try{const saved=JSON.parse(storage?.getItem(LAST_ROOM_KEY)||'null');return saved?.accountId===accountId?readRoomRoute({doctorpetRoom:{roomId:saved.roomId,page:'home'}}):null;}catch{return null;}
}
export function rememberRoom(storage,accountId,route){
 const safe=readRoomRoute({doctorpetRoom:route});if(!uuid.test(accountId||'')||!safe)return;
 try{storage?.setItem(LAST_ROOM_KEY,JSON.stringify({accountId,roomId:safe.roomId}));}catch{}
}
export function forgetRememberedRoom(storage){try{storage?.removeItem(LAST_ROOM_KEY);}catch{}}
export function roomReturnRoute(state,currentRoom){
 if(state?.doctorpetPublicHome===true)return null;
 return readRoomRoute(state)||readRoomRoute({doctorpetRoom:{roomId:currentRoom?.roomId,page:'home'}});
}
function sameRoute(a,b){
 return Boolean(a&&b&&a.roomId===b.roomId&&a.page===b.page&&a.path===b.path&&a.category===b.category);
}

export function createRoomHistory({history,onNavigate,entryUrl,canKeepBoundary=()=>false,keepOwnerHome=()=>false}){
 let rendered=null, rebound=null;
 const address=route=>roomRouteAddress(entryUrl,route);
 function ownerState(route){return {doctorpetRoom:route,doctorpetOwnerNavigation:true};}
 function startOwnerHistory(route){
  // Establish an actual home behind a deep entry, including session restoration.
  const home={roomId:route.roomId,page:'home'};
  history.replaceState({...ownerState(home),doctorpetRoomBoundary:true},'',address(home));
  history.pushState(ownerState(home),'',address(home));
  if(route.page!=='home')history.pushState(ownerState(route),'',address(route));
 }
 return {
  current:()=>readRoomRoute(history.state),
  visit(route,record=true){
   const safe=readRoomRoute({doctorpetRoom:route});
   if(!safe)return;
   rendered=safe;
   const state=history.state, old=readRoomRoute(state);
   if(keepOwnerHome(safe)){
    const rooted=state?.doctorpetOwnerNavigation===true&&old?.roomId===safe.roomId;
    // Explicit Home becomes the new back boundary; browser Back to Home keeps forward history.
    if(!rooted||state.doctorpetRoomBoundary===true||(record&&safe.page==='home'&&old.page!=='home')){
     startOwnerHistory(safe);
    }else if(!sameRoute(old,safe)){
     if(record)history.pushState(ownerState(safe),'',address(safe));
     else history.replaceState(ownerState(safe),'',address(safe));
    }
    return;
   }
   if(sameRoute(old,safe))return;
   if(record){
    if(!old&&entryUrl){
     history.replaceState({doctorpetRoom:safe,doctorpetRoomBoundary:true},'',entryUrl);
     history.pushState({doctorpetRoom:safe},'',address(safe)??entryUrl);
    }else history.pushState({doctorpetRoom:safe},'',address(safe));
   }else history.replaceState({doctorpetRoom:safe},'',address(safe));
  },
  async restore(state){
   const route=readRoomRoute(state);
   if(rebound){
    const same=sameRoute(route,rebound);
    rebound=null;
    if(same&&canKeepBoundary(route))return;
   }
   // Old cross-account or other-role entries cannot displace an active owner room.
   if(!state?.doctorpetPublicHome&&route&&rendered&&keepOwnerHome(rendered)&&
      (route.roomId!==rendered.roomId||(!pages.has(route.page)&&!['category','pinnedService'].includes(route.page)))){
    rendered={roomId:rendered.roomId,page:'home'};
    startOwnerHistory(rendered);
    await onNavigate(rendered,history.state);
    return;
   }
   if(state?.doctorpetRoomBoundary===true&&route&&canKeepBoundary(route)&&typeof history.forward==='function'){
    rebound=rendered;
    history.forward();
    return;
   }
   await onNavigate(route,state);
  },
  reset(){rendered=null;rebound=null;history.replaceState(null,'',entryUrl);}
 };
}

// A back action into a separate login document is not a room subpage action.
// Use cancellation only when the browser supports it, and never on deliberate
// links, on cross-site exits, or after the app releases the current room.
export function isBackToLoginDocument(event,currentIndex,currentHref){
 if(event?.navigationType!=='traverse'||event.cancelable!==true||event.destination?.sameDocument!==false||
    !Number.isInteger(currentIndex)||!Number.isInteger(event.destination.index)||event.destination.index<0||event.destination.index>=currentIndex)return false;
 try{
  const target=new URL(event.destination.url),current=new URL(currentHref);
  return target.origin===current.origin&&!target.username&&!target.password&&['/unified-1225/login','/unified-1225/login/','/unified-1225/login/index.html'].includes(target.pathname);
 }catch{return false;}
}
