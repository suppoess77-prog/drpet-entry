import {mountClinicParticipation} from './clinic-participation.mjs?v=1';
import {mountSeminarLaunch} from '../operating-rooms/seminar-launch-pane.mjs?v=20261225-rooms';
import {BUSINESS_ADMIN_OPERATIONS} from '../login/business-contract.mjs?v=20261124-expansion1';
import {NETWORK_ADMIN_OPERATIONS} from '../login/network-workspace-contract.mjs?v=20261124-workspace2';
import {mountAdminEnterpriseInquiries} from './enterprise-inquiries.mjs?v=20261120-inquiry-scoped';
import { OPERATING_ORIGIN, PUBLISHABLE_KEY } from '../config.mjs';
import { createOnboardingClient } from '../login/client.mjs?v=20261216-participation';
import { isAdminRoomAccess } from '../login/admin-room-access.mjs?v=20261120-admin-room-v1';

// The existing tab session authenticates; only the existing server reviewer
// authorizes. Neither a stored role nor a menu link grants administrative access.
const content = document.getElementById('admin-protected-content');
const gate = document.getElementById('admin-access-gate');
const status = document.getElementById('admin-access-status');
const inlineAccess = gate?.hasAttribute('data-inline-admin-access') === true;
let granted = false;
let generation = 0;
let pending = null;
let expiryHandler = () => {};
let suspended = false;

function hide(message) {
  if (content) content.hidden = true;
  if (gate) gate.hidden = false;
  if (status) status.textContent = message;
}

function setGranted(value) {
  const changed = granted !== value;
  granted = value;
  if (content) content.hidden = !value;
  if (gate) gate.hidden = value;
  if (changed) window.dispatchEvent(new CustomEvent('doctorpet-admin-access', { detail: { allowed: value } }));
}

export function clearAdminAccess(message = '관리자 권한을 다시 확인해 주세요.') {
  generation++;
  pending = null;
  setGranted(false);
  hide(message);
}

const client = createOnboardingClient({
  origin: OPERATING_ORIGIN, publishableKey: PUBLISHABLE_KEY, storage: sessionStorage,
  onExpire: () => { clearAdminAccess('로그인이 만료됐습니다. 다시 로그인해 주세요.'); expiryHandler(); },
});

export function ensureAdminAccess({ conceal = false } = {}) {
  if (suspended || document.visibilityState === 'hidden') return Promise.resolve(false);
  if (conceal && !granted && !inlineAccess) hide('관리자 권한을 확인하고 있습니다.');
  if (inlineAccess && !granted && gate) gate.hidden = true;
  if (pending) return pending;
  const current = generation;
  const task = (async () => {
    try {
      if (!await client.restore()) {
        if (current === generation) clearAdminAccess('관리자 계정으로 로그인해 주세요.');
        return false;
      }
      const result = await client.adminRoomAccess();
      if (current !== generation || suspended || document.visibilityState === 'hidden') return false;
      if (!client.signedIn || !isAdminRoomAccess(result)) {
        clearAdminAccess('이 계정에는 가입심사 관리자 권한이 없습니다.');
        return false;
      }
      setGranted(true);
      return true;
    } catch {
      if (current === generation) clearAdminAccess('관리자 권한을 확인하지 못했습니다. 다시 로그인하거나 잠시 후 재확인해 주세요.');
      return false;
    }
  })();
  pending = task;
  void task.finally(() => { if (pending === task) pending = null; });
  return task;
}

export const hasAdminAccess = () => granted && !suspended && document.visibilityState !== 'hidden';

// Commercial permissions reuse the same production reviewer, and the RPC checks
// that reviewer again for every command. Display state never grants authority.
export async function adminCareQualityRequest(clinic, {signal} = {}) {
  if(!await ensureAdminAccess())throw new Error('관리자 권한을 확인해 주세요.');
  const current=generation;
  const data=await client.adminCareQuality(clinic,{signal});
  if(current!==generation||!hasAdminAccess()||signal?.aborted)throw new Error('관리자 화면이 변경되었습니다.');
  return data;
}
export async function adminOperatingRosterExport(kind) {
 if(!await ensureAdminAccess())throw new Error('관리자 권한을 확인해 주세요.');
 const run=generation,response=await client.adminOperatingRosterExport(kind);
 if(run!==generation||!hasAdminAccess())throw new Error('관리자 화면이 변경되었습니다.');
 return response;
}
export async function offerwallPolicyAdminRequest(method,body) {
  if(!['GET','POST'].includes(method)||(method==='GET'&&body!==undefined))throw new Error('설정 요청을 확인해 주세요.');
  if(!await ensureAdminAccess())throw Object.assign(new Error('관리자 계정으로 로그인해 주세요.'),{status:403});
  const current=generation;
  try{
    const result=await client.featureRequest('offerwallPolicy','/functions/v1/offerwall-policy-admin/tnk',{
      method,...(body===undefined?{}:{body}),
    });
    if(current!==generation||!hasAdminAccess())throw Object.assign(new Error('관리자 화면이 변경되었습니다.'),{status:403});
    return result;
  }catch(error){
    if(current===generation&&[401,403].includes(error.status))clearAdminAccess('관리자 계정과 인증 상태를 확인해 주세요.');
    throw error;
  }
}


