export const CUSTOMER_ORIGIN = 'https://drpet.kr';
export const ONBOARDING_PATH = '/unified-1225/onboarding/';
export const HOSPITAL_MANAGEMENT_ID = /^[0-9]{18}$/u;
const AUTH_ORIGIN = 'https://clgpzcjmchuingefjqfy.supabase.co';
const RPC = '/rest/v1/rpc/doctorpet_onboarding06';
const VERIFIER_KEY = 'doctorpet-onboarding06-email-verifier';
const DIRECT_REGISTRATION_NOTICE_VERSION = 4;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;
const sha256 = /^[0-9a-f]{64}$/u;
export const isCanonicalUuid = value => typeof value === 'string' && uuid.test(value);

const messages = {
  ONBOARDING_INTAKE_OFF: '현재 신규 가입 접수를 준비하고 있습니다.',
  ONBOARDING_LOGIN_REQUIRED: '다시 로그인해 주세요.',
  ONBOARDING_MANAGEMENT_ID_REQUIRED: '공식 관리번호 18자리를 입력해 주세요.',
  ONBOARDING_EMAIL_VERIFICATION_REQUIRED: '이메일 인증을 완료한 뒤 같은 계정으로 로그인해 주세요.',
  ONBOARDING_CURRENT_NOTICE_REQUIRED: '현재 가입 개인정보 안내를 다시 확인해 주세요.',
  ONBOARDING_OFFICIAL_HOSPITAL_REVIEW_REQUIRED: '관리번호와 일치하는 정상 운영 병원을 확인할 수 없습니다.',
  ONBOARDING_IDENTITY_REVIEW_REQUIRED: '기존 회원 연결 상태를 운영팀에서 확인해야 합니다.',
  ONBOARDING_APPLICATION_ALREADY_SUBMITTED: '이미 접수한 가입 신청이 있습니다.',
  ONBOARDING_EXISTING_MEMBER: '이미 등록된 회원 계정입니다.',
  email_not_confirmed: '이메일 인증을 완료한 뒤 같은 계정으로 로그인해 주세요.',
  invalid_credentials: '이메일과 비밀번호를 확인해 주세요.',
  weak_password: '계정의 비밀번호 조건을 충족하는 비밀번호를 입력해 주세요.',
  signup_disabled: '현재 신규 계정 등록을 준비하고 있습니다.',
};

export class OnboardingError extends Error {
  constructor(message, { code = '', status = 0 } = {}) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const closed = () => new OnboardingError(messages.ONBOARDING_INTAKE_OFF, { code: 'ONBOARDING_INTAKE_OFF' });
const expired = () => new OnboardingError('이메일 인증 링크를 열었던 브라우저에서 계속하거나, 인증한 계정으로 로그인해 주세요.');

export function onboardingAddress(url) {
  return url.origin === CUSTOMER_ORIGIN
    && [ONBOARDING_PATH, '/unified-1225/onboarding', '/unified-1225/onboarding/index.html'].includes(url.pathname);
}

export function readEmailCallback(url, replace) {
  if (!onboardingAddress(url)) throw closed();
  const keys = ['code', 'error', 'error_code', 'error_description', 'access_token', 'refresh_token', 'token_hash'];
  const fragment = new URLSearchParams(url.hash.slice(1));
  const hasCallback = keys.some(key => url.searchParams.has(key) || fragment.has(key));
  if (!hasCallback) return null;
  replace(ONBOARDING_PATH);
  const codes = url.searchParams.getAll('code');
  if (url.hash || keys.slice(1).some(key => url.searchParams.has(key)) ||
    codes.length !== 1 || !/^[A-Za-z0-9_-]{1,256}$/u.test(codes[0])) throw expired();
  return codes[0];
}

export async function verifyNotice(value) {
  if (!isCanonicalUuid(value?.policyVersionId) || !sha256.test(value?.noticeSha256 ?? '') ||
    !Number.isSafeInteger(value.version) || value.version < 1 ||
    typeof value.noticeText !== 'string' || !value.noticeText.trim()) throw closed();
  let noticeUrl;
  try { noticeUrl = new URL(value.noticeUrl); } catch { throw closed(); }
  if (noticeUrl.protocol !== 'https:' || noticeUrl.username || noticeUrl.password) throw closed();
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value.noticeText));
  const digest = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
  if (digest !== value.noticeSha256) throw closed();
  return {
    policyVersionId: value.policyVersionId,
    version: value.version,
    noticeUrl: noticeUrl.href,
    noticeSha256: value.noticeSha256,
    noticeText: value.noticeText,
    ...(value.role === 'ENTERPRISE_USER' ? {role: value.role} : {}),
  };
}

