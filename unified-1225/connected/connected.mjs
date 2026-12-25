// 닥터펫 통일 미리보기 · 로그인·데이터 연동 화면 (2026-12-25).
// 실제로 동작하는 것: DEV Supabase Auth 로그인·가입·로그아웃·세션 갱신·내 정보(DEV Auth 데이터).
// 정적 페이지에서 멈추는 것: 각 방(원장·수의사·기업·관리자)의 목록은 room-service(Node) + DEV dr_rooms 스키마가
// 필요해 지금은 연결 상태(실측 HTTP 응답)만 보여 주고 목록은 0건 안내로 멈춘다.
import { ROOMS } from './menus.mjs';
import {
  AUTH_ORIGIN, PUBLISHABLE, isDevOrigin, EXPECTED_DEV_ORIGIN,
  signIn, signUp, refreshSession, getUser, signOut,
  loadSession, saveSession, clearSession, sessionExpired, authErrorMessage,
} from './auth.mjs';

const app = document.getElementById('app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kst = iso => {
  if (!iso) return '—';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? String(iso) : d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });
};
const kstSec = sec => (sec ? kst(new Date(sec * 1000).toISOString()) : '—');
const hostLabel = (() => { try { return new URL(AUTH_ORIGIN).hostname; } catch (e) { return AUTH_ORIGIN; } })();
const prodHost = (window.__dpUnifiedPreviewPolicy && window.__dpUnifiedPreviewPolicy.prodHost) || '';

const state = {
  view: 'boot',
  authMode: 'login',
  session: null,
  user: null,
  room: ROOMS[0].role,
  menu: ROOMS[0].groups[0].items[0].id,
  notice: '',
  accountNote: '',
  busy: false,
  diag: null,
  diagRunning: false,
  roomProbe: {},
};

const roomOf = role => ROOMS.find(r => r.role === role) || ROOMS[0];
const menuItem = (room, id) => {
  for (const g of room.groups) for (const i of g.items) if (i.id === id) return i;
  return room.groups[0].items[0];
};

/* ─────────── probes ─────────── */
async function probeFetch(url, opts = {}) {
  const headers = Object.assign({
    apikey: PUBLISHABLE,
    Authorization: 'Bearer ' + (state.session ? state.session.access_token : PUBLISHABLE),
  }, opts.headers || {});
  let res;
  try {
    res = await fetch(url, { method: opts.method || 'GET', headers, cache: 'no-store' });
  } catch (err) {
    return { ok: false, status: 0, code: 'NETWORK', message: String((err && err.message) || err) };
  }
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  const code = data && (data.code || data.error_code || data.reason) ? String(data.code || data.error_code || data.reason) : '';
  const message = data && (data.message || data.msg || data.hint) ? String(data.message || data.msg || data.hint) : '';
  return { ok: res.ok, status: res.status, code, message };
}

function probeBadge(p) {
  if (!p || p.pending) return '<span class="c-pill c-mut">점검 중…</span>';
  const label = p.status ? 'HTTP ' + p.status : '요청 실패';
  return `<span class="c-pill ${p.ok ? 'c-ok' : 'c-bad'}">${esc(label)}${p.code ? ' · ' + esc(p.code) : ''}</span>`;
}

function probeNote(p) {
  if (!p || p.pending || !p.message) return '';
  return `<div class="c-probemsg">${esc(p.message)}</div>`;
}

async function probeCurrentMenu() {
  const room = roomOf(state.room);
  const item = menuItem(room, state.menu);
  const key = room.role + ':' + item.id;
  state.roomProbe[key] = { pending: true };
  updateMenuPanel();
  const [roomApi, drRooms] = await Promise.all([
    probeFetch('/api/rooms/' + encodeURIComponent(item.id) + '?q='),
    probeFetch(AUTH_ORIGIN + '/rest/v1/members?select=id&limit=1', { headers: { 'Accept-Profile': 'dr_rooms' } }),
  ]);
  state.roomProbe[key] = { roomApi, drRooms };
  if (state.room === room.role && state.menu === item.id) updateMenuPanel();
}