export async function offerwallOverviewAdminRequest() {
  if(!await ensureAdminAccess())throw Object.assign(new Error('관리자 계정으로 로그인해 주세요.'),{status:403});
  const current=generation;
  try{
    const result=await client.featureRequest('offerwallOverview','/functions/v1/offerwall-policy-admin/tnk/overview',{method:'GET'});
    if(current!==generation||!hasAdminAccess())throw Object.assign(new Error('관리자 화면이 변경되었습니다.'),{status:403});
    return result;
  }catch(error){
    if(current===generation&&[401,403].includes(error.status))clearAdminAccess('관리자 계정과 인증 상태를 확인해 주세요.');
    throw error;
  }
}

export async function communityAdminRequest(operation, payload = {}) {
  if (![...BUSINESS_ADMIN_OPERATIONS,...NETWORK_ADMIN_OPERATIONS,'admin_commercial_overview','decide_commercial','grant_commercial','revoke_commercial','admin_community_overview','admin_group_roster','admin_service_list','admin_service_detail','admin_service_reply','admin_service_update','admin_revenue_record','admin_revenue_void'].includes(operation)) throw new Error('관리자 요청을 확인해 주세요.');
  if (!await ensureAdminAccess()) throw Object.assign(new Error('관리자 계정으로 로그인해 주세요.'),{status:403});
  const current = generation;
  try {
    const result = await client.communityMembership(operation, payload);
    if (current !== generation || !hasAdminAccess()) throw Object.assign(new Error('화면 상태가 바뀌었습니다. 다시 확인해 주세요.'),{status:403,code:'ADMIN_VIEW_CHANGED'});
    return result;
  } catch(error) {
    if (current === generation && [401,403].includes(error.status)) clearAdminAccess('관리자 권한을 다시 확인해 주세요.');
    throw error;
  }
}

export async function communityAdminAnalyticsRequest(payload={}) {
  if(!await ensureAdminAccess())throw Object.assign(new Error('관리자 계정으로 로그인해 주세요.'),{status:403});
  const current=generation;
  try{const result=await client.communityRequest('analytics',payload);if(current!==generation||!hasAdminAccess())throw Object.assign(new Error('화면 상태가 바뀌었습니다. 다시 확인해 주세요.'),{status:403,code:'ADMIN_VIEW_CHANGED'});return result;}
  catch(error){if(current===generation&&[401,403].includes(error.status))clearAdminAccess('관리자 권한을 다시 확인해 주세요.');throw error;}
}

// Case attachments are still authorized against the exact current case share.
// Administrative page access never grants a whole member or enterprise library.
export async function communityAdminMediaRequest(operation,payload={},options={}) {
  if(operation!=='workspace_media_download')throw new Error('관리자 자료 요청을 확인해 주세요.');
  if(!await ensureAdminAccess())throw Object.assign(new Error('관리자 계정으로 로그인해 주세요.'),{status:403});
  const current=generation;
  const result=await client.communityRequest(operation,payload,options);
  if(current!==generation||!hasAdminAccess())throw Object.assign(new Error('화면 상태가 바뀌었습니다. 다시 확인해 주세요.'),{status:403,code:'ADMIN_VIEW_CHANGED'});
  return result;
}

// Adapter for the existing onboarding review UI. Requests still use the original
// queue/review operations and each operation's own server-side reviewer check.
export const reviewClient = {
  get loggedIn() { return client.signedIn && hasAdminAccess(); },
  async request(path, { method, body } = {}) {
    if (path !== '/rest/v1/rpc/doctorpet_onboarding06' || method !== 'POST' ||
        !body || !['queue', 'review'].includes(body.p_operation)) throw new Error('관리자 요청 경로를 확인해 주세요.');
    if (!await ensureAdminAccess()) {
      const error = new Error('가입심사 관리자 권한을 확인해 주세요.'); error.status = 403; throw error;
    }
    const current = generation;
    try {
      const result = body.p_operation === 'queue'
        ? await client.adminReviewQueue() : await client.adminReviewApplication(body.p_payload);
      if (current !== generation || !hasAdminAccess()) {
        const error = new Error('화면 상태가 변경되었습니다. 결과를 다시 확인해 주세요.'); error.status = 403; error.code = 'ADMIN_VIEW_CHANGED'; throw error;
      }
      return result;
    } catch (error) {
      // A request from an earlier page/session must not revoke a newer grant.
      if (current === generation && (error.status === 401 || error.status === 403)) clearAdminAccess('이 계정의 관리자 권한을 다시 확인해 주세요.');
      throw error;
    }
  },
  // Sign-in remains at the existing /login/; this adapter never accepts secrets.
  async login() { throw new Error('닥터펫 로그인 화면에서 관리자 계정으로 로그인해 주세요.'); },
  setExpiryHandler(handler) { expiryHandler = handler; },
  logout() { clearAdminAccess('로그아웃했습니다.'); return client.logout(); },
};

