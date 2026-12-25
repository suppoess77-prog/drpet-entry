import {mount25siCareOwnerLanding,use25siCareOwnerLanding} from './25si-care-owner-landing.mjs?v=20261204-shared-owner-care';
import {mountDirectOwnerTabs} from './direct-owner-tabs.mjs?v=20261218-owner-room';
import {OWNER_HANDHELD_QUERY} from './owner-mobile-chat-keyboard.mjs?v=20261129-owner-handset-layout';
import {icon} from './reused/original-icons.mjs';
import {createMemberFeatureAdapter} from './feature-adapter.mjs?v=20261203-care-fast';
import {publishedClinicDestination} from '../clinic-public-navigation.mjs?v=20261125-homepage-entry2';

import {legacyCareOrigin as CHAT_ORIGIN} from '../shared/customer-links.mjs';
// Shape validation only. The existing chat server still verifies room, role and expiry.
export function existingOwnerChatHref(value){
 if(typeof value!=='string'||value.length>700||/[\u0000-\u0020\u007f]/.test(value)||!value.startsWith(CHAT_ORIGIN+'/'))return null;
 let url;try{url=new URL(value);}catch{return null;}
 if(url.origin!==CHAT_ORIGIN||url.username||url.password)return null;
 // Reject URL normalization such as backslashes and dot segments; Korean path
 // names may be entered literally or percent encoded, but must be identical.
 try{if(decodeURI(url.href)!==decodeURI(value)||value.includes('\\'))return null;}catch{return null;}
 if(/^\/enter\/[A-Za-z0-9_-]{24}$/.test(url.pathname)&&!url.search&&!url.hash)return url.href;
 if(url.pathname==='/'&&/^\?join=[A-Za-z0-9_-]{24}$/.test(url.search)&&!url.hash)return url.href;
 if(url.search||!/^#[a-f0-9]{64}$/.test(url.hash))return null;
 const ownerPaths=new Set(['/','/chat/owner','/chat/owner/','/이지동물의료센터/원장','/이지동물의료센터/원장/','/이지동물의료센터/원장/대화','/이지동물의료센터/원장/대화/']);
 try{return ownerPaths.has(decodeURIComponent(url.pathname))?url.href:null;}catch{return null;}
}
// Compatibility helper for already published public clinic pages.
export const verifiedPublicClinic = status => publishedClinicDestination(status);
const style=[
'.gcare{max-width:1120px;margin:0 auto;padding:24px;color:#1e293b;font-family:inherit}.gcare *{box-sizing:border-box}.gcare [hidden]{display:none!important}.gcare button,.gcare a{font:inherit}.gcare p{line-height:1.75;color:#5c6474}.gcare .gc-back{border:0;background:transparent;color:#2563eb;padding:8px 0;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:7px}.gcare .dp-icon{height:24px;width:24px;flex-shrink:0}',
'.gcare .gc-hero{margin-top:16px;display:grid;grid-template-columns:1.2fr 1fr;border:1px solid #d6e4ff;border-radius:26px;overflow:hidden;background:linear-gradient(120deg,#f1f6ff,#fff)}.gcare .gc-copy{padding:34px 30px;align-self:center}.gcare .gc-kicker{font-size:14px;color:#2563eb;font-weight:750;margin:0 0 12px}.gcare h1{font-size:clamp(28px,3.2vw,40px);font-weight:850;letter-spacing:-.05em;line-height:1.3;margin:0 0 16px}.gcare .gc-lead{font-size:17px;line-height:1.75;margin:0}.gcare .gc-image{margin:0;position:relative;min-height:280px;background:#d6e4ff}.gcare .gc-image img{width:100%;height:100%;object-fit:cover;display:block}.gcare .gc-image figcaption{position:absolute;bottom:12px;right:12px;padding:5px 9px;border-radius:8px;background:#ffffffed;font-size:12px;color:#1d4ed8}',
'.gcare .gc-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:24px}.gcare .gc-button{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;padding:12px 19px;border:1px solid #d6e4ff;border-radius:12px;background:#fff;text-decoration:none;color:#2563eb;font-weight:750;cursor:pointer}.gcare .gc-main{background:#2563eb;color:#fff;border-color:#2563eb}.gcare .gc-main:hover{background:#1d4ed8}.gcare button:focus-visible,.gcare a:focus-visible,.gcare input:focus-visible,.gcare summary:focus-visible{outline:3px solid #6fa3f7;outline-offset:3px}',
'.gcare .gc-panel{margin-top:22px;padding:25px;border:1px solid #d6e4ff;border-radius:20px;background:#fff}.gcare .gc-panel h2{font-size:22px;letter-spacing:-.035em;margin:0 0 10px;font-weight:800}.gcare .gc-panel>p{margin:0;font-size:16px}.gcare .gc-entry{margin-top:18px;padding-top:18px;border-top:1px solid #e8f0ff}.gcare .gc-entry summary{cursor:pointer;font-weight:750;color:#2563eb;font-size:16px}.gcare .gc-entry form{margin-top:16px;display:grid;gap:10px}.gcare label{font-size:15px;font-weight:700}.gcare input{width:100%;min-width:0;padding:13px;border:1px solid #a8c5fb;border-radius:10px;font:inherit;background:#fff;color:#1e293b}.gcare .gc-hint{font-size:14px;margin:4px 0;color:#677081}.gcare .gc-status{font-size:15px;margin:10px 0 0;color:#7c3459}.gcare .gc-status:empty{display:none}',
'.gcare .gc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:24px 0}.gcare .gc-card{padding:22px;border-radius:18px;background:#f1f6ff;border:1px solid #e8f0ff}.gcare .gc-symbol{display:inline-grid;place-items:center;width:44px;height:44px;border:1px solid #d6e4ff;border-radius:13px;background:#fff;color:#2563eb}.gcare .gc-card h2{font-size:18px;margin:14px 0 8px;font-weight:800}.gcare .gc-card p{font-size:15px;margin:0}.gcare .gc-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px;padding:0;list-style:none;margin:22px 0 0}.gcare .gc-steps strong{font-size:17px;line-height:1.5}.gcare .gc-steps p{font-size:15px;margin:8px 0 0}.gcare .gc-note{font-size:14px;margin:20px 0 0;padding:16px 20px;border-radius:14px;background:#f1f6ff}.gcare .gc-ready{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:18px}.gcare .gc-ready p{font-size:14px;flex-basis:100%;margin:0}.gcare .gc-change{border:0;background:transparent;text-decoration:underline;text-underline-offset:4px;color:#2563eb;padding:8px;cursor:pointer}',
'.gcare[aria-busy="true"] [data-public-care]{display:none}',
'@media(max-width:760px){.gcare{padding:16px}.gcare .gc-hero{grid-template-columns:1fr}.gcare .gc-copy{padding:25px 22px}.gcare .gc-image{min-height:0;max-height:230px;aspect-ratio:3/2}.gcare .gc-image img{object-position:center 34%}.gcare .gc-panel{padding:22px}.gcare .gc-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.gcare .gc-card{padding:17px}.gcare .gc-card h2{font-size:17px}.gcare .gc-card p{font-size:14px}.gcare .gc-steps{grid-template-columns:1fr;gap:20px}.gcare .gc-actions>.gc-button{flex:1}.gcare .gc-button{padding:12px 15px}.gcare .gc-ready .gc-main{width:100%}}@media(max-width:360px){.gcare{padding:12px}.gcare .gc-copy{padding:22px 18px}.gcare .gc-grid{grid-template-columns:1fr}.gcare .gc-actions{flex-direction:column}}',
'@media(min-width:761px){.gcare.gc-ezi-desktop{padding:5px 20px 12px}.gcare.gc-ezi-desktop>.gc-back[data-home]{display:none}.gcare.gc-ezi-desktop .gc-hero{display:block;margin-top:0;border:0;border-radius:0;background:transparent}.gcare.gc-ezi-desktop .gc-copy{padding:0 0 4px}.gcare.gc-ezi-desktop .gc-hero :is(.gc-image,.gc-kicker,.gc-actions,[data-public-status],br){display:none}.gcare.gc-ezi-desktop .gc-hero h1{font-size:26px;margin:0 0 2px;line-height:1.32}.gcare.gc-ezi-desktop .gc-hero .gc-lead{font-size:14px;line-height:1.45}.gcare.gc-ezi-desktop [data-ezi-inbox]{margin-top:5px;padding:13px 15px}.gcare.gc-ezi-desktop [data-ezi-inbox] .gc-actions{gap:6px;align-items:center}.gcare.gc-ezi-desktop [data-ezi-inbox] .gc-actions>.gc-button{min-height:39px;padding:6px 12px}.gcare.gc-ezi-desktop [data-ezi-inbox] .gc-owner-search{padding:7px 10px}.gcare.gc-ezi-desktop [data-ezi-inbox] .gc-chat-split{margin-top:4px}.gcare.gc-ezi-desktop [data-ezi-how]>.gc-button{min-height:38px;padding:6px 12px}}',
'@media(min-width:761px){.hzip-surface main.dp-main:is([data-current-page="guardianIntro"],[data-current-page="guardianInbox"]):has(>.gcare.gc-ezi-desktop){padding-top:3px}.hzip-surface .hzip-app:has(>main.dp-main:is([data-current-page="guardianIntro"],[data-current-page="guardianInbox"])>.gcare.gc-ezi-desktop)>.hzip-topbar{height:65px;min-height:65px}.hzip-surface .hzip-app:has(>main.dp-main:is([data-current-page="guardianIntro"],[data-current-page="guardianInbox"])>.gcare.gc-ezi-desktop) .hzip-header-actions{gap:6px}.hzip-surface .hzip-app:has(>main.dp-main:is([data-current-page="guardianIntro"],[data-current-page="guardianInbox"])>.gcare.gc-ezi-desktop) .hzip-header-actions :is(.dp-header-action,.workspace-popover>summary){min-height:36px;padding:5px 9px;border-radius:8px;gap:5px}.hzip-surface .hzip-app:has(>main.dp-main:is([data-current-page="guardianIntro"],[data-current-page="guardianInbox"])>.gcare.gc-ezi-desktop) .hzip-header-actions :is(.dp-header-action,.workspace-popover>summary):has(>.dp-care-original-glyph)>svg.dp-icon{display:none}.hzip-surface .hzip-app:has(>main.dp-main:is([data-current-page="guardianIntro"],[data-current-page="guardianInbox"])>.gcare.gc-ezi-desktop) .hzip-header-actions .dp-care-original-glyph{display:inline-flex!important}.hzip-surface .hzip-app:has(>main.dp-main:is([data-current-page="guardianIntro"],[data-current-page="guardianInbox"])>.gcare.gc-ezi-desktop) .hzip-header-actions .dp-care-original-glyph svg{width:17px;height:17px}}',
`@media${OWNER_HANDHELD_QUERY}{
  .hzip-surface main.dp-main:is([data-current-page="guardianIntro"],[data-current-page="guardianInbox"]):has(>.gcare){
    width:100%;min-width:0;padding:4px max(8px,env(safe-area-inset-right)) calc(88px + env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));
  }
  .dp-main>.gcare,.dp-main>.gcare.gc-ezi-desktop{width:100%;min-width:0;max-width:100%;padding:0;overflow-wrap:anywhere}
  .gcare .gc-back{min-height:44px;padding:4px 6px}
  .gcare:is([data-care-published],[aria-busy="true"]) .gc-hero{display:block;margin:0;border:0;border-radius:0;background:none}
  .gcare[data-care-published] .gc-copy{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;padding:0 4px}
  .gcare:is([data-care-published],[aria-busy="true"]) .gc-hero h1{font-size:clamp(20px,4.7vw,26px);line-height:1.35;margin:0;flex:1 1 auto}
  .gcare:is([data-care-published],[aria-busy="true"]) .gc-hero :is(br,.gc-kicker,.gc-lead,.gc-image,[data-public-status]){display:none}
  .gcare:is([data-care-published],[aria-busy="true"]) .gc-hero .gc-actions{margin:0}
  .gcare:is([data-care-published],[aria-busy="true"]) .gc-hero .gc-button{min-height:44px;padding:5px 8px;font-size:14px}
  .gcare [data-ezi-inbox].gc-panel{margin-top:6px;padding:clamp(8px,2vw,14px);min-width:0}
  .gcare [data-ezi-inbox].gc-panel>.gc-actions,.gcare [data-ezi-inbox]+div .gc-actions{
    display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr));gap:6px;align-items:stretch;
  }
  .gcare [data-ezi-inbox].gc-panel>.gc-actions>.gc-button,.gcare [data-ezi-inbox]+div .gc-actions>.gc-button{
    min-width:0;min-height:44px;padding:6px;gap:3px;flex-wrap:wrap;line-height:1.35;white-space:normal;word-break:keep-all;overflow-wrap:anywhere
  }
  .gcare [data-ezi-inbox] .gc-tab-count{max-width:100%;white-space:normal;overflow-wrap:anywhere}
  .gcare [data-ezi-inbox] .gc-owner-search{grid-column:1/-1;width:100%;max-width:none;min-height:44px;margin:0;font-size:16px}
  .gcare [data-ezi-inbox] .gc-chat-rail{padding:0;min-width:0;max-width:100%}
  .gcare [data-ezi-inbox] .gc-chat-row{min-height:44px;white-space:normal;line-height:1.45}
  .gcare [data-ezi-inbox] .gc-card{padding:10px;min-width:0}
  .gcare [data-ezi-inbox] .gc-card>.gc-button{margin:4px 4px 0 0;padding:6px 10px}
  .gcare [data-ezi-inbox]>.gc-button{min-height:44px!important}
  .gcare [data-ezi-inbox] .gc-guardian-sort{flex-direction:row;align-items:center}
  .gcare [data-ezi-inbox] .gc-guardian-sort select{min-height:44px;font-size:16px}
}`,
`
.gcare .gc-owner-share-preview{white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;color:#0b1324;font-size:.94rem;line-height:1.5}
.gcare .gc-share-instructions{font-size:.93rem;line-height:1.45;margin:5px 0}
@media(hover:hover){
 .gcare .gc-button:not(:disabled):not(.gc-main):hover{background:#eef4ff;border-color:#3b82f6;color:#1e3a8a}
 .gcare .gc-button.gc-main:not(:disabled):hover{background:#1d4ed8;border-color:#1d4ed8;color:#fff}
}
.gcare .gc-button:not(:disabled):is(:active,[aria-busy="true"]){background:#1d4ed8;border-color:#1d4ed8;color:#fff;box-shadow:inset 0 0 0 2px #ffffff3a}
`,
].join('');
const carePaths={chat:'M21 11a8 8 0 0 1-8 8H6l-4 3v-7a8 8 0 1 1 19-4ZM7 11h10M7 14h7',photo:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 5M15 8h.01',voice:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8',history:'M3 10a9 9 0 1 1 1.7 8M3 4v6h6M12 7v5l3 2'};
const careIcon=name=>carePaths[name]?'<svg class="dp-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+carePaths[name]+'"/></svg>':icon(name);
const features=[
 ['paw','우리 아이 정보','반려동물의 기본정보와 상태를 함께 확인해요.'],
 ['chat','보호자와 대화','궁금한 점을 남기고 확인한 답변을 이어가요.'],
 ['photo','사진·영상 전달','글로 설명하기 어려운 모습도 함께 전달해요.'],
 ['voice','음성으로 이야기','길게 쓰기 어려울 때 음성으로 편하게 남겨요.'],
 ['calendar','진료·예약 문의','같은 대화에서 방문 일정과 예약을 문의해요.'],
 ['history','이전 대화 확인','주고받은 안내와 아이의 상태를 다시 살펴봐요.']
];
export function mountEziDirectorDesktopLayout(view){
 const media=view.ownerDocument.defaultView.matchMedia('(min-width:761px)');
 const button=view.querySelector('[data-how]'),oldParent=button.parentElement,after=button.nextSibling;
 const hook=view.querySelector('[data-how-section]'),slot=view.ownerDocument.createElement('div');slot.dataset.eziHow='1';slot.hidden=true;hook.before(slot);
 const apply=()=>{
  view.classList.toggle('gc-ezi-desktop',media.matches);slot.hidden=!media.matches;
  if(media.matches){if(button.parentElement!==slot)slot.append(button);}
  else if(button.parentElement!==oldParent)oldParent.insertBefore(button,after);
 };
 media.addEventListener('change',apply);apply();
 return()=>media.removeEventListener('change',apply);
}
export async function mountGuardianService({host,client,bridge,roomId,displayRoomName,hideRoomHome=false,isCurrent,onHome,onHomepage,careDock}){
 let alive=true;
 const account=client.accountId;
 const active=()=>alive&&client.signedIn&&isCurrent()&&client.accountId===account;
 const doc=host.ownerDocument,view=doc.createElement('section');view.className='gcare';
 // Keep the service detached until verified. Its caller retains the previous page.
 let tabs,disposeDesktop;
 const dispose=()=>{alive=false;tabs?.dispose();disposeDesktop?.();view.querySelector('[data-public-care]')?.removeAttribute('href');view.remove();};
 try{
  if(!active())return{dispose};
  // This is the owner's service overview. Guardians use the invitation sent to
  // them, never the operating-member room or a second URL-entry form.
  view.innerHTML='<style>'+style+'</style><button type="button" class="gc-back" data-home>'+icon('back')+'동물병원방 홈</button><header class="gc-hero"><div class="gc-copy"><p class="gc-kicker" data-clinic></p><h1>24시 보호자<br> 건강관리실</h1><p class="gc-lead">우리 동물병원과 보호자를 잇는 전용 공간.<br> 홈페이지가 공개되면 병원 전용 주소로 바로 등록해요.</p><div class="gc-actions"><a class="gc-button gc-main" data-public-care target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" hidden>'+careIcon('chat')+'보호자 안내 페이지 보기</a><button type="button" class="gc-button" data-how>이용 흐름 보기</button></div><p class="gc-hint" data-public-status role="status">우리 동물병원의 공개 안내를 확인하고 있습니다.</p></div><figure class="gc-image"><img data-care-cover="/unified-1225/assets/clinic-homepage/guardian-care-welcome.webp" alt="편하게 쉬는 강아지와 고양이" width="1200" height="800"></figure></header><section class="gc-panel" aria-labelledby="gc-chat-title"><h2 id="gc-chat-title">보호자 링크와 문의함</h2><p>병원 홈페이지를 공개하면 보호자가 병원 전용 주소에서 바로 등록할 수 있어요. 별도 초대 링크나 닥터펫 가입은 필요 없어요.</p></section><section class="gc-grid" aria-label="보호자 채팅에서 이어가는 건강관리">'+features.map(([symbol,title,description])=>'<article class="gc-card"><span class="gc-symbol">'+careIcon(symbol)+'</span><h2>'+title+'</h2><p>'+description+'</p></article>').join('')+'</section><section class="gc-panel" data-how-section tabindex="-1" aria-labelledby="gc-how-title"><h2 id="gc-how-title">링크 하나로 이어지는 보호자 관리</h2><ol class="gc-steps"><li><strong>원장님이 건강관리실 주소 전달</strong><p>홈페이지 공개 후 우리 병원 보호자 등록 주소를 나눠 주세요.</p></li><li><strong>보호자는 안내에서 바로 채팅</strong><p>사진과 음성으로 아이 상태를 남기고 진료·예약을 문의해요.</p></li><li><strong>동물병원은 기존 채팅에서 답변</strong><p>주고받던 대화와 아이 정보를 이어서 확인해요.</p></li></ol></section><p class="gc-note">‘24시’는 언제든 메시지를 남길 수 있다는 뜻이에요. 답변 시간과 진료·예약 가능 여부는 동물병원 안내에 따라 확인해 주세요.</p>';
  const roomHome=view.querySelector('[data-home]');
  if(hideRoomHome)roomHome.remove();
  else roomHome.onclick=()=>{if(active())onHome?.();};
  view.querySelector('[data-how]').onclick=()=>{if(!active())return;const target=view.querySelector('[data-how-section]');target.scrollIntoView?.({block:'start'});target.focus({preventScroll:true});};
  const direct=view.querySelector('[data-public-care]'),note=view.querySelector('[data-public-status]');
  disposeDesktop=mountEziDirectorDesktopLayout(view);
  function offerHomepage(){
    if(typeof onHomepage!=='function'||!active())return;
    const b=doc.createElement('button');b.type='button';b.className='gc-button';b.textContent='홈페이지 관리 열기';b.onclick=()=>{if(active())void onHomepage();};note.after(b);
  }
  direct.addEventListener('click',event=>{if(!active()){event.preventDefault();direct.removeAttribute('href');direct.hidden=true;}});
  view.querySelector('[data-clinic]').textContent=(displayRoomName||'우리 동물병원')+' · 보호자와 이어지는 공간';
  const adapter=createMemberFeatureAdapter({client,bridge,roomId,feature:'homepage',isCurrent:active});
  try{
   const {answer:status,room}=await adapter.readScoped('/functions/v1/clinic-owner-site/site?publication=1');
   if(!active())return{dispose};
   const href=publishedClinicDestination(status,{care:true});
   if(href){direct.href=href;direct.hidden=false;note.textContent='공개 안내 미리보기입니다. 보호자 전용 링크로 들어오면 채팅 버튼이 바로 연결돼요.';}
   const stageOkay=status?.schema==='DP01_PUBLICATION_STATUS_V1'&&['NONE','WITHDRAWN','PUBLISHED'].includes(status.state);
   const careClinic=stageOkay&&/^[0-9]{18}$/.test(status.managementId||'')?status.managementId:'';
   if(careClinic){
    view.toggleAttribute('data-care-published',Boolean(href));
    direct.hidden=true;direct.removeAttribute('href');
    note.textContent=href?'보호자에게 전달할 주소는 아래 ‘보호자 안내’에서 확인하실 수 있어요.':'홈페이지를 공개하면 보호자 등록 주소와 문의함이 이곳에서 열려요.';if(!href)offerHomepage();
    const title=view.querySelector('#gc-chat-title');
    title.textContent='보호자에게 건강관리실 주소를 보내주세요';
    title.nextElementSibling.textContent='공개 등록이 열리면 ‘보호자 안내’에서 복사한 주소를 보내주세요. 별도 초대 링크나 닥터펫 가입은 필요 없어요.';
    const firstStep=view.querySelector('.gc-steps li');firstStep.querySelector('strong').textContent='원장님이 건강관리실 주소 전달';
    firstStep.querySelector('p').textContent='공개 등록이 열리면 병원 건강관리실 공용 주소를 보내주세요.';
    tabs=mountDirectOwnerTabs({view,client,isCurrent:active,clinic:careClinic,hospitalName:room.name,careDock,careContext:{account,room:roomId},careStyle:style,publicationPending:!href});
    if(use25siCareOwnerLanding({room,roomId,clinic:careClinic,published:Boolean(href)})&&mount25siCareOwnerLanding(view,{hospitalName:room.name,roomId,clinic:careClinic})){disposeDesktop?.();disposeDesktop=null;}

   }
   else {note.textContent='홈페이지를 공개하면 보호자 등록 주소와 문의함이 이곳에서 열려요.';offerHomepage();}
  }catch(error){
   if(active()){if(error?.code==='OPERATING_OWNER_REQUIRED'||error?.code==='OPERATING_ROOM_ACCESS_DENIED'){view.textContent='현재 동물병원 원장 권한을 확인할 수 없습니다. 동물병원방에서 다시 열어 주세요.';}else{note.textContent='병원 홈페이지의 공개 상태를 확인하지 못했어요. 다시 열어 확인해 주세요.';offerHomepage();}}
  }
 }catch{if(active())view.textContent='현재 동물병원 원장 권한을 확인할 수 없습니다. 동물병원방에서 다시 열어 주세요.';}
 finally{
  if(active()){
   const cover=view.querySelector('img[data-care-cover]');
   if(cover){cover.src=cover.dataset.careCover;cover.removeAttribute('data-care-cover');}
   host.replaceChildren(view);
  }
 }
 return{dispose};
}
