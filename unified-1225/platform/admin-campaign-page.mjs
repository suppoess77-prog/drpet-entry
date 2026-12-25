import {createOnboardingClient} from '../login/client.mjs?v=20261125-session-recovery1';
import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {mountOperatingCampaigns} from './campaign-view.mjs?v=20261225-campaign';
import {PLATFORM_RUNTIME_ENABLED} from './release-policy.mjs?v=20261225-campaign';

const gate=document.getElementById('campaign-access-gate'),status=document.getElementById('campaign-access-status'),content=document.getElementById('campaign-protected-content'),host=document.getElementById('campaign-workspace');
let generation=0,view=null,pending=null,granted=false;
const requireLogin='로그인이 만료됐습니다. 다시 로그인해 주세요.';
const releasePending='캠페인 심사·운영은 준비 중입니다. 기존 관리자 업무는 관리자 홈에서 이용해 주세요.';
function hide(message){generation++;pending=null;granted=false;view?.dispose();view=null;host.replaceChildren();content.hidden=true;gate.hidden=false;status.textContent=message;}
const client=PLATFORM_RUNTIME_ENABLED?createOnboardingClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage:sessionStorage,onExpire:()=>hide(requireLogin)}):null;
async function check({mount=false}={}){
 if(!PLATFORM_RUNTIME_ENABLED){hide(releasePending);return false;}
 if(document.visibilityState==='hidden')return false;if(pending)return pending;
 const run=generation;
 const task=(async()=>{
  try{
   if(!await client.restore()){if(run===generation)hide(requireLogin);return false;}
   const context=await client.platformRequest('campaign.context',{roomId:null});
   if(run!==generation||document.visibilityState==='hidden')return false;
   if(context?.kind!=='admin'||context.canManage!==true){hide('이 계정의 캠페인 관리자 권한을 확인해 주세요.');return false;}
   granted=true;gate.hidden=true;content.hidden=false;
   if(mount||!view){
    view?.dispose();view=null;
    const next=await mountOperatingCampaigns({host,client,room:null,admin:true,isCurrent:()=>granted&&run===generation&&document.visibilityState!=='hidden',onBack:()=>location.assign('/unified-1225/admin/')});
    if(run!==generation||!granted){next.dispose();return false;}view=next;
   }
   return true;
  }catch(error){if(run===generation)hide((error.status===401 && error.authRequired !== false)?requireLogin:error.status===403?'이 계정의 캠페인 관리자 권한을 확인해 주세요.':'캠페인 서버 연결을 준비하고 있습니다. 기존 관리자 업무는 관리자 홈에서 이용해 주세요.');return false;}
 })();pending=task;void task.finally(()=>{if(pending===task)pending=null;});return task;
}
const retry=document.getElementById('campaign-access-retry');
if(PLATFORM_RUNTIME_ENABLED){
 retry?.addEventListener('click',()=>void check({mount:true}));
 window.addEventListener('pagehide',()=>hide('관리자 권한을 다시 확인하고 있습니다.'));
 window.addEventListener('pageshow',event=>{if(event.persisted)void check({mount:true});});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')hide('관리자 권한을 다시 확인하고 있습니다.');else void check({mount:true});});
 setInterval(()=>{if(granted&&document.visibilityState==='visible')void check();},30000);
 void check({mount:true});
}else{
 if(retry){retry.disabled=true;retry.hidden=true;}
 const adminHome=gate.querySelector('a[href="/unified-1225/login/"]');
 if(adminHome){adminHome.href='/unified-1225/admin/';adminHome.textContent='관리자 홈으로';}
 hide(releasePending);
}