document.getElementById('admin-access-retry')?.addEventListener('click', () => void ensureAdminAccess({ conceal: true }));
document.addEventListener('click', async event => {
  const anchor = event.target.closest?.('a[href]');
  if (!anchor || !content?.contains(anchor)) return;
  const destination = new URL(anchor.href, location.href);
  if (destination.origin !== location.origin || !destination.pathname.startsWith('/unified-1225/admin/')) return;
  if (inlineAccess && destination.pathname === location.pathname) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (await ensureAdminAccess()) location.assign(destination.href);
}, true);
const resume = () => { suspended = false; void ensureAdminAccess({ conceal: true }); };
window.addEventListener('pagehide', () => { suspended = true; clearAdminAccess(); });
window.addEventListener('pageshow', resume);
window.addEventListener('focus', () => { if (!suspended) void ensureAdminAccess({ conceal: true }); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { suspended = true; clearAdminAccess(); }
  else resume();
});
// Bound the display's revocation delay while a visible idle page remains open.
// This is not the API authorization boundary: the server checks each operation.
setInterval(() => { if (!suspended && document.visibilityState !== 'hidden') void ensureAdminAccess(); }, 30000);

export const ready = ensureAdminAccess({ conceal: true });
const companyInbox=document.getElementById('admin-enterprise-inbox');
if(companyInbox) mountAdminEnterpriseInquiries(companyInbox,{hasAdminAccess,client:{
 enterpriseInquiryAssignedRooms:async()=>{if(!await ensureAdminAccess())throw Error('admin');return client.enterpriseInquiryAssignedRooms();},
 adminEnterpriseInquiryList:async roomId=>{if(!await ensureAdminAccess())throw Error('admin');return client.adminEnterpriseInquiryList(roomId);}
}});

const rewardButton = document.querySelector('#admin-reward-refresh');
const rewardSummary = document.querySelector('#admin-reward-summary');
if (rewardButton && rewardSummary) {
  window.addEventListener('doctorpet-admin-access', () => { rewardSummary.textContent = ''; });
  rewardButton.addEventListener('click', async () => {
    if (!await ensureAdminAccess()) return;
    const run = generation;
    rewardButton.disabled = true;
    try {
      const {records,points} = await client.adminOfferwallSummary();
      if (![records,points].every(v => Number.isSafeInteger(v) && v >= 0)) throw Error();
      if (run === generation && hasAdminAccess()) rewardSummary.textContent = records+'건 · '+points+'포인트';
    } catch {
      if (run === generation && hasAdminAccess()) rewardSummary.textContent = '적립 내역을 조회하지 못했습니다.';
    } finally { rewardButton.disabled = false; }
  });
}


const seminarHost=document.getElementById('admin-seminar-launch');
const seminarOpen=document.getElementById('admin-seminar-open');
if(seminarOpen&&seminarHost){
 let panel=null;
 seminarOpen.addEventListener('click',async()=>{
  if(!await ensureAdminAccess()||panel)return;
  panel=mountSeminarLaunch({host:seminarHost,client,admin:true,isCurrent:hasAdminAccess});
 });
 window.addEventListener('doctorpet-admin-access',e=>{if(!e.detail.allowed){panel?.dispose();panel=null;}});
}

const participationOpen=document.getElementById('admin-participation-open');
const participationHost=document.getElementById('admin-participation-content');
if(participationOpen&&participationHost){
 let panel=null;
 participationOpen.addEventListener('click',async()=>{
  if(!await ensureAdminAccess())return;
  if(panel){panel.dispose();panel=null;participationOpen.setAttribute('aria-expanded','false');return;}
  panel=mountClinicParticipation({host:participationHost,fetchData:client.seminarParticipation,isCurrent:hasAdminAccess});
  participationOpen.setAttribute('aria-expanded','true');
 });
 window.addEventListener('doctorpet-admin-access',e=>{if(!e.detail.allowed){panel?.dispose();panel=null;participationOpen.setAttribute('aria-expanded','false');}});
}
