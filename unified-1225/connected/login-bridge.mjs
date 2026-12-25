// /unified-1225/login/ 페이지의 DEV Supabase Auth 다리 (2026-12-26 재작성).
// 이 정적 로그인 폼은 원래 v653 RPC(doctorpet_onboarding06)를 부르는데 DEV에는 그 RPC가 없다.
// 그래서 이 페이지의 로그인 폼을 DEV Auth로 연결하고,
//  - 로그인 / 계정 만들기(회원가입) 성공 시 → 고른 방의 예쁜 시안 미리보기(/preview-clinic/ 등)로 바로 이동
//  - 이미 로그인되어 있으면 → 경로 선택 카드(계정 카드 디자인 그대로)로 방 선택·로그아웃
import {
  isDevOrigin, signIn, signUp, signOut, saveSession, loadSession, clearSession,
  sessionExpired, refreshSession, authErrorMessage,
} from './auth.mjs';

const BRIDGE_CSS = '/unified-1225/connected/login-bridge.css?v=20261226-b';
const ROOM_KEY = 'dp.preview.room.v1';
const AUTH_ROOMS = [
  { key: 'clinic', label: '동물병원방', desc: '원장님 전용', href: '/preview-clinic/' },
  { key: 'vet', label: '수의사방', desc: '수의사 전용', href: '/preview-vet/' },
  { key: 'enterprise', label: '기업방', desc: '반려산업 기업 전용', href: '/preview-enterprise/' },
  { key: 'admin', label: '관리자방', desc: '대표 전용 운영', href: '/preview-admin/' },
];
const VALID_ROOMS = new Set(AUTH_ROOMS.map(r => r.key));

const form = document.getElementById('login-form');
const statusEl = document.getElementById('login-status');
const tabs = document.querySelector('.entry-content > .tabs');
const loginTab = tabs ? tabs.querySelector('button') : null;
const signupLink = document.getElementById('signup-link');
const audienceBlock = document.querySelector('.login-audience-block');
const audience = audienceBlock ? audienceBlock.querySelector('.login-audience') : document.querySelector('.login-audience');
const accountResult = document.getElementById('account-result');
const accountTitle = document.getElementById('account-title');
const accountIdentity = document.getElementById('account-identity');
const accountState = document.getElementById('account-state');
const accountRooms = document.getElementById('account-rooms');
const refreshBtn = document.getElementById('refresh-status');
const logoutBtn = document.getElementById('logout');
const passwordHelp = document.getElementById('password-help');

let mode = 'login';
let selectedRoom = readRoom();
let busy = false;
let currentSession = null;
let confirmLabel = null;
let signupNote = null;

function readRoom() {
  try {
    const q = new URLSearchParams(location.search).get('room');
    if (VALID_ROOMS.has(q)) return q;
  } catch (e) {}
  try {
    const s = localStorage.getItem(ROOM_KEY);
    if (VALID_ROOMS.has(s)) return s;
  } catch (e) {}
  return 'clinic';
}

function roomByKey(key) {
  return AUTH_ROOMS.find(r => r.key === key) || AUTH_ROOMS[0];
}

function rememberRoom(key) {
  try { localStorage.setItem(ROOM_KEY, key); } catch (e) {}
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text || '';
}

function injectCss() {
  if (document.querySelector('link[data-dp-login-bridge-css]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = BRIDGE_CSS;
  link.setAttribute('data-dp-login-bridge-css', '');
  document.head.append(link);
}

// 1) 들어갈 방 선택 단추 (기존 '공통 로그인' 알약 자리)
function buildRoomPicker() {
  if (!audience) return;
  const block = audience.closest('.login-audience-block') || audienceBlock;
  const label = block ? block.querySelector('.login-common-label') : null;
  if (label) label.textContent = '들어갈 방 선택';
  audience.classList.add('dp-roompick');
  audience.setAttribute('role', 'group');
  audience.setAttribute('aria-label', '들어갈 방 선택');
  audience.replaceChildren();
  AUTH_ROOMS.forEach(r => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.dpRoom = r.key;
    b.textContent = r.label;
    b.setAttribute('aria-pressed', r.key === selectedRoom ? 'true' : 'false');
    b.addEventListener('click', () => {
      selectedRoom = r.key;
      rememberRoom(r.key);
      syncRoomButtons();
      try { history.replaceState(history.state, '', location.pathname + '?room=' + r.key); } catch (e) {}
    });
    audience.append(b);
  });
  if (block && !block.querySelector('.login-audience-note')) {
    const note = document.createElement('p');
    note.className = 'login-audience-note';
    note.textContent = '로그인하거나 계정을 만들면 고른 방의 시안 화면으로 바로 이동합니다.';
    block.append(note);
  }
}

function syncRoomButtons() {
  if (!audience) return;
  audience.querySelectorAll('button[data-dp-room]').forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.dpRoom === selectedRoom ? 'true' : 'false');
  });
}

