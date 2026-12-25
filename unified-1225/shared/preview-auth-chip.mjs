// 닥터펫 5개 방 시안 미리보기(preview-home·clinic·vet·enterprise·admin)와
// 통일 메인(/unified-1225/start/) 상단 헤더에 붙는 '로그인 상태 칩' (2026-12-26).
//
// - 시안의 시각 디자인은 그대로 두고, 헤더의 로그인 버튼은 /unified-1225/login/(DEV Auth 로그인)으로 보낸다.
// - DEV Supabase Auth 세션(localStorage: dp.unified.connected.session.v1)이 있으면
//   헤더 오른쪽에 `● 이메일 · 로그아웃 ▾(다른 방 이동)` 칩을 보여준다.
// - 운영 Supabase(clgpzcjmchuingefjqfy) 요청은 만들지 않는다(config.mjs = DEV 전용).
import {
  isDevOrigin, loadSession, saveSession, clearSession, sessionExpired,
  refreshSession, signOut, SESSION_KEY,
} from '../connected/auth.mjs';

export const PREVIEW_ROOMS = Object.freeze([
  { key: 'clinic', label: '동물병원방', desc: '원장님 전용', href: '/preview-clinic/' },
  { key: 'vet', label: '수의사방', desc: '수의사 전용', href: '/preview-vet/' },
  { key: 'enterprise', label: '기업방', desc: '반려산업 기업 전용', href: '/preview-enterprise/' },
  { key: 'admin', label: '관리자방', desc: '대표 전용 운영', href: '/preview-admin/' },
  { key: 'home', label: '로그인 전 홈', desc: '닥터펫 홈 미리보기', href: '/preview-home/' },
]);
export const LOGIN_PAGE = '/unified-1225/login/';
export const LOGIN_ROOM_STORAGE_KEY = 'dp.preview.room.v1';

export function roomKeyFromPath(pathname) {
  const p = String(pathname || '');
  if (p.startsWith('/preview-clinic')) return 'clinic';
  if (p.startsWith('/preview-vet')) return 'vet';
  if (p.startsWith('/preview-enterprise')) return 'enterprise';
  if (p.startsWith('/preview-admin')) return 'admin';
  if (p.startsWith('/preview-home')) return 'home';
  return null;
}

export function loginHrefFor(roomKey) {
  if (roomKey && roomKey !== 'home') return LOGIN_PAGE + '?room=' + encodeURIComponent(roomKey);
  return LOGIN_PAGE;
}

export function roomByKey(key) {
  return PREVIEW_ROOMS.find(r => r.key === key) || null;
}

export async function resolveSession() {
  let session = loadSession();
  if (!session) return null;
  if (sessionExpired(session)) {
    if (!session.refresh_token) { clearSession(); return null; }
    try {
      session = await refreshSession(session);
      saveSession(session);
    } catch (e) {
      clearSession();
      return null;
    }
  }
  return session;
}

function isLoginHref(href) {
  if (!href) return false;
  try {
    const u = new URL(href, location.href);
    if (u.origin !== location.origin && !/(^|\.)drpet\.kr$/i.test(u.hostname)) return false;
    return /^\/login\/?$/.test(u.pathname) || /^\/unified-1225\/login\/?$/.test(u.pathname);
  } catch (e) { return false; }
}

function isSignupHref(href) {
  if (!href) return false;
  try {
    const u = new URL(href, location.href);
    return /\/signup/.test(u.pathname);
  } catch (e) { return false; }
}

function init() {
  if (!isDevOrigin) return;
  const roomKey = roomKeyFromPath(location.pathname);

  // 1) 로그인 링크 → /unified-1225/login/ (비로그인 상태의 [로그인] 버튼). 가입 링크는 로그인 중 숨김 표시만.
  document.querySelectorAll('a[href]').forEach(a => {
    const href = a.getAttribute('href') || '';
    if (isLoginHref(href)) {
      a.classList.add('dp-auth-login-link');
      const next = loginHrefFor(roomKey);
      if (a.getAttribute('href') !== next) a.setAttribute('href', next);
    } else if (isSignupHref(href) && a.closest('.header-actions, .m-actions')) {
      a.classList.add('dp-auth-signup-link');
    }
  });

  // 2) 세션 확인 — 만료됐으면 refresh token으로 한 번 갱신한다.
  let session = loadSession();
  if (session && !sessionExpired(session)) {
    apply(session);
  } else if (session) {
    resolveSession().then(s => { if (s) apply(s); });
  }

  // 다른 탭에서 로그인/로그아웃하거나 뒤로가기(BFCache)로 돌아오면 상태를 다시 맞춘다.
  window.addEventListener('pageshow', ev => {
    if (!ev.persisted) return;
    const s = loadSession();
    const nowIn = !!(s && !sessionExpired(s));
    if (nowIn !== (document.documentElement.dataset.dpAuth === 'in')) location.reload();
  });
  window.addEventListener('storage', ev => {
    if (ev.key === SESSION_KEY) location.reload();
  });
}

