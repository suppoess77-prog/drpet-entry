import { OPERATING_ORIGIN, PUBLISHABLE_KEY } from './config.mjs';

const OWNER_SITE_PATH = '/functions/v1/clinic-owner-site/site';
const DEFAULT_TIMEOUT_MS = 15_000;
// The owner endpoint makes sequential permission and draft checks against the
// database. The edge worker can be in a different region from that database.
const OWNER_SITE_TIMEOUT_MS = 60_000;

export function createCustomerClient() {
  let session = null;
  let generation = 0;
  let expiryTimer = null;
  let onExpire = () => {};

  const options = {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  };

  function clear() {
    generation++;
    const token = session?.token;
    session = null;
    clearTimeout(expiryTimer);
    expiryTimer = null;
    return token;
  }

  async function revoke(token) {
    if (!token) return;
    try {
      await fetch(OPERATING_ORIGIN + '/auth/v1/logout?scope=local', {
        ...options,
        method: 'POST',
        headers: { apikey: PUBLISHABLE_KEY, authorization: 'Bearer ' + token },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      // The browser has already discarded the session.
    }
  }

  async function login(email, password) {
    const previousToken = clear();
    if (previousToken) void revoke(previousToken);
    const current = generation;
    const response = await fetch(OPERATING_ORIGIN + '/auth/v1/token?grant_type=password', {
      ...options,
      method: 'POST',
      headers: { apikey: PUBLISHABLE_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 429) throw new Error('로그인 시도가 많습니다. 잠시 후 다시 시도해 주세요.');
    if (!response.ok) throw new Error(response.status < 500
      ? '이메일과 비밀번호를 확인해 주세요.'
      : '로그인 서버에 연결할 수 없습니다.');
    const { user, access_token: token, expires_in: expiresIn } = await response.json();
    if (generation !== current) {
      void revoke(token);
      return false;
    }
    if (typeof token !== 'string' || !token || !user?.id || user.is_anonymous === true ||
        !Number.isFinite(expiresIn) || expiresIn <= 60) {
      void revoke(token);
      throw new Error('로그인 정보를 확인할 수 없습니다.');
    }
    session = { token, expiresAt: Date.now() + expiresIn * 1000 };
    expiryTimer = setTimeout(() => {
      const expiredToken = clear();
      void revoke(expiredToken);
      onExpire();
    }, (expiresIn - 60) * 1000);
    return true;
  }

  async function request(path, { method = 'GET', body, requestKey } = {}) {
    if (!/^\/(functions\/v1\/|rest\/v1\/rpc\/)[a-z0-9-]/i.test(path)) {
      throw new Error('요청 경로를 확인해 주세요.');
    }
    const url = new URL(path, OPERATING_ORIGIN);
    if (url.origin !== OPERATING_ORIGIN || !/^\/(functions\/v1\/|rest\/v1\/rpc\/)/.test(url.pathname)) {
      throw new Error('요청 경로를 확인해 주세요.');
    }
    const active = session;
    if (!active || active.expiresAt - Date.now() <= 60000) {
      throw new Error('다시 로그인해 주세요.');
    }
    const headers = { apikey: PUBLISHABLE_KEY, authorization: 'Bearer ' + active.token };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (requestKey) headers['x-idempotency-key'] = requestKey;
    const ownerRead = method === 'GET' &&
      (url.pathname === OWNER_SITE_PATH || url.pathname === OWNER_SITE_PATH + '/context');
    const ownerDraftCommand = method === 'POST' && url.pathname === OWNER_SITE_PATH && !url.search &&
      (body?.operation === 'RECONCILE' || (body?.operation === undefined && typeof body?.requestKey === 'string'));
    const ownerPhotoRequest = method === 'POST' && url.pathname === '/functions/v1/clinic-homepage-media' && !url.search;
    const response = await fetch(url, {
      ...options,
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(ownerRead || ownerDraftCommand || ownerPhotoRequest ? OWNER_SITE_TIMEOUT_MS : DEFAULT_TIMEOUT_MS),
    });
    const data = await response.json().catch(() => null);
    if (session !== active) throw new Error('다시 로그인해 주세요.');
    if (!response.ok) {
      const message = data?.error?.message;
      const error = new Error(typeof message === 'string' && message.length <= 200
        ? message
        : ({
            401: '로그인이 만료됐습니다. 다시 로그인해 주세요.',
            403: '이 계정의 이용 권한을 확인해 주세요.',
            404: '요청한 항목을 확인할 수 없습니다.',
            409: '현재 상태를 다시 확인해 주세요.',
            429: '요청이 많습니다. 잠시 후 다시 시도해 주세요.',
          }[response.status] ?? '서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.'));
      error.status = response.status;
      error.code = data?.error?.code ?? (ownerPhotoRequest && typeof data?.code === 'string' && /^SITE_MEDIA_[A-Z0-9_]{1,85}$/.test(data.code)
        ? data.code
        : ([data?.code, data?.message].includes('ONBOARDING_EXISTING_VET_REVIEW_REQUIRED') ? 'ONBOARDING_EXISTING_VET_REVIEW_REQUIRED' : undefined));
      throw error;
    }
    return data;
  }

  return {
    login,
    request,
    get loggedIn() { return session !== null; },
    setExpiryHandler(handler) { onExpire = handler; },
    logout() { return revoke(clear()); },
  };
}