async function runDiagnostics() {
  if (state.diagRunning) return;
  state.diagRunning = true;
  if (state.diag === null) state.diag = { pending: true };
  updateDiag();
  const rows = await Promise.all([
    probeFetch(AUTH_ORIGIN + '/auth/v1/user').then(r => ({ label: 'DEV Auth · 내 정보', req: 'GET /auth/v1/user', note: '로그인한 내 계정(이메일·가입일 등)', r })),
    probeFetch(AUTH_ORIGIN + '/rest/v1/members?select=id&limit=1', { headers: { 'Accept-Profile': 'dr_rooms' } }).then(r => ({ label: 'DEV DB · dr_rooms 스키마', req: 'GET /rest/v1/members (Accept-Profile: dr_rooms)', note: '방·회원·게시글 원장(room-service 데이터)', r })),
    probeFetch(AUTH_ORIGIN + '/rest/v1/hospitals?select=id&limit=1').then(r => ({ label: 'DEV DB · public.hospitals', req: 'GET /rest/v1/hospitals?select=id&limit=1', note: '기존 병원 공개 데이터(있으면 목록에 쓸 수 있음)', r })),
    probeFetch(AUTH_ORIGIN + '/rest/v1/rpc/doctorpet_onboarding06').then(r => ({ label: 'DEV RPC · doctorpet_onboarding06', req: 'GET /rest/v1/rpc/doctorpet_onboarding06', note: '기존 94페이지 로그인·계정 상태 RPC', r })),
    probeFetch('/api/me', { headers: { Accept: 'application/json' } }).then(r => ({ label: 'room-service 서버', req: 'GET /api/me (같은 주소)  ·  GET /api/rooms/<메뉴>', note: '방 메뉴 목록·내 방 정보를 내려주는 Node 서버', r })),
    (prodHost
      ? probeFetch('https://' + prodHost + '/rest/v1/?limit=1').then(r => ({ label: '운영 DB 차단 가드', req: 'GET https://' + prodHost + '/rest/v1/ (가드가 막음)', note: '운영 Supabase로 나가는 요청은 가드가 네트워크 전에 차단', r }))
      : Promise.resolve({ label: '운영 DB 차단 가드', req: '(정책 없음)', note: '', r: { ok: false, status: 0, code: 'NO_POLICY', message: '' } })),
  ]);
  state.diag = {
    pending: false,
    rows,
    at: new Date().toISOString(),
    blockedCount: window.__dpUnifiedPreviewBlocked || 0,
  };
  state.diagRunning = false;
  updateDiag();
}

/* ─────────── render ─────────── */
function render() {
  if (state.view === 'boot') {
    app.innerHTML = '<section class="c-card"><h1>로그인 연결을 확인하고 있습니다…</h1><p class="c-lead">DEV Supabase Auth 세션을 확인합니다.</p></section>';
    return;
  }
  if (state.view === 'auth') { app.innerHTML = authHtml(); return; }
  app.innerHTML = homeHtml();
  updateDiag();
  probeCurrentMenu();
  if (state.diag === null) runDiagnostics();
}

function authHtml() {
  const signup = state.authMode === 'signup';
  return `
  <section class="c-card c-auth">
    <div class="c-cardhead"><h1>로그인</h1><span class="c-pill c-dev">DEV Auth</span></div>
    <p class="c-lead">닥터펫 통일 미리보기의 <strong>연결 로그인</strong>입니다. DEV Supabase Auth <code>${esc(hostLabel)}</code>에 실제로 로그인하고, 로그인 후 4개 방(병원 원장·수의사·기업·관리자) 메뉴와 데이터 연결 상태를 보여 줍니다.</p>
    <div class="c-seg" role="tablist" aria-label="로그인 또는 계정 만들기">
      <button type="button" data-auth="login" aria-pressed="${!signup}">로그인</button>
      <button type="button" data-auth="signup" aria-pressed="${signup}">계정 만들기</button>
    </div>
    <form id="c-auth-form" class="c-form">
      <label>이메일<input name="email" type="email" inputmode="email" autocomplete="username" required maxlength="254" placeholder="test@example.com"></label>
      <label>비밀번호<input name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required minlength="8" maxlength="1024" placeholder="8자 이상"></label>
      <button class="c-primary" type="submit">${signup ? 'DEV 계정 만들기' : '로그인'}</button>
    </form>
    <p id="c-auth-status" class="c-status ${state.notice ? 'c-badtext' : ''}" role="status">${esc(state.notice || '')}</p>
    <ul class="c-hint">
      <li>운영 drpet.kr 계정·운영 DB와는 무관한 DEV 미리보기 계정입니다.</li>
      <li>계정 만들기를 누르면 DEV Auth에 테스트 계정이 하나 생깁니다(이메일 자동 인증).</li>
      <li>저장·신청 같은 쓰기 요청은 가드가 막습니다. 로그인 관련 요청만 DEV Auth로 나갑니다.</li>
    </ul>
  </section>`;
}