function apply(session) {
  if (document.documentElement.dataset.dpAuth === 'in') return;
  document.documentElement.dataset.dpAuth = 'in';
  const email = (session && session.user && session.user.email) ? String(session.user.email) : '내 계정';
  const roomKey = roomKeyFromPath(location.pathname);

  const headerActions = document.querySelector('.header-actions');
  if (headerActions) headerActions.prepend(buildChip(email, roomKey, session));

  // 모바일 메뉴(햄버거) 안 계정 줄
  const mobileNav = document.querySelector('.mobile-nav');
  if (mobileNav) {
    const block = document.createElement('div');
    block.className = 'dp-authchip-mobile';
    block.innerHTML = '<span class="dp-authchip-who"><span class="dp-authchip-dot" aria-hidden="true"></span>'
      + '<span class="dp-authchip-email"></span></span>'
      + '<button type="button" class="dp-authchip-logout">로그아웃</button>';
    block.querySelector('.dp-authchip-email').textContent = email;
    block.querySelector('.dp-authchip-email').title = email;
    block.querySelector('.dp-authchip-logout').addEventListener('click', ev => doLogout(session, ev.currentTarget));
    const mActions = mobileNav.querySelector('.m-actions');
    if (mActions) mobileNav.insertBefore(block, mActions);
    else mobileNav.appendChild(block);
  }

  // 가입/로그인 버튼이 모두 숨겨진 빈 .m-actions 정리
  document.querySelectorAll('.m-actions').forEach(el => {
    const visible = Array.from(el.children).some(c => !c.classList.contains('dp-auth-login-link') && !c.classList.contains('dp-auth-signup-link'));
    if (!visible) el.style.display = 'none';
  });
}

function buildChip(email, roomKey, session) {
  const chip = document.createElement('div');
  chip.className = 'dp-authchip';
  chip.setAttribute('role', 'group');
  chip.setAttribute('aria-label', '로그인 계정');
  chip.dataset.dpAuthChip = '';

  chip.innerHTML = `
    <button type="button" class="dp-authchip-account" aria-haspopup="true" aria-expanded="false" aria-controls="dp-authchip-menu" title="다른 방으로 이동">
      <span class="dp-authchip-dot" aria-hidden="true"></span>
      <span class="dp-authchip-email"></span>
      <span class="dp-authchip-caret" aria-hidden="true">▾</span>
    </button>
    <span class="dp-authchip-sep" aria-hidden="true">·</span>
    <button type="button" class="dp-authchip-logout">로그아웃</button>
    <div class="dp-authchip-menu" id="dp-authchip-menu" role="menu" aria-label="다른 방으로 이동" hidden>
      <p class="dp-authchip-cap">다른 방으로 이동</p>
    </div>`;

  const emailEl = chip.querySelector('.dp-authchip-email');
  emailEl.textContent = email;
  emailEl.title = email;

  const menu = chip.querySelector('.dp-authchip-menu');
  PREVIEW_ROOMS.forEach(r => {
    const a = document.createElement('a');
    a.className = 'dp-authchip-room';
    a.setAttribute('role', 'menuitem');
    a.href = r.href;
    const current = roomKey === r.key;
    if (current) a.setAttribute('aria-current', 'page');
    const copy = document.createElement('span');
    const label = document.createElement('span');
    label.textContent = r.label;
    const small = document.createElement('small');
    small.textContent = r.desc;
    copy.append(label, small);
    a.append(copy);
    if (current) {
      const em = document.createElement('em');
      em.textContent = '현재';
      a.append(em);
    }
    menu.append(a);
  });

  const accountBtn = chip.querySelector('.dp-authchip-account');
  const closeMenu = () => { menu.hidden = true; accountBtn.setAttribute('aria-expanded', 'false'); };
  accountBtn.addEventListener('click', ev => {
    ev.stopPropagation();
    const open = menu.hidden;
    menu.hidden = !open;
    accountBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.addEventListener('click', ev => {
    if (!menu.hidden && !chip.contains(ev.target)) closeMenu();
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && !menu.hidden) { closeMenu(); accountBtn.focus(); }
  });
  chip.querySelector('.dp-authchip-logout').addEventListener('click', ev => doLogout(session, ev.currentTarget));
  return chip;
}

async function doLogout(session, btn) {
  if (btn) btn.disabled = true;
  try { await signOut(session); } catch (e) {}
  clearSession();
  location.reload();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