// 2) 계정 만들기(회원가입) 입력칸 — 비밀번호 확인
function buildConfirmField() {
  if (confirmLabel || !form) return;
  const pw = form.querySelector('input[name=password]');
  const pwLabel = pw ? pw.closest('label') : null;
  if (!pwLabel) return;
  confirmLabel = document.createElement('label');
  confirmLabel.id = 'dp-password-confirm';
  confirmLabel.hidden = true;
  confirmLabel.innerHTML = '비밀번호 확인<input name="password2" type="password" autocomplete="new-password" maxlength="1024">';
  pwLabel.after(confirmLabel);
  signupNote = document.createElement('p');
  signupNote.id = 'dp-signup-note';
  signupNote.hidden = true;
  signupNote.style.cssText = 'margin:0;font-size:12.5px;color:#55617a;line-height:1.5';
  signupNote.textContent = '이메일과 비밀번호(8자 이상)로 계정을 만들면 바로 로그인됩니다.';
  form.append(signupNote);
}

function setMode(next) {
  mode = next === 'signup' ? 'signup' : 'login';
  document.body.classList.toggle('dp-mode-signup', mode === 'signup');
  const isSignup = mode === 'signup';
  if (loginTab) loginTab.setAttribute('aria-pressed', isSignup ? 'false' : 'true');
  if (signupLink) {
    signupLink.classList.toggle('is-active', isSignup);
    if (isSignup) signupLink.setAttribute('aria-current', 'true'); else signupLink.removeAttribute('aria-current');
  }
  const heading = document.getElementById('login-heading');
  if (heading) heading.textContent = isSignup ? '계정 만들기' : '로그인';
  if (confirmLabel) confirmLabel.hidden = !isSignup;
  const pw2 = form ? form.querySelector('input[name=password2]') : null;
  if (pw2) {
    pw2.required = isSignup;
    pw2.disabled = !isSignup;
    if (!isSignup) pw2.value = '';
  }
  if (signupNote) signupNote.hidden = !isSignup;
  const submit = form ? form.querySelector('button[type=submit]') : null;
  if (submit && !busy) submit.textContent = isSignup ? '계정 만들기' : '로그인';
  if (passwordHelp) passwordHelp.hidden = false;
  setStatus('');
}

// 3) 이미 로그인 상태 카드
function showAccount(session) {
  currentSession = session;
  document.body.classList.add('dp-bridge-in');
  if (tabs) tabs.hidden = true;
  if (audienceBlock) audienceBlock.hidden = true;
  if (form) form.hidden = true;
  if (passwordHelp) passwordHelp.hidden = true;
  if (!accountResult) return;
  accountResult.hidden = false;
  accountResult.classList.add('dp-in');
  const email = (session && session.user && session.user.email) ? String(session.user.email) : '로그인된 계정';
  if (accountTitle) accountTitle.textContent = '어느 방으로 들어갈까요?';
  if (accountIdentity) accountIdentity.textContent = '로그인 계정 · ' + email;
  if (accountState) accountState.textContent = '이미 로그인되어 있습니다. 들어갈 방을 고르면 그 방의 시안 화면이 바로 열립니다.';
  if (accountRooms) {
    accountRooms.replaceChildren();
    AUTH_ROOMS.forEach(r => {
      const li = document.createElement('li');
      li.className = 'account-room';
      const copy = document.createElement('div');
      copy.className = 'account-room-copy';
      const kind = document.createElement('span');
      kind.className = 'account-room-kind';
      kind.textContent = r.label;
      const name = document.createElement('span');
      name.className = 'account-room-name';
      name.textContent = r.desc + ' · 시안 미리보기';
      copy.append(kind, name);
      const open = document.createElement('a');
      open.className = 'account-room-open';
      open.href = r.href;
      open.textContent = '열기';
      li.append(copy, open);
      accountRooms.append(li);
    });
  }
  if (refreshBtn) refreshBtn.hidden = true;
  if (logoutBtn) logoutBtn.hidden = false;
  if (statusEl) statusEl.textContent = '';
}

function showAuth() {
  currentSession = null;
  document.body.classList.remove('dp-bridge-in');
  if (accountResult) { accountResult.hidden = true; accountResult.classList.remove('dp-in'); }
  if (tabs) tabs.hidden = false;
  if (audienceBlock) audienceBlock.hidden = false;
  if (form) form.hidden = false;
  setMode(mode);
}

