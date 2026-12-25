import {OPERATING_ORIGIN,PUBLISHABLE_KEY} from '../config.mjs';
import {createOnboardingClient} from '../login/client.mjs?v=20261209-operating-performance-1';
import {mountOperatingMemberPane,operatingOfferwallLoginPath,operatingOfferwallSignupPath} from './member-pane.mjs?v=member-credit-status-1';
import {mountOperatingMemberWithPerformance} from './performance/points-v1/public-ui/member-pane.mjs?v=points-v1';
import {createQuickStartClient} from './quick-start/device.mjs?v=1';

const root = document.getElementById('operating-offerwall-member');
const quickRoot = document.getElementById('quick-offerwall-member');
const catalog = document.getElementById('tnk-catalog');
const catalogMember = catalog.querySelector('[data-catalog-member]');
const partnersEntry = document.querySelector('[data-partners-entry]');
let storage, quick, quickRequest, viewGeneration = 0;
try { storage = window.sessionStorage; } catch {}
try { quick = createQuickStartClient({origin:OPERATING_ORIGIN,publishableKey:PUBLISHABLE_KEY,storage:window.localStorage}); } catch {}
const client = createOnboardingClient({
  origin:OPERATING_ORIGIN, publishableKey:PUBLISHABLE_KEY, storage,
  onExpire:()=>{void reload();},
});
const pane = mountOperatingMemberWithPerformance({mountMemberPane:mountOperatingMemberPane,root,client,request:client.operatingOfferwallRequest});
root.querySelector('[data-dashboard-panel="points"]').append(root.querySelector('[data-operating-performance]'));

function setPartnersEntry(anchor, label) {
  partnersEntry.href = anchor;
  partnersEntry.textContent = label;
}

function clearQuick() {
  quickRequest?.abort();
  if (quickRoot) quickRoot.hidden=true;
  root.hidden=false;
  catalogMember.href='#operating-offerwall-member';
  setPartnersEntry('#operating-offerwall-member','가입·로그인');
}

async function showQuick(generation) {
  if (!quick || !quickRoot || client.signedIn) return;
  // Let the member pane validate and carry the invitation from this visit.
  if (new URL(window.location.href).searchParams.has('ref')) return;
  const request = new AbortController();
  quickRequest=request;
  try {
    const value = await quick.read({signal:request.signal});
    if (!value || request.signal.aborted || generation!==viewGeneration || client.signedIn) return;
    quickRoot.querySelector('[data-quick-confirm]').href=operatingOfferwallSignupPath(value.ref,null,'tnk');
    quickRoot.querySelector('[data-quick-signin]').href=operatingOfferwallLoginPath(value.ref,'tnk');
    quickRoot.querySelector('[data-quick-referral]').hidden=!value.ref;
    catalog.before(quickRoot);
    root.hidden=true;
    quickRoot.hidden=false;
    catalogMember.href='#quick-offerwall-member';
    setPartnersEntry('#quick-offerwall-member','계정 연결하기');
  } catch { /* Standard member entry is available when device lookup fails. */ }
}

async function reload() {
  const generation=++viewGeneration;
  clearQuick();
  pane.clear();
  try { await client.restore(); }
  catch {
    if (generation===viewGeneration) root.querySelector('[role="status"]').textContent='로그인 상태를 확인하지 못했습니다. 페이지를 다시 열어 주세요.';
    return;
  }
  if (generation===viewGeneration) {
    if (client.signedIn && client.accountId) {
      catalog.before(root);
      setPartnersEntry('#referral-title','내 추천 현황 보기');
    } else {
      catalog.after(quickRoot,root);
    }
    await pane.load();
    if (generation===viewGeneration) await showQuick(generation);
    if (generation===viewGeneration && !client.signedIn && window.location.hash==='#tnk-member-activity') {
      const entry=quickRoot?.hidden===false ? quickRoot : root;
      entry.focus({preventScroll:true});
      entry.scrollIntoView?.({block:'start'});
    }
  }
}
window.addEventListener('pagehide',()=>{viewGeneration++;clearQuick();pane.clear();});
window.addEventListener('pageshow',event=>{if(event.persisted)void reload();});
void reload();