function accountHtml() {
  const u = state.user || {};
  const s = state.session || {};
  return `
  <div class="c-cardhead"><h1>내 계정</h1><span class="c-pill ${isDevOrigin ? 'c-ok' : 'c-bad'}">${isDevOrigin ? 'DEV Auth 로그인됨' : 'DEV 아님'}</span></div>
  <p class="c-email">${esc(u.email || '(이메일 없음)')}</p>
  <dl class="c-dl">
    <div><dt>사용자 ID</dt><dd><code>${esc(u.id || '—')}</code></dd></div>
    <div><dt>가입</dt><dd>${esc(kst(u.created_at))}</dd></div>
    <div><dt>이메일 인증</dt><dd>${u.email_confirmed_at ? esc(kst(u.email_confirmed_at)) : '미인증'}</dd></div>
    <div><dt>마지막 로그인</dt><dd>${esc(kst(u.last_sign_in_at))}</dd></div>
    <div><dt>세션 만료</dt><dd>${esc(kstSec(s.expires_at))}</dd></div>
    <div><dt>인증 방식</dt><dd>${esc((u.app_metadata && u.app_metadata.provider) || 'email')} · ${esc(u.role || 'authenticated')}</dd></div>
  </dl>
  <div class="c-actions">
    <button type="button" data-act="refresh-user">내 정보 새로고침</button>
    <button type="button" data-act="refresh-session">세션 갱신</button>
    <button type="button" data-act="logout" class="c-danger">로그아웃</button>
  </div>
  <p id="c-account-status" class="c-status" role="status">${esc(state.accountNote || '')}</p>`;
}

function roomAreaHtml() {
  const room = roomOf(state.room);
  const item = menuItem(room, state.menu);
  return `
  <div class="c-roomtabs" role="tablist" aria-label="방 선택">
    ${ROOMS.map(r => `<button type="button" role="tab" data-room="${r.role}" aria-pressed="${r.role === room.role}"><span>${esc(r.label)}</span><small>${r.total}</small></button>`).join('')}
  </div>
  <div class="c-roomhead">
    <h2>${esc(room.label)} <small>메뉴 ${room.total}개 · ${esc(room.who)}</small></h2>
    <p class="c-lead">${esc(room.description)}</p>
  </div>
  <div class="c-groups">
    ${room.groups.map((g, gi) => `<details class="c-group" open>
      <summary>${esc(g.label)} <small>${g.items.length}</small></summary>
      <div class="c-items">
        ${g.items.map(i => `<button type="button" data-menu="${esc(i.id)}" aria-current="${i.id === item.id}">${esc(i.title)}</button>`).join('')}
      </div>
    </details>`).join('')}
  </div>
  <div id="c-menu" class="c-menu">${menuPanelHtml(room, item)}</div>`;
}

