import {wantsPilotHomepageEditor,pilotHomepageEditorRoute} from './owner-homepage-entry.mjs?v=20261201-25si-editor';
import {renderAccountRoomCards} from './account-room-cards.mjs?v=20261130-account-ui';
import {createRoomUi} from '../operating-rooms/rooms-ui.mjs?v=20261225-rooms-r2';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {createOnboardingClient,isCanonicalUuid} from './client.mjs?v=20261225-rooms-r2';
import {mountAdminRoomLink} from './admin-room-access.mjs?v=20261120-enterprise-admin-referral';
import {mountMemberReferral} from './member-referral.mjs?v=20261209-signup-referral';
import {selectRoomEntry} from './room-entry-selection.mjs?v=20261122-role-entry';
import {readRoomRoute,readRoomRouteFromSearch,readRememberedRoom,forgetRememberedRoom} from '../operating-rooms/room-history.mjs?v=20261225-rooms';
import {readSessionEntry} from './session-entry.mjs?v=20261125-session-recovery1';
import {communityReturnPath,ownerServiceReturn} from './community-return.mjs?v=20261215-demand';
try {
  const invite=new URLSearchParams(location.hash.slice(1)).get('seminarInvite');
  if(/^[a-f0-9-]{36}$/i.test(invite??'')){
    sessionStorage.setItem('dpSeminarInvite',invite);
    history.replaceState(history.state,'',location.pathname+location.search);
  }
}catch{}

