import {isOwnerRoomFrame,signalOwnerRoom} from '../shared/owner-room-frame.mjs';
import {isAdminRoomAccess} from '../login/admin-room-access.mjs?v=20261124-business1';
import {createOnboardingClient} from '../login/client.mjs?v=20261225-groups';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {mountCommunity,inviteFrom} from './view.mjs?v=20261225-groups';
import {UUID,communityRoute,communityLoginHref,communityView} from './model.mjs?v=20261214-support-entry';

const host=document.getElementById('community-app');
const embedded=isOwnerRoomFrame();
let tabStorage;try{tabStorage=sessionStorage;}catch{tabStorage=null;}
const pendingKey='doctorpet.community.pending-invite.v1';
let generation=0,view=null,starting=false;
function element(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
function loginAddress(){return communityLoginHref(location.href);}
function readInvitation(){
  let incoming=null;
  if(location.hash){
    incoming=inviteFrom(location.href);history.replaceState(history.state,'',location.pathname+location.search);
    if(incoming)try{tabStorage?.setItem(pendingKey,JSON.stringify({token:incoming,expiresAt:Date.now()+30*60*1000}));}catch{}
  }
  if(incoming)return incoming;
  try{const value=JSON.parse(tabStorage?.getItem(pendingKey)||'null');if(value?.expiresAt>Date.now()&&inviteFrom(value.token))return value.token;tabStorage?.removeItem(pendingKey);}catch{}return null;
}
let invitation=readInvitation();
function state(heading,description,{login=false,retry=false}={}){
  view?.dispose();view=null;
  const main=element('main',undefined,'entry-state');
  const actions=element('div',undefined,'state-actions');
  if(!embedded){
    const brand=element('a',undefined,'brand');
    brand.href='/unified-1225/home/';
    brand.append(element('span','+','brand-mark'),element('span','닥터펫'));
    main.append(brand,element('div',login?'+':'···','state-symbol'));
    if(login){const link=element('a','기존 계정으로 로그인','primary-button');link.href=loginAddress();actions.append(link);}
    const home=element('a','닥터펫 홈','small-button');home.href='/unified-1225/home/';actions.append(home);
  }
  if(retry){const button=element('button','다시 확인','primary-button');button.type='button';button.addEventListener('click',()=>void start());actions.append(button);}
  main.append(element('h1',heading),element('p',description),actions);host.replaceChildren(main);
  if(embedded)signalOwnerRoom('ready');
}
function needsLogin(text='닥터펫 계정으로 로그인하면 기업별 1:1 대화, 참여한 소모임과 공지·일정·투표·자료를 한곳에서 이어볼 수 있어요.'){
  generation++;
  if(embedded)state('소모임을 열 수 없습니다','현재 계정의 로그인 상태를 확인해 주세요.',{retry:true});
  else if(communityView(location.href)==='operating-support')state('닥터펫 운영 상담','기존 계정으로 로그인하면 운영 상담을 이어갈 수 있어요.',{login:true});
  else state('모임방·채팅',text,{login:true});
}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage:tabStorage,onExpire:()=>needsLogin('로그인이 만료됐어요. 다시 로그인하면 참여한 소모임의 대화를 이어볼 수 있어요.')});
async function start(){
  if(starting)return;starting=true;const run=++generation;view?.dispose();view=null;
  try{
    if(!await client.restore()){if(run===generation)needsLogin();return;}
    const member=await client.status();if(run!==generation)return;
    let memberPersonId=member?.personId;
    if(member?.personStatus!=='ACTIVE'||member?.membershipState!=='ACTIVE'||!UUID.test(memberPersonId||'')){
      const staff=await client.adminRoomAccess().catch(()=>null);if(run!==generation)return;
      if(!isAdminRoomAccess(staff)){state('회원 상태를 확인해 주세요','소모임은 승인된 닥터펫 회원이 이용할 수 있어요. 내 계정에서 가입·승인 상태를 확인해 주세요.',{login:true});return;}
      const scoped=await client.communityRequest('bootstrap');if(run!==generation)return;
      if(!UUID.test(scoped?.personId||''))throw Error('관리자 상담 공간을 확인하지 못했습니다.');memberPersonId=scoped.personId;
    }
    if(typeof client.communityRequest!=='function'||typeof client.communityMembership!=='function')throw Error('소모임 연결을 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.');
    const route=communityRoute(location.href),orgContext=await client.communityMembership('org_context',{}).catch(()=>({organizations:[]}));if(run!==generation)return;
    const result=await mountCommunity({host,client,embedded,navigateRoom:embedded?path=>signalOwnerRoom('navigate',path):undefined,personId:memberPersonId,organizations:Array.isArray(orgContext.organizations)?orgContext.organizations:[],initialOrganizationId:route.organizationId,initialRoomId:route.roomId,fromRoomId:route.fromRoomId,initialView:communityView(location.href),pendingInvite:invitation,
      onInviteConsumed:()=>{invitation=null;try{tabStorage?.removeItem(pendingKey);}catch{}},
      onLogin:needsLogin,onBack:()=>{if(embedded)signalOwnerRoom('home');else location.href='/unified-1225/home/';},isCurrent:()=>run===generation,
    });
    if(run===generation){view=result;if(embedded)signalOwnerRoom('ready');}
    else result.dispose();
  }catch(error){if(run===generation){if((error.status===401 && error.authRequired !== false))needsLogin();else state('연결을 잠시 확인하고 있어요',error.message||'소모임을 불러오지 못했어요. 잠시 후 다시 확인해 주세요.',{retry:true});}}
  finally{starting=false;}
}
window.addEventListener('pagehide',()=>{generation++;view?.dispose();view=null;});
window.addEventListener('pageshow',event=>{if(event.persisted)void start();});
void start();