function menuPanelHtml(room, item) {
  const key = room.role + ':' + item.id;
  const p = state.roomProbe[key];
  const roomApi = p && p.roomApi;
  const dr = p && p.drRooms;
  return `
  <div class="c-menuhead"><span class="c-tag">${esc(room.label)}</span><h3>${esc(item.title)}</h3><code class="c-mid">${esc(item.id)}</code></div>
  <div class="c-state">
    <span class="c-pill c-warn">서버 연결 필요</span>
    <p>이 메뉴의 목록은 room-service(Node)가 <code>dr_rooms</code> 스키마에서 내려줍니다. 지금은 정적 GitHub Pages라 <code>/api</code> 서버가 없고, DEV Supabase는 <code>dr_rooms</code> 스키마가 PostgREST에 노출되지 않아 브라우저에서 직접 읽을 수 없습니다.</p>
  </div>
  <div class="c-empty"><strong>목록 0건</strong><span>데이터 원본에 연결되기 전까지의 상태입니다.</span></div>
  <div class="c-probebox">
    <div class="c-proberow"><div class="c-probehead"><span>room-service</span>${probeBadge(roomApi)}</div><code class="c-req">GET /api/rooms/${esc(item.id)}?q=</code>${probeNote(roomApi)}</div>
    <div class="c-proberow"><div class="c-probehead"><span>DEV DB</span>${probeBadge(dr)}</div><code class="c-req">GET /rest/v1/members  ·  Accept-Profile: dr_rooms</code>${probeNote(dr)}</div>
  </div>
  <p class="c-hint">연결되면 이 영역에 <strong>${esc(item.title)}</strong> 목록이 표시됩니다. 필요한 것: ① DEV에 <code>supabase/migrations</code> 적용·<code>dr_rooms</code> 스키마 PostgREST 노출 ② room-service Node 서버 주소 연결.</p>`;
}

function diagHtml() {
  const d = state.diag;
  if (!d || d.pending) return '<p class="c-lead">점검 중…</p>';
  return `<div class="c-diaglist">
    ${d.rows.map(row => `<article class="c-diagrow">
      <header><strong>${esc(row.label)}</strong>${probeBadge(row.r)}</header>
      <code class="c-req">${esc(row.req)}</code>
      ${row.note ? `<p class="c-diag-note">${esc(row.note)}</p>` : ''}
      ${probeNote(row.r)}
    </article>`).join('')}
  </div>
  <p class="c-hint">점검 시각 ${esc(kst(d.at))} · 운영 DB 차단 가드 누적 ${esc(d.blockedCount)}건 · DEV 프로젝트 <code>${esc(hostLabel)}</code></p>`;
}

function homeHtml() {
  return `
  <div id="c-account">${accountHtml()}</div>
  <section class="c-card"><div id="c-room-area">${roomAreaHtml()}</div></section>
  <section class="c-card">
    <div class="c-cardhead"><h2>연결 점검</h2><button type="button" data-act="diagnostics">다시 점검</button></div>
    <p class="c-lead">이 화면에서 실제로 보낸 요청과 DEV의 응답입니다.</p>
    <div id="c-diag">${diagHtml()}</div>
  </section>`;
}

function updateMenuPanel() {
  const el = document.getElementById('c-menu');
  if (!el) return;
  const room = roomOf(state.room);
  el.innerHTML = menuPanelHtml(room, menuItem(room, state.menu));
  document.querySelectorAll('[data-menu]').forEach(b => b.setAttribute('aria-current', String(b.dataset.menu === state.menu)));
}
function updateDiag() {
  const el = document.getElementById('c-diag');
  if (el) el.innerHTML = diagHtml();
}
function updateAccount() {
  const el = document.getElementById('c-account');
  if (el) el.innerHTML = accountHtml();
}
function updateRoomArea() {
  const el = document.getElementById('c-room-area');
  if (el) el.innerHTML = roomAreaHtml();
}

