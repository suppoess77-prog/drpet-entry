import {ready,hasAdminAccess,offerwallPolicyAdminRequest,offerwallOverviewAdminRequest}
  from '../access-gate.mjs?v=20261209-overview1';
import {mountTnkPolicyPanel} from './policy-panel.mjs?v=tnk-policy-v1';
import {mountTnkOverviewPanel} from './overview-panel.mjs?v=tnk-overview-v2';

const root=document.getElementById('tnk-policy-panel');
const panel=mountTnkPolicyPanel({root,request:offerwallPolicyAdminRequest});
const overview=mountTnkOverviewPanel({root:document.getElementById('tnk-overview-panel'),request:offerwallOverviewAdminRequest});
let loaded=false;
function syncAccess(){
  if(!hasAdminAccess()){
    loaded=false;
    panel.clear();
    overview.clear();
  }else if(!loaded){
    loaded=true;
    void panel.load();
    void overview.load();
  }
}
window.addEventListener('doctorpet-admin-access',syncAccess);
window.addEventListener('pagehide',()=>{loaded=false;panel.clear();overview.clear();});
void ready.then(syncAccess);
