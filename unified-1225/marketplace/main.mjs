import {isOwnerRoomFrame,signalOwnerRoom} from '../shared/owner-room-frame.mjs';
import {createOnboardingClient} from '../login/client.mjs?v=20261130-owner-account';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {mountMarketplace} from './marketplace.mjs?v=20261202-market-design';
const host=document.getElementById('marketplace-app');let storage;try{storage=sessionStorage;}catch{storage=null;}
const q=new URL(location.href).searchParams,admin=q.get('view')==='admin',id=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const from=q.getAll('fromRoomId').length===1&&id.test(q.get('fromRoomId')||'')?q.get('fromRoomId'):null;
const embedded=isOwnerRoomFrame();
let view,generation=0;
function back(){if(embedded)signalOwnerRoom('home');else location.assign('/unified-1225/login/');}
function state(text){
 view?.dispose();view=null;host.replaceChildren();
 const p=document.createElement('p');p.setAttribute('role','status');p.textContent=text;host.append(p);
 if(embedded){
  const retry=document.createElement('button');retry.type='button';retry.textContent='다시 확인';
  retry.onclick=()=>{retry.disabled=true;void start();};host.append(retry);signalOwnerRoom('ready');
 }else{
  const a=document.createElement('a'),next=new URLSearchParams({community:'1',view:'marketplace'});
  if(from)next.set('fromRoomId',from);
  a.href='/unified-1225/login/?'+next;a.textContent='기존 계정으로 로그인';host.append(a);
 }
}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage,onExpire:()=>{generation++;state('로그인 상태를 확인해 주세요.');}});
async function start(){
 const g=++generation;
 try{
  const restored=await client.restore();
  if(g!==generation)return;
  if(!restored){state('중고장터를 열려면 로그인 상태를 확인해 주세요.');return;}
  if(!admin){
   const scope=await client.communityRequest('bootstrap',{});
   if(g!==generation||!client.signedIn)return;
   if(!id.test(scope?.personId||'')||scope.actorKind!=='CLINICAL'){
    state('동물병원 중고장터는 원장·수의사 회원 전용입니다. 기업 회원은 기업방에서 서비스를 이용해 주세요.');
    const home=document.createElement('button');home.type='button';home.textContent='내 방으로 돌아가기';home.onclick=back;
    const hall=document.createElement('a');hall.href='/unified-1225/enterprise-hall/';hall.textContent='기업관 둘러보기';
    if(embedded){hall.target='_blank';hall.rel='noopener noreferrer';}
    host.replaceChildren(host.firstElementChild,home,hall);return;
   }
  }
  view?.dispose();
  view=mountMarketplace(host,{client,admin,embedded,initialTab:new URL(location.href).searchParams.get('view'),initialThread:new URL(location.href).searchParams.get('thread'),
   onThreadChange:(threadId,tab)=>{const url=new URL(location.href);if(threadId&&id.test(threadId)){url.searchParams.set('thread',threadId);url.searchParams.set('view',tab);}else{url.searchParams.delete('thread');if(!admin&&['feed','new','mine','deals','threads'].includes(tab))url.searchParams.set('view',tab);}history.replaceState(history.state,'',url);},
   onBack:back,onTabNavigate:embedded?tab=>signalOwnerRoom('navigate','/unified-1225/marketplace/?view='+tab):undefined,
   openExistingChat:roomId=>{
    if(!id.test(roomId))throw Error('채팅 연결을 확인해 주세요.');
    const params=new URLSearchParams({roomId});
    if(from)params.set('fromRoomId',from);
    const path='/unified-1225/community/?'+params;
    if(embedded)signalOwnerRoom('navigate',path);else location.assign(path);
   }
  });
  await view.ready;
  if(embedded&&g===generation)signalOwnerRoom('ready');
 }catch{if(g===generation)state('중고장터 연결을 확인해 주세요.');}
}
window.addEventListener('pagehide',()=>{generation++;view?.dispose();view=null;});window.addEventListener('pageshow',e=>{if(e.persisted)void start();});void start();
