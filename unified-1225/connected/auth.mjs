// DEV Supabase Auth 클라이언트 (미리보기 연결용, 2026-12-25).
// - config.mjs 의 OPERATING_ORIGIN/PUBLISHABLE_KEY 는 이번 배포에서 DEV(mabvxdcpmfdzrqlgkxqn)로 바뀐 값이다.
// - 허용 동작: 로그인(POST /auth/v1/token?grant_type=password), 가입(POST /auth/v1/signup),
//   세션 갱신(POST /auth/v1/token?grant_type=refresh_token), 로그아웃(POST /auth/v1/logout), 내 정보(GET /auth/v1/user).
//   (그 밖의 쓰기 요청은 __preview-guard.js 가 막는다.)
import { OPERATING_ORIGIN, PUBLISHABLE_KEY } from '../config.mjs';

export const AUTH_ORIGIN = OPERATING_ORIGIN;
export const PUBLISHABLE = PUBLISHABLE_KEY;
export const SESSION_KEY = 'dp.unified.connected.session.v1';
export const EXPECTED_DEV_ORIGIN = 'https://mabvxdcpmfdzrqlgkxqn.supabase.co';
export const isDevOrigin = AUTH_ORIGIN === EXPECTED_DEV_ORIGIN;

export class AuthError extends Error {
  constructor(message, { code = '', status = 0 } = {}) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
  }
}

const ERROR_TEXT = {
  invalid_credentials: '이메일 또는 비밀번호가 맞지 않습니다.',
  email_not_confirmed: '이메일 인증을 완료한 뒤 로그인해 주세요.',
  user_already_exists: '이미 가입된 이메일입니다. 로그인해 주세요.',
  email_exists: '이미 가입된 이메일입니다. 로그인해 주세요.',
  weak_password: '비밀번호가 너무 약합니다. 8자 이상으로 입력해 주세요.',
  email_address_invalid: '이메일 주소 형식을 확인해 주세요.',
  signup_disabled: '지금은 가입이 닫혀 있습니다.',
  over_request_rate_limit: '요청이 잠시 많습니다. 잠시 후 다시 시도해 주세요.',
  over_email_send_rate_limit: '요청이 잠시 많습니다. 잠시 후 다시 시도해 주세요.',
  invalid_grant: '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.',
  refresh_token_not_found: '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.',
  refresh_token_already_used: '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.',
  session_not_found: '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.',
  user_not_found: '계정을 찾을 수 없습니다. 다시 로그인해 주세요.',
  bad_jwt: '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.',
};

export function authErrorMessage(error) {
  if (error && error.code && ERROR_TEXT[error.code]) return ERROR_TEXT[error.code];
  if (error && error.status === 0) return '네트워크 연결을 확인해 주세요.';
  return (error && error.message) || '요청을 처리하지 못했습니다.';
}

async function call(path, { method = 'POST', body, token, headers } = {}) {
  let res;
  try {
    res = await fetch(AUTH_ORIGIN + path, {
      method,
      cache: 'no-store',
      headers: Object.assign(
        { apikey: PUBLISHABLE, Authorization: 'Bearer ' + (token || PUBLISHABLE) },
        body !== undefined ? { 'Content-Type': 'application/json' } : {},
        headers || {},
      ),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new AuthError('네트워크 연결을 확인해 주세요.', { code: 'NETWORK', status: 0 });
  }
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    const code = String((data && (data.error_code || data.code || data.error || data.reason)) || '');
    const msg = String((data && (data.msg || data.message || data.error_description || data.error)) || ('HTTP ' + res.status));
    throw new AuthError(msg, { code, status: res.status });
  }
  return data;
}

function normalizeSession(raw) {
  if (!raw || !raw.access_token) return null;
  const expiresAt = Number.isFinite(raw.expires_at)
    ? raw.expires_at
    : Math.floor(Date.now() / 1000) + Number(raw.expires_in || 3600);
  return {
    access_token: raw.access_token,
    token_type: raw.token_type || 'bearer',
    expires_in: raw.expires_in,
    expires_at: expiresAt,
    refresh_token: raw.refresh_token || '',
    user: raw.user || null,
    obtained_at: Date.now(),
  };
}

export function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.access_token ? parsed : null;
  } catch (e) { return null; }
}

export function saveSession(session) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {}
}

export function clearSession() {
  try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
}

export function sessionExpired(session, skewSeconds = 60) {
  const exp = Number(session && session.expires_at);
  if (!Number.isFinite(exp)) return true;
  return exp - skewSeconds <= Math.floor(Date.now() / 1000);
}

export async function signIn(email, password) {
  const raw = await call('/auth/v1/token?grant_type=password', { body: { email, password } });
  const session = normalizeSession(raw);
  if (!session) throw new AuthError('로그인 응답에 세션이 없습니다.', { code: 'NO_SESSION' });
  return session;
}

export async function signUp(email, password) {
  const raw = await call('/auth/v1/signup', { body: { email, password } });
  const session = normalizeSession(raw);
  if (!session) {
    // 이메일 인증이 필요한 프로젝트 설정이면 세션 없이 user만 온다.
    throw new AuthError('가입되었습니다. 메일 인증을 완료한 뒤 로그인해 주세요.', { code: 'EMAIL_CONFIRMATION_REQUIRED', status: 200 });
  }
  return session;
}

export async function refreshSession(session) {
  if (!session || !session.refresh_token) {
    throw new AuthError('다시 로그인해 주세요.', { code: 'invalid_grant', status: 401 });
  }
  const raw = await call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: session.refresh_token } });
  const next = normalizeSession(raw);
  if (!next) throw new AuthError('세션을 갱신하지 못했습니다.', { code: 'NO_SESSION', status: 401 });
  return next;
}

export async function getUser(accessToken) {
  return await call('/auth/v1/user', { method: 'GET', token: accessToken });
}

export async function signOut(session) {
  try {
    await call('/auth/v1/logout', { method: 'POST', token: session && session.access_token, body: {} });
  } catch (e) {
    // 이미 만료된 세션도 로그아웃은 로컬 정리로 끝낸다.
  }
}
