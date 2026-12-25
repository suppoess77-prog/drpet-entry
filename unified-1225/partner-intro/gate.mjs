import { openPage, failureMessage } from './flow.mjs';

const gate = document.querySelector('#gate');
const note = document.querySelector('#gateMessage');
const surface = document.querySelector('#surface');
const login = document.querySelector('#login');
const entry = location.pathname;
let ended = false, cleanup = null;

function lock(message) {
  if (ended) return;
  ended = true;
  surface.hidden = true;
  try { cleanup?.(); } catch { /* always erase the view */ }
  cleanup = null;
  surface.replaceChildren();
  gate.hidden = false;
  note.textContent = message || '권한을 확인할 수 없어 화면을 닫았습니다.';
  login.hidden = true;
}
function showSignIn() {
  if (ended) return;
  lock(entry === '/unified-1225/partner-intro/review/' ? '대표 계정으로 로그인한 경우에만 열람할 수 있습니다.' : '초대받은 분만 같은 탭에서 로그인 후 접수 가능 여부를 확인할 수 있습니다.');
  login.hidden = false;
}

async function start() {
  if (window.top !== window.self || location.origin !== 'https://drpet.kr' ||
      location.search || location.hash || document.hidden ||
      !['/unified-1225/partner-intro/', '/unified-1225/partner-intro/review/'].includes(entry)) return;
  const [{ OPERATING_ORIGIN, PUBLISHABLE_KEY }, { createOnboardingClient }] =
    await Promise.all([import('/unified-1225/config.mjs'), import('./session.mjs')]);
  if (ended) return;
  const client = createOnboardingClient({
    origin: OPERATING_ORIGIN, publishableKey: PUBLISHABLE_KEY, storage: sessionStorage,
    onExpire: () => lock('로그인이 만료되어 화면을 닫았습니다.'),
  });
  // No request or personal information is rendered before the server grants access.
  const call = async (op, body = {}) => {
    if (ended) throw Error('CLOSED');
    try {
      const result = await client.partnerIntroduction(op, body);
      if (ended) throw Error('CLOSED');
      return result;
    } catch (err) {
      if (err?.authRequired === true) showSignIn();
      else if ([401, 403, 503].includes(err?.status) || err?.identityChanged)
        lock(failureMessage(entry, err));
      throw err;
    }
  };
  const page = await openPage(entry, call);
  if (ended || document.hidden) return;
  if (page.view === 'form') {
    const { mount } = await import('./form.mjs');
    if (ended || document.hidden) return;
    surface.replaceChildren(document.querySelector('#form-template').content.cloneNode(true));
    cleanup = await mount({notice: page.notice, transport: page.send, active: () => !ended});
    if (ended || surface.hidden) return lock();
    gate.hidden = true;
  } else {
    const { review } = await import('./review.mjs');
    if (ended || document.hidden) return;
    await review({call:page.call, first:page.first, surface, gate, lock, expired:() => ended});
  }
}
window.addEventListener('pagehide', () => lock('이 페이지를 다시 열어 주세요.'), {once:true});
window.addEventListener('pageshow', ev => {
  if (ev.persisted && location.origin === 'https://drpet.kr' && !location.search && !location.hash)
    location.reload();
});
function begin() {
  if (document.hidden || ended) return;
  document.removeEventListener('visibilitychange',begin);
  start().catch(err => { if (!ended) lock(failureMessage(entry,err)); });
}
if (document.hidden) document.addEventListener('visibilitychange',begin);
else begin();