export function createOnboardingClient({
  origin, publishableKey, storage, role = 'HOSPITAL_OWNER', fetcher = globalThis.fetch, now = Date.now, onExpire = () => {},
}) {
  if (origin !== AUTH_ORIGIN || !/^sb_publishable_[A-Za-z0-9_-]+$/u.test(publishableKey)) throw closed();
  let notice = null;
  let session = null;
  let timer;
  let generation = 0;

  async function send(path, body, token, method = 'POST') {
    const headers = { apikey: publishableKey };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    let response;
    try {
      response = await fetcher(origin + path, {
        method, headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        cache: 'no-store', signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new OnboardingError('닥터펫 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');
    }
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (response.ok) return result;
    const code = result?.code?.startsWith?.('ONBOARDING_') ? result.code
      : result?.message?.startsWith?.('ONBOARDING_') ? result.message : result?.error_code ?? result?.code;
    const fallback = {
      401: '다시 로그인해 주세요.',
      403: '이 계정의 이용 권한을 확인해 주세요.',
      409: '신청 상태를 다시 확인해 주세요.',
      429: '요청이 많습니다. 잠시 후 다시 시도해 주세요.',
    }[response.status] ?? '요청을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.';
    throw new OnboardingError(Object.hasOwn(messages, code) ? messages[code] : fallback, { code, status: response.status });
  }

  const rpc = (operation, payload, token) => send(RPC, { p_operation: operation, p_payload: payload }, token);

  async function enable() {
    notice = null;
    const state = await rpc('availability', {});
    if (state?.intakeEnabled !== true || (role === 'ENTERPRISE_USER' && state.enterpriseIntakeEnabled !== true)) throw closed();
    const selected = await rpc('notice', role === 'ENTERPRISE_USER' ? {role} : {version:4});
    if (selected?.version !== (role === 'ENTERPRISE_USER' ? 1 : 4) || selected.signatureRequired !== false ||
        (role === 'ENTERPRISE_USER' && selected.role !== role)) throw closed();
    notice = await verifyNotice(selected);
    notice = {...notice, manualReferralEnabled: state.signupManualReferralEnabled === true, signupReferralLinkEnabled: state.signupReferralLinkEnabled === true};
    return notice;
  }

  function clear() {
    generation++;
    const previous = session;
    session = null;
    clearTimeout(timer);
    return previous?.token;
  }

  async function revoke(token) {
    if (!token) return;
    try { await send('/auth/v1/logout?scope=local', undefined, token); }
    catch { /* Session state is already cleared in this tab. */ }
  }

  function useSession(result, current) {
    const token = result?.access_token;
    if (current !== generation || typeof token !== 'string' || !token || !isCanonicalUuid(result.user?.id) ||
      result.user.is_anonymous === true || !Number.isFinite(result.expires_in) || result.expires_in <= 0) {
      if (typeof token === 'string') void revoke(token);
      throw new OnboardingError('로그인 정보를 확인할 수 없습니다.');
    }
    const expiresIn = Math.min(result.expires_in, 2_147_483) * 1000;
    session = { token, expiresAt: now() + expiresIn };
    timer = setTimeout(() => {
      void revoke(clear());
      onExpire();
    }, expiresIn);
  }

  async function register({ email, password, role, policyVersionId, noticeSha256 }) {
    if (!notice || session || !['HOSPITAL_OWNER', 'VET', 'ENTERPRISE_USER'].includes(role)) throw closed();
    const current = generation;
    const latest = await enable();
    if (latest.version < (role === 'ENTERPRISE_USER' ? 1 : DIRECT_REGISTRATION_NOTICE_VERSION) ||
        latest.policyVersionId !== policyVersionId || latest.noticeSha256 !== noticeSha256) {
      throw new OnboardingError(messages.ONBOARDING_CURRENT_NOTICE_REQUIRED, { code: 'ONBOARDING_CURRENT_NOTICE_REQUIRED' });
    }
    const settings = await send('/auth/v1/settings', undefined, undefined, 'GET');
    if (current !== generation || settings?.external?.email !== true ||
        settings.disable_signup !== false || settings.mailer_autoconfirm !== true) {
      throw new OnboardingError('운영 가입 설정을 확인 중입니다. 계정 등록을 시작하지 않았습니다.');
    }
    const result = await send('/auth/v1/signup', { email, password, data: {} });
    if (!result?.user?.email_confirmed_at) {
      void revoke(result?.access_token);
      throw new OnboardingError('계정 등록 후 세션을 확인하지 못했습니다. 기존 계정으로 로그인해 주세요.');
    }
    useSession(result, current);
  }

  async function login(email, password) {
    if (!notice) throw closed();
    void revoke(clear());
    const current = generation;
    const result = await send('/auth/v1/token?grant_type=password', { email, password });
    useSession(result, current);
  }

  async function exchange(code) {
    if (!notice) throw closed();
    if (!/^[A-Za-z0-9_-]{1,256}$/u.test(code)) throw expired();
    const saved = storage.getItem(VERIFIER_KEY);
    storage.removeItem(VERIFIER_KEY);
    let pending;
    try { pending = JSON.parse(saved); } catch { throw expired(); }
    if (!pending || !/^[A-Za-z0-9_-]{43}$/u.test(pending.verifier) ||
      !Number.isFinite(pending.expiresAt) || pending.expiresAt <= now()) throw expired();
    const current = generation;
    try {
      const result = await send('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: pending.verifier });
      useSession(result, current);
    } catch { throw expired(); }
    return ['HOSPITAL_OWNER', 'VET'].includes(pending.role) ? pending.role : null;
  }

  async function authenticated(operation, payload = {}) {
    const active = session;
    if (!active || active.expiresAt <= now()) throw new OnboardingError('다시 로그인해 주세요.', { status: 401 });
    try {
      const result = await rpc(operation, payload, active.token);
      if (session !== active) throw new OnboardingError('다시 로그인해 주세요.', { status: 401 });
      return result;
    } catch (error) {
      if (session === active && error.status === 401) {
        void revoke(clear());
        onExpire();
      }
      throw error;
    }
  }

  async function hospital(managementId) {
    if (!HOSPITAL_MANAGEMENT_ID.test(managementId)) throw new OnboardingError('공식 관리번호 18자리를 입력해 주세요.');
    const result = await authenticated('directory', { query: managementId });
    const exact = Array.isArray(result?.hospitals)
      ? result.hospitals.filter(row => row?.managementId === managementId && typeof row.name === 'string' && row.name)
      : [];
    if (exact.length !== 1) throw new OnboardingError(messages.ONBOARDING_OFFICIAL_HOSPITAL_REVIEW_REQUIRED);
    const { name, address } = exact[0];
    return { managementId, name, address: typeof address === 'string' ? address : '' };
  }

  async function hospitals(query) {
    if (query.length < 2 || query.length > 60) throw new OnboardingError('병원 이름을 두 글자 이상 입력해 주세요.');
    const result = await authenticated('hospital_search', { query });
    if (!Array.isArray(result?.hospitals)) throw new OnboardingError('병원 검색 결과를 확인할 수 없습니다.');
    return result.hospitals.filter(row => HOSPITAL_MANAGEMENT_ID.test(row?.managementId ?? '') &&
      typeof row.name === 'string' && row.name && typeof row.address === 'string' && row.address);
  }

  return {
    enable, login, register, exchange, hospital, hospitals,
    async recordReferralVisit(referralToken,eventId) {
      if(!/^[0-9a-f]{64}$/.test(referralToken||'')||!isCanonicalUuid(eventId))return {recorded:false};
      const value=await send('/rest/v1/rpc/doctorpet_referral_event',{p_referral_token:referralToken,p_event_id:eventId});
      return {recorded:value?.recorded===true};
    },
    status: () => authenticated('status'),
    submit: async application => {
      const current = await enable();
      if (application?.privacyConsent !== true || application.policyVersionId !== current.policyVersionId || application.noticeSha256 !== current.noticeSha256) throw new OnboardingError(messages.ONBOARDING_CURRENT_NOTICE_REQUIRED, {code:'ONBOARDING_CURRENT_NOTICE_REQUIRED'});
      return authenticated('submit', application);
    },
    logout: () => revoke(clear()),
    get signedIn() { return session !== null; },
  };
}
