// /unified-1225/login/ 페이지에 붙는 다리 스크립트.
// 이 정적 로그인 폼은 원래 v653 RPC(doctorpet_onboarding06)를 부르는데 DEV에는 그 RPC가 없다.
// 그래서 이 페이지의 로그인 폼을 DEV Supabase Auth 로그인으로 연결하고, 성공하면 연동 화면으로 이동한다.
import { isDevOrigin, signIn, saveSession, loadSession, authErrorMessage } from './auth.mjs';

const form = document.getElementById('login-form');
const status = document.getElementById('login-status');

function banner() {
  const box = document.createElement('div');
  box.id = 'c-login-bridge-banner';
  box.style.cssText = 'margin:12px 0;padding:12px 14px;border:1px solid #9DB9F5;border-radius:14px;background:#EEF4FF;color:#1B2638;font-size:13px;line-height:1.55';
  const saved = loadSession();
  box.innerHTML = '<strong style="display:block;font-size:14px;color:#1D4FD7">🔌 연동 로그인 (DEV Auth)</strong>'
    + '<p style="margin:6px 0 8px">이 페이지의 로그인 폼은 <b>DEV Supabase Auth</b>로 연결됩니다. 로그인하면 4개 방(병원 원장·수의사·기업·관리자) 메뉴와 데이터 연결 상태 화면으로 이동합니다.</p>'
    + (saved && saved.user && saved.user.email
      ? '<p style="margin:0 0 8px">이미 로그인됨 · <b>' + String(saved.user.email).replace(/[<>&]/g, '') + '</b></p>'
      : '')
    + '<a href="/unified-1225/connected/" style="display:inline-block;font-weight:800;color:#fff;background:#2563EB;border-radius:10px;padding:9px 12px;text-decoration:none">연동 화면 바로 열기 →</a>';
  const host = document.querySelector('.entry-content') || document.querySelector('main') || document.body;
  host.prepend(box);
}

if (!isDevOrigin) {
  if (status) status.textContent = 'DEV Auth 주소가 아니어서 연동 로그인을 막았습니다.';
} else if (form) {
  banner();
  document.addEventListener('submit', ev => {
    if (ev.target !== form) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const btn = form.querySelector('button[type=submit]');
    const email = String(form.email.value || '').trim();
    const password = String(form.password.value || '');
    if (!email || !password) { if (status) status.textContent = '이메일과 비밀번호를 입력해 주세요.'; return; }
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'DEV Auth에 로그인하는 중…';
    signIn(email, password).then(session => {
      saveSession(session);
      try { form.password.value = ''; } catch (e) {}
      if (status) status.textContent = '로그인했습니다. 연동 화면으로 이동합니다…';
      location.href = '/unified-1225/connected/';
    }).catch(err => {
      if (status) status.textContent = authErrorMessage(err);
      if (btn) btn.disabled = false;
    });
  }, true);
}