/* ─────────── actions ─────────── */
async function handleAuthSubmit(form) {
  if (state.busy) return;
  const email = String(form.email.value || '').trim();
  const password = String(form.password.value || '');
  const status = document.getElementById('c-auth-status');
  if (!email || !password) { if (status) status.textContent = '이메일과 비밀번호를 입력해 주세요.'; return; }
  state.busy = true;
  const btn = form.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;
  if (status) { status.className = 'c-status'; status.textContent = state.authMode === 'signup' ? 'DEV Auth에 계정을 만드는 중…' : 'DEV Auth에 로그인하는 중…'; }
  try {
    const session = state.authMode === 'signup' ? await signUp(email, password) : await signIn(email, password);
    saveSession(session);
    state.session = session;
    state.user = session.user || await getUser(session.access_token);
    state.view = 'home';
    state.notice = '';
    state.accountNote = state.authMode === 'signup' ? 'DEV Auth에 새 계정을 만들고 로그인했습니다.' : '';
    state.diag = null;
    state.roomProbe = {};
    render();
  } catch (err) {
    if (status) { status.className = 'c-status c-badtext'; status.textContent = authErrorMessage(err); }
  } finally {
    state.busy = false;
    if (btn) btn.disabled = false;
  }
}

async function doLogout() {
  const s = state.session;
  clearSession();
  state.session = null; state.user = null; state.view = 'auth'; state.notice = '로그아웃했습니다.';
  state.accountNote = ''; state.diag = null; state.roomProbe = {};
  if (s) await signOut(s);
  render();
}

async function doRefreshUser() {
  if (!state.session || state.busy) return;
  state.busy = true;
  state.accountNote = '내 정보를 불러오는 중…'; updateAccount();
  try {
    state.user = await getUser(state.session.access_token);
    state.accountNote = '내 정보를 새로 불러왔습니다 · ' + kst(new Date().toISOString());
  } catch (err) {
    state.accountNote = '내 정보를 불러오지 못했습니다: ' + authErrorMessage(err);
  } finally { state.busy = false; updateAccount(); }
}

async function doRefreshSession() {
  if (!state.session || state.busy) return;
  state.busy = true;
  state.accountNote = '세션을 갱신하는 중…'; updateAccount();
  try {
    const next = await refreshSession(state.session);
    saveSession(next);
    state.session = next;
    if (next.user) state.user = next.user;
    state.accountNote = '세션을 갱신했습니다 · 만료 ' + kstSec(next.expires_at);
  } catch (err) {
    state.accountNote = '세션을 갱신하지 못했습니다: ' + authErrorMessage(err);
  } finally { state.busy = false; updateAccount(); }
}

/* ─────────── delegated events ─────────── */
app.addEventListener('click', ev => {
  const t = ev.target.closest('button');
  if (!t) return;
  if (t.dataset.auth) {
    state.authMode = t.dataset.auth;
    state.notice = '';
    render();
    return;
  }
  if (t.dataset.room) {
    const r = roomOf(t.dataset.room);
    state.room = r.role;
    state.menu = r.groups[0].items[0].id;
    updateRoomArea();
    probeCurrentMenu();
    return;
  }
  if (t.dataset.menu) {
    state.menu = t.dataset.menu;
    updateMenuPanel();
    probeCurrentMenu();
    return;
  }
  const act = t.dataset.act;
  if (act === 'logout') doLogout();
  else if (act === 'refresh-user') doRefreshUser();
  else if (act === 'refresh-session') doRefreshSession();
  else if (act === 'diagnostics') runDiagnostics();
});

app.addEventListener('submit', ev => {
  const f = ev.target;
  if (f && f.id === 'c-auth-form') { ev.preventDefault(); handleAuthSubmit(f); }
});

/* ─────────── boot ─────────── */
async function boot() {
  if (!isDevOrigin) {
    state.view = 'auth';
    state.notice = 'config.mjs의 Supabase 주소가 DEV(' + EXPECTED_DEV_ORIGIN + ')가 아닙니다. 운영 DB로 요청이 나가지 않도록 로그인을 막았습니다.';
    render();
    return;
  }
  const saved = loadSession();
  if (!saved) { state.view = 'auth'; render(); return; }
  try {
    let s = saved;
    if (sessionExpired(s)) s = await refreshSession(s);
    let user;
    try { user = await getUser(s.access_token); }
    catch (err) { s = await refreshSession(s); user = await getUser(s.access_token); }
    saveSession(s);
    state.session = s; state.user = user; state.view = 'home';
    render();
  } catch (err) {
    clearSession();
    state.session = null; state.user = null; state.view = 'auth';
    state.notice = authErrorMessage(err);
    render();
  }
}

boot();