const $=id=>document.getElementById(id),form=$('login-form');
const requestedRole=new URLSearchParams(location.search).get('role')||null;
const role=requestedRole||'HOSPITAL_OWNER';
const labels={HOSPITAL_OWNER:'원장',VET:'수의사',ENTERPRISE_USER:'기업'};
let busy=false,epoch=0,entryCheck=0,roomUi=null,adminAccount=null,memberReferral=null;
let tabStorage;try{tabStorage=sessionStorage;}catch{}
const recovery=document.createElement('section');recovery.className='account-card';recovery.hidden=true;recovery.setAttribute('aria-label','연결 다시 확인');
const recoveryHeading=document.createElement('h2');recoveryHeading.textContent='연결을 다시 확인해 주세요';
const recoveryMessage=document.createElement('p');recoveryMessage.setAttribute('role','status');
const recoveryActions=document.createElement('div');recoveryActions.className='account-actions';
const retry=document.createElement('button');retry.type='button';retry.textContent='연결 다시 확인';retry.addEventListener('click',()=>void resumeSession());
const switchAccount=document.createElement('button');switchAccount.type='button';switchAccount.textContent='다른 계정으로 로그인';switchAccount.addEventListener('click',async()=>{clear();message('');await client.logout();});
recoveryActions.append(retry,switchAccount);recovery.append(recoveryHeading,recoveryMessage,recoveryActions);form.after(recovery);
const message=t=>$('login-status').textContent=t;
const checking=value=>document.body.classList.toggle('session-checking',value);
const entryCopy={heading:$('login-heading').textContent,title:[...$('visual-title').childNodes].map(node=>node.cloneNode(true)),description:[...$('visual-description').childNodes].map(node=>node.cloneNode(true))};
const recoveryStyle=document.createElement('style');recoveryStyle.textContent='body.session-recovering .tabs,body.session-recovering .login-audience-block{display:none!important}body.session-recovering .form-intro{margin-bottom:1rem}';document.head.append(recoveryStyle);
function recoveryPresentation(active){
 document.body.classList.toggle('session-recovering',active);
 for(const node of document.querySelectorAll('.entry-content>.tabs,.entry-content>.login-audience-block'))node.hidden=active;
 $('login-heading').textContent=active?'회원 공간 연결':entryCopy.heading;
 if(active){
  $('visual-title').replaceChildren(document.createTextNode('사용하던 공간으로'),document.createElement('br'),document.createTextNode('이어서 연결할게요.'));
  $('visual-description').textContent='연결을 다시 확인한 뒤 사용하던 동물병원·수의사·기업 공간으로 이어집니다.';
 }else{
  $('visual-title').replaceChildren(...entryCopy.title.map(node=>node.cloneNode(true)));
  $('visual-description').replaceChildren(...entryCopy.description.map(node=>node.cloneNode(true)));
 }
}
function clear(){recoveryPresentation(false);forgetRememberedRoom(tabStorage);recovery.hidden=true;checking(false);memberReferral?.dispose();memberReferral=null;adminAccount?.dispose();adminAccount=null;roomUi?.resetHistory();roomUi?.clear();epoch++;form.reset();form.hidden=false;$('account-result').hidden=true;$('account-rooms').replaceChildren();$('account-state').textContent='';$('account-identity').textContent='';}
const client=createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage:tabStorage,onExpire:()=>{clear();message('로그인이 만료됐습니다. 다시 로그인해 주세요.');}});
roomUi=createRoomUi({client,host:$('operating-room-host'),onClose:text=>{message(text);void adminAccount?.refresh();},onLogout:async()=>{clear();message('로그아웃했습니다.');await client.logout();}});
async function render(s,{record=true}={}){recoveryPresentation(false);recovery.hidden=true;memberReferral?.dispose();memberReferral=null;adminAccount?.dispose();adminAccount=null;if(typeof s?.emailVerified!=='boolean'||!Array.isArray(s.rooms))throw Error('계정 상태를 확인하지 못했습니다.');form.hidden=true;$('account-result').hidden=false;$('account-identity').textContent=client.accountEmail?'로그인 계정 · '+client.accountEmail:'로그인된 계정';const active=s.personStatus==='ACTIVE'&&s.membershipState==='ACTIVE';const communityPath=communityReturnPath(location.search,s);
 let ownerReturn=null;
 if(communityPath){
  ownerReturn=ownerServiceReturn(location.search,s,communityPath,readRoomRoute(history.state)||readRememberedRoom(tabStorage,client.accountId),location.origin);
  if(!ownerReturn){location.replace(communityPath);return;}
  // Consume the return hint so a refresh restores the menu the owner most recently opened.
  history.replaceState(null,'','/unified-1225/login/?'+new URLSearchParams({roomId:ownerReturn.roomId}));
 }
 $('account-state').textContent=active?'승인된 계정입니다.':({SUBMITTED:'가입 신청이 접수되었습니다. 관리자 승인을 기다려 주세요.',REVIEWING:'관리자가 신청 내용을 확인하고 있습니다.',REJECTED:'신청이 승인되지 않았습니다.'}[s.application?.status]||'가입 또는 회원 연결 상태를 확인해 주세요.');if(!active&&['SUBMITTED','REVIEWING'].includes(s.application?.status)&&s.application?.reviewNoticeCode==='LICENSE_REVIEW_REQUIRED')$('account-state').textContent+=' 면허번호가 기존 등록 정보와 중복되었거나 입력 내용 확인이 필요합니다. 닥터펫 운영팀에 문의해 주세요.';const rooms=active?s.rooms.filter(r=>isCanonicalUuid(r?.id)&&typeof r.name==='string'&&['VET_PRIVATE','HOSPITAL_PRIVATE','ENTERPRISE_PRIVATE'].includes(r.room_type)):[];$('account-result').classList.toggle('has-approved-rooms',rooms.length>0);renderAccountRoomCards($('account-rooms'),rooms,roomId=>{adminAccount?.clear();void roomUi.open(roomId);});memberReferral=mountMemberReferral({client,host:$('member-referral-host'),status:s});adminAccount=mountAdminRoomLink({client,host:rooms.length?$('account-admin-entry'):$('account-result').querySelector('.account-actions'),isActive:()=>!$('account-result').hidden&&$('operating-room-host').hidden});$('organization-account-entry')?.remove();if(active&&!rooms.length){const team=document.createElement('a');team.id='organization-account-entry';team.href='/unified-1225/organization/';team.textContent='내 팀·공동운영';team.className='secondary-button';$('account-result').querySelector('.account-actions').append(team);}message(active&&rooms.length===0?'직원·담당자는 내 팀·공동운영에서 소속 업무와 개인 대화 공간을 이용할 수 있습니다. 관리자 계정은 확인된 관리자방을 이용해 주세요.':'');if(wantsPilotHomepageEditor(location.search)){
  const editor=pilotHomepageEditorRoute(s);
  if(!editor){message('25시동물병원 원장 계정으로만 홈페이지를 편집할 수 있어요.');return;}
  adminAccount?.clear();
  checking(true);
  const openingEpoch=epoch;
  try{await roomUi.open(editor.roomId,{page:editor.page,record});}
  finally{if(epoch===openingEpoch)checking(false);}
  return;
 }if(active&&rooms.length){
  const params=new URLSearchParams(location.search),careRoute=params.get('view'),careRoom=({'ezi-care':'cb6813a6-6fed-4e9c-82c5-083455ddb60f','25si-care':'6ebfb454-9b1d-4aa4-84f2-37f187067752'})[careRoute],eziCare=typeof careRoom==='string';
  const entry=selectRoomEntry({rooms,requestedRole:eziCare?'HOSPITAL_OWNER':requestedRole,requestedRoomId:eziCare?careRoom:params.get('roomId'),historyRoute:readRoomRoute(history.state)||readRememberedRoom(tabStorage,client.accountId)});
  if(entry.status==='denied'){message('이 공간의 이용 권한을 확인하지 못했습니다. 본인의 승인된 방을 선택해 주세요.');return;}
  if(entry.status==='unavailable'){message('선택한 회원 유형과 현재 승인된 방이 다릅니다. 아래 내 방 열기를 누르거나 공통 로그인으로 접속해 주세요.');return;}
  if(entry.status==='choose'){message('이용할 승인 공간을 선택해 주세요.');return;}
  if(entry.status==='open'){
    adminAccount?.clear();
    // A confirmed room entry never exposes the account chooser between login and the room.
    checking(true);
    const openingEpoch=epoch;
    try{
     const fromUrl=readRoomRouteFromSearch(location.search);
     const prior=ownerReturn||(entry.resume&&readRoomRoute(history.state))||(fromUrl?.roomId===entry.roomId?fromUrl:null);
     if(prior)await roomUi.open(entry.roomId,{...prior,record:false});
     else await roomUi.open(entry.roomId,{record,page:eziCare?'guardianInbox':params.get('localGroups')==='1'?'groupLocal':'home'});
    }finally{if(epoch===openingEpoch)checking(false);}
  }
}}
function showRecovery(error){
 recoveryPresentation(true);
 memberReferral?.dispose();memberReferral=null;adminAccount?.dispose();adminAccount=null;roomUi.clear();
 form.hidden=true;$('account-result').hidden=true;recovery.hidden=false;
 recoveryMessage.textContent=error?.status===401||error?.status===403?'이 기능의 이용 권한을 다시 확인해 주세요. 현재 로그인은 유지되어 있습니다.':'일시적으로 서버 연결을 확인하지 못했습니다. 연결을 다시 확인하면 사용하던 회원 공간으로 이어집니다.';
 message('');
}
async function resumeSession({record=false}={}){
 const check=++entryCheck,n=++epoch;checking(true);recovery.hidden=true;memberReferral?.dispose();memberReferral=null;adminAccount?.dispose();adminAccount=null;roomUi.clear();form.hidden=true;$('account-result').hidden=true;
 try{
  const result=await readSessionEntry(client,{isCurrent:()=>n===epoch});
  if(n!==epoch||result.state==='stale')return;
  if(result.state==='signed-out'){clear();message('');return;}
  if(result.state==='retry'){showRecovery(result.error);return;}
  await render(result.status,{record});
 }catch(error){if(n===epoch)showRecovery(error);}
 finally{if(check===entryCheck)checking(false);}
}
async function run(fn,{refresh=false}={}){
 if(busy)return;busy=true;const n=epoch;form.querySelector('button').disabled=true;$('refresh-status').disabled=true;
 if(refresh)message('계정 상태를 확인하고 있습니다.');
 try{const s=await fn();if(n===epoch){await render(s,{record:!refresh});if(refresh&&!$('account-result').hidden&&!$('login-status').textContent)message('상태를 확인했습니다. 위에서 현재 상태를 확인해 주세요.');}}
 catch(error){if(n===epoch){if(client.signedIn)showRecovery(error);else message(refresh?'상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.':error.message);}}
 finally{busy=false;form.querySelector('button').disabled=false;$('refresh-status').disabled=false;}
}
form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;run(async()=>{try{await client.login(form.email.value.trim(),form.password.value);}finally{form.password.value='';}return client.status();});});
$('refresh-status').addEventListener('click',()=>run(()=>client.status(),{refresh:true}));$('logout').addEventListener('click',async()=>{clear();message('로그아웃했습니다.');await client.logout();});
checking(true);
try {
 if(!labels[role])message('회원 유형을 선택해 주세요.');
 else{
  $('login-heading').textContent='로그인';$('visual-role').textContent='닥터펫 회원';
  const entryParams = new URLSearchParams(location.search);
  const signupLink = $('signup-link');
  signupLink.href=entryParams.get('fixed')==='1'&&labels[role]?'../signup-review/?role='+encodeURIComponent(role)+'&fixed=1':'../signup-review/?role='+encodeURIComponent(role);
  await resumeSession();
 }
}finally{checking(false);}

// BFCache returns verify Auth and membership before showing private content.
// A temporary failure leaves a retry screen and the prior room route intact.
window.addEventListener('pagehide',event=>{
 if(event.persisted&&client.signedIn){
  checking(true);
 }
});
window.addEventListener('pageshow',event=>{
 if(event.persisted){
  void resumeSession();
 }
});
window.addEventListener('online',()=>{if(!recovery.hidden)void resumeSession();});