// 4) 세션 확인 — 만료 시 refresh token으로 갱신
async function resolveSession() {
  let session = loadSession();
  if (!session) return null;
  if (sessionExpired(session)) {
    if (!session.refresh_token) { clearSession(); return null; }
    try {
      session = await refreshSession(session);
      saveSession(session);
    } catch (e) { clearSession(); return null; }
  }
  return session;
}

async function refreshState() {
  const session = await resolveSession();
  if (session) showAccount(session); else showAuth();
}

async function doLogout() {
  const session = currentSession || loadSession();
  if (logoutBtn) logoutBtn.disabled = true;
  try { if (session) await signOut(session); } catch (e) {}
  clearSession();
  location.reload();
}

function goRoom(key) {
  const room = roomByKey(key);
  rememberRoom(room.key);
  setStatus(room.label + '으로 이동합니다…');
  location.href = room.href;
}

// 5) 이벤트 — 기존 login.mjs 핸들러보다 먼저(capture) 가로챈다
function bindEvents() {
  document.addEventListener('submit', ev => {
    if (!form || ev.target !== form) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (busy) return;
    const email = String(form.email.value || '').trim();
    const password = String(form.password.value || '');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setStatus('이메일 주소를 확인해 주세요.'); return; }
    if (!password) { setStatus('비밀번호를 입력해 주세요.'); return; }
    if (mode === 'signup') {
      const pw2 = form.querySelector('input[name=password2]');
      if (password.length < 8) { setStatus('비밀번호는 8자 이상으로 입력해 주세요.'); return; }
      if (!pw2 || String(pw2.value || '') !== password) { setStatus('비밀번호 확인이 서로 다릅니다.'); return; }
    }
    busy = true;
    const submit = form.querySelector('button[type=submit]');
    if (submit) submit.disabled = true;
    setStatus(mode === 'signup' ? '계정을 만드는 중…' : 'DEV Auth에 로그인하는 중…');
    const run = mode === 'signup' ? signUp(email, password) : signIn(email, password);
    run.then(session => {
      saveSession(session);
      try { form.password.value = ''; } catch (e) {}
      const pw2 = form.querySelector('input[name=password2]');
      if (pw2) pw2.value = '';
      goRoom(selectedRoom);
    }).catch(err => {
      busy = false;
      if (submit) submit.disabled = false;
      setStatus(authErrorMessage(err));
    });
  }, true);

  if (signupLink) {
    signupLink.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (document.body.classList.contains('dp-bridge-in')) return;
      setMode('signup');
      if (loginTab) loginTab.focus();
    }, true);
  }
  if (loginTab) {
    loginTab.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (document.body.classList.contains('dp-bridge-in')) return;
      setMode('login');
    }, true);
  }
  if (logoutBtn) {
    logoutBtn.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      doLogout();
    }, true);
  }
  // BFCache로 돌아오면 기본 login.mjs가 다시 세션 확인을 돌리므로, 우리 상태로 새로 그린다.
  window.addEventListener('pageshow', ev => { if (ev.persisted) location.reload(); });
  window.addEventListener('storage', ev => {
    if (ev.key === 'dp.unified.connected.session.v1') location.reload();
  });
}

// 6) 기본 login.mjs의 초기 세션 확인(session-checking)이 끝난 뒤 화면을 넘겨받는다.
function waitForBase() {
  return new Promise(resolve => {
    if (!document.body.classList.contains('session-checking')) { resolve(); return; }
    let done = false;
    const finish = () => { if (done) return; done = true; obs.disconnect(); resolve(); };
    const obs = new MutationObserver(() => {
      if (!document.body.classList.contains('session-checking')) finish();
    });
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    setTimeout(finish, 2500);
  });
}

function clearBaseRecovery() {
  document.body.classList.remove('session-checking', 'session-recovering');
  document.querySelectorAll('section.account-card[aria-label="연결 다시 확인"]').forEach(el => { el.hidden = true; });
  const heading = document.getElementById('login-heading');
  if (heading) heading.textContent = '로그인';
  const role = document.getElementById('visual-role');
  if (role) role.textContent = '닥터펫 회원';
  if (audienceBlock) audienceBlock.hidden = false;
  if (tabs) tabs.hidden = false;
}

function start() {
  if (!isDevOrigin) {
    setStatus('DEV Auth 주소가 아니어서 연동 로그인을 막았습니다.');
    return;
  }
  injectCss();
  buildRoomPicker();
  buildConfirmField();
  bindEvents();
  waitForBase().then(async () => {
    clearBaseRecovery();
    await refreshState();
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
