import {networkErrorMessage} from './network-errors.mjs?v=20261124-workspace2';
import {verifyFeatureRequest} from './feature-path-contract.mjs?v=20261215-demand';
import {promotionReadPath} from './promotion-read-contract.mjs';
import {COMMUNITY_ORIGIN,communityRequestSpec,communityMembershipPayload} from './community-contract.mjs?v=20261225-groups';
export const CUSTOMER_ORIGIN = 'https://drpet.kr';
import {legacyOrigin as LEGACY_ONBOARDING_ORIGIN} from '../shared/customer-links.mjs';
export const ONBOARDING_PATH = '/unified-1225/onboarding/';
export const HOSPITAL_MANAGEMENT_ID = /^[0-9]{18}$/u;
const AUTH_ORIGIN = 'https://clgpzcjmchuingefjqfy.supabase.co';
const RPC = '/rest/v1/rpc/doctorpet_onboarding06';
const VERIFIER_KEY = 'doctorpet-onboarding06-email-verifier';
const DIRECT_REGISTRATION_NOTICE_VERSION = 3;
const OFFERWALL_EMAIL_RETURN = 'https://drpet.kr/offerwall/signup/';
const offerwallVerifier = /^[A-Za-z0-9_-]{43}$/u;
const offerwallEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu;
const sha256 = /^[0-9a-f]{64}$/u;
export const isCanonicalUuid = value => typeof value === 'string' && uuid.test(value);
export async function offerwallEmailDigest(email) {
  const value = typeof email==='string'?email.trim().toLowerCase():'';
  if (value.length>254 || !offerwallEmail.test(value)) throw new OnboardingError('이메일 주소를 확인해 주세요.');
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}
const refreshQueues = new WeakMap();
const refreshRejections = new Set(['refresh_token_not_found','refresh_token_already_used','session_not_found',
  'session_expired','user_not_found','user_banned','invalid_grant','invalid_refresh_token','bad_jwt']);

// Serialise rotation across clients in this document and, where supported,
// across same-origin documents. Credentials never form a lock name or URL.
function withRefreshLock(storage, operation) {
  const run = () => globalThis.navigator?.locks?.request
    ? globalThis.navigator.locks.request('doctorpet.operating.session-refresh', operation)
    : operation();
  if (!storage || typeof storage !== 'object') return run();
  const previous = refreshQueues.get(storage) || Promise.resolve();
  const pending = previous.catch(() => {}).then(run);
  refreshQueues.set(storage, pending);
  return pending.finally(() => { if (refreshQueues.get(storage) === pending) refreshQueues.delete(storage); });
}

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
  return (url.origin === CUSTOMER_ORIGIN || url.origin === LEGACY_ONBOARDING_ORIGIN)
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
  };
}

export function createOnboardingClient({
  origin, publishableKey, storage, fetcher = globalThis.fetch, now = Date.now, onExpire = () => {},
}) {
  if (origin !== AUTH_ORIGIN || !/^sb_publishable_[A-Za-z0-9_-]+$/u.test(publishableKey)) throw closed();
  // A clinic service frame may restore only the account of its host room.
  // frameElement is readable only for a same-origin parent. The marker is a UI
  // constraint; neither the room ID nor the account ID grants permissions.
  const frame=globalThis.window?.frameElement;
  const ownerAccount=frame?.dataset?.ownerRoomService==='true' ? (frame.dataset.ownerRoomAccountId||'') : null;
  const SESSION_KEY="doctorpet.operating.tab-session.v1";
  const forget=()=>{try{storage?.removeItem(SESSION_KEY);}catch{}};
  let notice = null;
  let session = null;
  let timer;
  let generation = 0;
  let restoring = null;
  let refreshing = null;
  let detachedIdentity = null;
  let identityChanged = false;

  const validToken = token => typeof token === 'string' && token.length > 0 && token.length <= 16384;
  const record = value => value && ({ token:value.token, expiresAt:value.expiresAt,
    ...(validToken(value.refreshToken) ? {refreshToken:value.refreshToken} : {}) });
  const sameRecord = (a,b) => !!a && !!b && a.token === b.token && a.expiresAt === b.expiresAt &&
    (a.refreshToken || null) === (b.refreshToken || null);
  const retryError = (message='로그인 연결을 다시 확인하고 있습니다. 잠시 후 다시 시도해 주세요.') =>
    Object.assign(new OnboardingError(message,{status:503,code:'SESSION_RETRY_REQUIRED'}),{authRequired:false});
  const loginError = () => Object.assign(new OnboardingError('다시 로그인해 주세요.',{status:401}),{authRequired:true});
  function readSaved() {
    if (!storage) return record(session);
    let raw;
    try { raw=storage.getItem(SESSION_KEY); }
    catch { throw retryError('브라우저의 로그인 저장 공간을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.'); }
    try { return JSON.parse(raw || 'null'); } catch { return null; }
  }
  const validSaved = value => validToken(value?.token) && Number.isFinite(value?.expiresAt);
  function loginDefinitelyRequired() {
    try {
      const saved=readSaved();
      return !validSaved(saved) || (saved.expiresAt<=now() && !validToken(saved.refreshToken));
    } catch { return false; }
  }
  function ownsSaved(snapshot) {
    if (!storage) return !session || sameRecord(record(session),snapshot);
    try { return sameRecord(readSaved(),snapshot); } catch { return false; }
  }
  function dropLocal() { detachedIdentity=session?.authUserId || detachedIdentity;generation++;session=null;clearTimeout(timer); }
  const changedIdentityError = () => Object.assign(new OnboardingError('로그인 계정이 변경되었습니다. 내 회원방을 다시 열어 주세요.',{status:401}),{authRequired:false,identityChanged:true});
  function invalidate(snapshot, active, notify=true) {
    if (active && session !== active) return false;
    // A suspended/BFCache document must never erase a newer tab session.
    if (!ownsSaved(snapshot)) { if (active && session===active) dropLocal();return false; }
    clear();
    if (notify) onExpire();
    return true;
  }
  function assertCurrent(active) {
    if (session !== active || !ownsSaved(record(active))) {
      throw Object.assign(new OnboardingError('로그인 상태가 변경되었습니다. 화면을 다시 열어 주세요.',{status:401}),{authRequired:loginDefinitelyRequired()});
    }
    if (active.expiresAt<=now()) throw validToken(active.refreshToken) ? retryError() : loginError();
  }

  async function send(path, body, token, method = 'POST', requestKey, requestKeyHeader = 'x-idempotency-key') {
    const headers = { apikey: publishableKey };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    if(requestKey) headers[requestKeyHeader]=requestKey;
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
    if (state?.intakeEnabled !== true) throw closed();
    notice = await verifyNotice(await rpc('notice', {}));
    return notice;
  }

  function clear() {
    generation++;
    const previous = session;
    session = null;
    detachedIdentity=null;identityChanged=false;
    forget();
    clearTimeout(timer);
    return previous?.token;
  }

  async function revoke(token) {
    if (!token) return;
    try { await send('/auth/v1/logout?scope=local', undefined, token); }
    catch { /* Session state is already cleared in this tab. */ }
  }

  function scheduleSession(active, delay) {
    clearTimeout(timer);
    const snapshot=record(active);
    const remaining=active.expiresAt-now();
    timer=setTimeout(async()=>{
      if(session!==active || !sameRecord(record(active),snapshot))return;
      if(!ownsSaved(snapshot)){dropLocal();return;}
      if(!validToken(active.refreshToken)){invalidate(snapshot,active);return;}
      try { await refreshSaved(snapshot,generation,active); }
      catch {
        // A temporary Auth outage is not a sign-out. All new private requests
        // still require a valid access token or a successful server refresh.
        if(session===active && ownsSaved(record(active)))scheduleSession(active,30000);
      }
    },delay ?? Math.max(1000,validToken(active.refreshToken)?remaining-60000:remaining));
    timer?.unref?.();
  }

  function useSession(result, current, active=null) {
    const token = result?.access_token;
    if(current!==generation){
      // A password/PKCE result arriving after an explicit logout is a newly
      // issued session, not the replacement already saved by another page.
      if(validToken(token))void revoke(token);
      throw loginError();
    }
    if (!validToken(token) || !isCanonicalUuid(result.user?.id) ||
      result.user.is_anonymous === true || !Number.isFinite(result.expires_in) || result.expires_in <= 0) {
      throw new OnboardingError('로그인 정보를 확인할 수 없습니다.');
    }
    const expiresIn = Math.min(result.expires_in, 2_147_483) * 1000;
    const next={token,expiresAt:now()+expiresIn,refreshToken:validToken(result.refresh_token)?result.refresh_token:null,
      authUserId:result.user.id,email:typeof result.user.email==='string'?result.user.email.trim().slice(0,254):''};
    try { storage?.setItem(SESSION_KEY,JSON.stringify(record(next))); }
    catch { throw retryError('브라우저에 로그인 상태를 저장하지 못했습니다. 저장 공간 설정을 확인해 주세요.'); }
    // Refresh keeps the same authenticated identity; late responses from a
    // separate login still fail the object/generation checks.
    session=active && session===active ? Object.assign(active,next) : next;
    scheduleSession(session);
    return session;
  }

  async function refreshSaved(snapshot,current,active=null) {
    if(refreshing && sameRecord(refreshing.snapshot,snapshot))return refreshing.promise;
    if(!validToken(snapshot?.refreshToken))return null;
    const pending=withRefreshLock(storage,async()=>{
      if(current!==generation || !ownsSaved(snapshot))return null;
      let result;
      try {
        result=await send('/auth/v1/token?grant_type=refresh_token',{refresh_token:snapshot.refreshToken});
      } catch(error) {
        if(current!==generation || !ownsSaved(snapshot))return null;
        // Only an explicit credential rejection ends the session. Rate limits,
        // timeouts and server/network errors retain the refresh credential.
        if([400,401,403].includes(error.status) && refreshRejections.has(error.code)){
          invalidate(snapshot,active,!!active);
          throw loginError();
        }
        throw Object.assign(error,{authRequired:false});
      }
      if(current!==generation || !ownsSaved(snapshot))return null;
      if(!isCanonicalUuid(result?.user?.id) || result.user.is_anonymous===true || !result.user.email_confirmed_at ||
          (active && result.user.id!==active.authUserId)){
        invalidate(snapshot,active,!!active);
        throw loginError();
      }
      if(!validToken(result.refresh_token) || !validToken(result.access_token) || !Number.isFinite(result.expires_in) || result.expires_in<=0)
        throw retryError('로그인 갱신 응답을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return useSession(result,current,active);
    });
    const flight={snapshot,promise:pending};refreshing=flight;
    try { return await pending; }
    finally { if(refreshing===flight)refreshing=null; }
  }

  async function restoreSession() {
    // Retry once only when another same-tab client rotated the stored session
    // during validation. Never restore a token removed by logout.
    for(let attempt=0;attempt<2;attempt++){
      const saved=readSaved();
      if(session && !sameRecord(record(session),saved))dropLocal();
      const current=generation;
      if(!validSaved(saved) || (saved.expiresAt<=now() && !validToken(saved.refreshToken))){clear();return false;}
      if(session && session.expiresAt-now()>60000)return true;
      if(validToken(saved.refreshToken) && saved.expiresAt-now()<=60000){
        try { if(await refreshSaved(saved,current,session))return true; }
        catch(error){if(error.authRequired===true)return false;throw error;}
        continue;
      }
      try {
        const user=await send('/auth/v1/user',undefined,saved.token,'GET');
        if(current!==generation)return false;
        if(!ownsSaved(saved))continue;
        if(!isCanonicalUuid(user?.id)||user.is_anonymous===true||!user.email_confirmed_at){invalidate(saved,session,false);return false;}
        const remaining=saved.expiresAt-now();
        if(remaining<=0)continue;
        useSession({access_token:saved.token,refresh_token:saved.refreshToken,user,expires_in:remaining/1000},current);
        // Auth validates identity; each room/feature still validates permissions.
        return true;
      }catch(error){
        if(current!==generation)return false;
        if(!ownsSaved(saved))continue;
        if([401,403].includes(error.status)){
          if(validToken(saved.refreshToken)){
            try { if(await refreshSaved(saved,current,session))return true; }
            catch(refreshError){if(refreshError.authRequired===true)return false;throw refreshError;}
            continue;
          }
          invalidate(saved,session,false);return false;
        }
        throw Object.assign(error,{authRequired:false});
      }
    }
    if(!readSaved())return false;
    throw retryError();
  }

  async function restore() {
    // An explicit entry restore is followed by a full server-backed room/UI
    // selection; only that boundary accepts a changed account identity.
    identityChanged=false;
    if(restoring)return restoring;
    const pending=restoreSession().then(ok=>{
      if(ok && ownerAccount!==null && (!isCanonicalUuid(ownerAccount)||session?.authUserId!==ownerAccount)){
        // Another account may have legitimately signed in or refreshed in the
        // tab. Discard this frame's view without revoking that account.
        dropLocal();
        identityChanged=true;
        throw changedIdentityError();
      }
      return ok;
    });
    restoring=pending;
    try { return await pending; }
    finally { if(restoring===pending)restoring=null; }
  }

  async function requireSession(minRemaining=0) {
    if(identityChanged)throw changedIdentityError();
    const previousIdentity=session?.authUserId || detachedIdentity;
    if(!session){
      if(!validSaved(readSaved()) || !await restore())throw loginError();
    }
    if(!sameRecord(record(session),readSaved())){
      if(!await restore())throw loginError();
    }
    let active=session;
    if(!active)throw loginError();
    if(active.expiresAt-now()<=Math.max(minRemaining,60000) && validToken(active.refreshToken)){
      const refreshed=await refreshSaved(record(active),generation,active);
      if(!refreshed && !await restore())throw loginError();
      active=session;
    }
    if(!active || active.expiresAt-now()<=minRemaining)throw loginError();
    if(previousIdentity && active.authUserId!==previousIdentity){identityChanged=true;throw changedIdentityError();}
    assertCurrent(active);
    return active;
  }

  async function authFailure(error,active) {
    if(error?.status!==401)return error;
    const snapshot=record(active);
    let required=false;
    if(session===active && ownsSaved(snapshot)){
      try {
        const user=await send('/auth/v1/user',undefined,snapshot.token,'GET');
        if(session===active && sameRecord(record(active),snapshot) && ownsSaved(snapshot) &&
            (!isCanonicalUuid(user?.id)||user.id!==active.authUserId||user.is_anonymous===true||!user.email_confirmed_at))
          required=invalidate(snapshot,active);
      }catch(validationError){
        if(session===active && sameRecord(record(active),snapshot) && ownsSaved(snapshot) && [401,403].includes(validationError.status)){
          if(validToken(snapshot.refreshToken)){
            try { await refreshSaved(snapshot,generation,active); }
            catch(refreshError){required=refreshError.authRequired===true && loginDefinitelyRequired();}
          }else required=invalidate(snapshot,active);
        }
      }
    }else required=loginDefinitelyRequired();
    if(required && !loginDefinitelyRequired())required=false;
    error.authRequired=required;
    if(!required)error.message='현재 서비스의 이용 권한이나 연결 상태를 확인해 주세요. 잠시 후 다시 시도할 수 있습니다.';
    return error;
  }

  async function register({ email, password, role, policyVersionId, noticeSha256 }) {
    if (!notice || session || !['HOSPITAL_OWNER', 'VET'].includes(role)) throw closed();
    const current = generation;
    const latest = await enable();
    if (latest.version < DIRECT_REGISTRATION_NOTICE_VERSION ||
        latest.policyVersionId !== policyVersionId || latest.noticeSha256 !== noticeSha256) {
      throw new OnboardingError(messages.ONBOARDING_CURRENT_NOTICE_REQUIRED, { code: 'ONBOARDING_CURRENT_NOTICE_REQUIRED' });
    }
    await registerPasswordAccount(email, password, current);
  }

  async function registerOfferwallPassword(email, password) {
    if (!storage || session || validSaved(readSaved())) throw new OnboardingError('현재 로그인 상태를 확인해 주세요.');
    if (typeof email !== 'string' || email.length>254 || !offerwallEmail.test(email)) {
      throw new OnboardingError('이메일 주소를 확인해 주세요.');
    }
    if (typeof password !== 'string' || password.length<10 || password.length>128) {
      throw new OnboardingError('비밀번호를 10~128자로 입력해 주세요.');
    }
    await registerPasswordAccount(email, password, generation);
  }

  async function registerPasswordAccount(email, password, current) {
    const settings = await send('/auth/v1/settings', undefined, undefined, 'GET');
    if (current !== generation || settings?.external?.email !== true ||
        settings.disable_signup !== false || settings.mailer_autoconfirm !== true) {
      throw new OnboardingError('운영 가입 설정을 확인 중입니다. 계정 등록을 시작하지 않았습니다.');
    }
    if (validSaved(readSaved())) throw new OnboardingError('기존 로그인 상태를 확인해 주세요.');
    const result = await send('/auth/v1/signup', { email, password, data: {} });
    if (validSaved(readSaved())) {
      void revoke(result?.access_token);
      throw new OnboardingError('기존 로그인 상태를 확인해 주세요.');
    }
    if (!result?.user?.email_confirmed_at || result.user.email?.toLowerCase()!==email.trim().toLowerCase()) {
      void revoke(result?.access_token);
      throw new OnboardingError('계정 등록 후 세션을 확인하지 못했습니다. 기존 계정으로 로그인해 주세요.');
    }
    useSession(result, current);
  }

  async function login(email, password) {
    // Existing-member authentication is independent of new application intake.
    // Auth verifies credentials; status and each feature still authorize on the server.
    // register/submit/notice keep their original enrollment controls.
    void revoke(clear());
    const current = generation;
    const result = await send('/auth/v1/token?grant_type=password', { email, password });
    useSession(result, current);
  }

  async function startOfferwallEmail(email, challenge) {
    if (!storage || session || validSaved(readSaved()) || typeof email !== 'string' ||
        email.length>254 || !offerwallEmail.test(email) || !offerwallVerifier.test(challenge??''))
      throw new OnboardingError('이메일 주소와 로그인 상태를 확인해 주세요.');
    const redirect = new URLSearchParams({redirect_to:OFFERWALL_EMAIL_RETURN});
    await send('/auth/v1/otp?'+redirect, {
      email, create_user:false, code_challenge:challenge, code_challenge_method:'s256',
    });
  }

  async function finishOfferwallEmail({code, verifier, emailDigest, email, otp} = {}) {
    if (!storage || session || validSaved(readSaved()))
      throw new OnboardingError('현재 로그인 상태를 확인해 주세요.');
    const current = generation;
    let result;
    if (typeof code==='string' && /^[A-Za-z0-9_-]{1,256}$/u.test(code) && offerwallVerifier.test(verifier??'') && sha256.test(emailDigest??'')) {
      result = await send('/auth/v1/token?grant_type=pkce', {auth_code:code, code_verifier:verifier});
    } else if (typeof email==='string' && email.length<=254 && offerwallEmail.test(email) &&
               typeof otp==='string' && /^\d{6,10}$/u.test(otp)) {
      result = await send('/auth/v1/verify', {email, token:otp, type:'email'});
    } else throw new OnboardingError('이메일 인증 정보를 확인해 주세요.');
    const matchingEmail = result?.user?.email_confirmed_at &&
      (email ? result.user.email?.toLowerCase()===email.toLowerCase() :
        await offerwallEmailDigest(result.user.email).catch(()=>null)===emailDigest);
    if (!matchingEmail || validSaved(readSaved())) {
      void revoke(result?.access_token);
      throw new OnboardingError('이메일 정보나 기존 로그인 상태를 확인해 주세요.');
    }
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
    const active = await requireSession();
    assertCurrent(active);
    try {
      const result = await rpc(operation, payload, active.token);
      assertCurrent(active);
      return result;
    } catch (error) {
      throw await authFailure(error,active);
    }
  }

  async function adminOperatingRosterExport(kind) {
    if(!['ALL','HOSPITAL','VET'].includes(kind))throw new OnboardingError('회원 유형을 확인해 주세요.');
    const active=await requireSession();
    assertCurrent(active);
    try {
      const result=await send('/rest/v1/rpc/doctorpet_admin_operating_roster_export_v1',{p_kind:kind},active.token);
      assertCurrent(active);
      return result;
    } catch(error){throw await authFailure(error,active);}
  }

  // Scoped read-only operating promotion API. Never returns the bearer token.
  async function promotionRead(operation, options = {}) {
    if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>k!=='subjectId'))throw new OnboardingError('홍보체험단 조회 조건을 확인해 주세요.');
    const path=promotionReadPath(operation,options);
    const active=await requireSession();
    assertCurrent(active);
    try {
      const result=await send(path,undefined,active.token,'GET');
      assertCurrent(active);
      return result;
    } catch(error) {
      throw await authFailure(error,active);
    }
  }

  // Existing operating endpoint only. No automatic retry, no generated consent or request key.
  async function promotionSubmit({requestKey,body}={}) {
    const allowed=['subjectType','subjectId','body','privacyAccepted','privacyNoticeVersion'];
    if(!body||Object.keys(body).some(k=>!allowed.includes(k))||body.subjectType!=='HOSPITAL'||!isCanonicalUuid(body.subjectId)||body.privacyAccepted!==true||body.privacyNoticeVersion!=='dp-promotion-privacy-20261108-v1'||typeof requestKey!=='string'||!/^promotion07:[0-9a-f-]{36}$/i.test(requestKey)||!isCanonicalUuid(requestKey.slice(12)))throw new OnboardingError('신청 내용과 직접 동의를 확인해 주세요.');
    const fields=['title','description','capacity','region','startsAt','endsAt','benefits','requestedBudget'];
    if(!body.body||typeof body.body!=='object'||Array.isArray(body.body)||Object.keys(body.body).some(k=>!fields.includes(k)))throw new OnboardingError('신청 항목을 확인해 주세요.');
    const active=await requireSession(60000);
    assertCurrent(active);
    try {
      const result=await send('/functions/v1/doctorpet-promotion07/promotions/applications',body,active.token,'POST',requestKey);
      if(session!==active)throw new OnboardingError('접수 결과를 확인하지 못했습니다. 상태를 확인해 주세요.');
      return result;
    }catch(error){throw await authFailure(error,active);}
  }

  async function productRequest(path,{method='GET',body,headers={}}={}) {
    const u=new URL(path,origin);
    if(u.origin!==origin||!['/functions/v1/doctorpet-product-request/context','/functions/v1/doctorpet-product-request/applications','/functions/v1/doctorpet-product-request/shipping/context','/functions/v1/doctorpet-product-request/shipping/preview','/functions/v1/doctorpet-product-request/shipping/confirm'].includes(u.pathname)||[...u.searchParams.keys()].some(k=>k!=='hospitalId')||u.searchParams.getAll('hospitalId').length!==1||!isCanonicalUuid(u.searchParams.get('hospitalId'))||!['GET','POST'].includes(method)||method==='POST'&&!['applications','preview','confirm'].includes(u.pathname.split('/').pop())||method==='GET'&&['preview','confirm'].includes(u.pathname.split('/').pop()))throw new OnboardingError('제품 신청 경로를 확인해 주세요.');
    const requestKey=headers['idempotency-key'];
    if(method==='POST'&&u.pathname.endsWith('/applications')&&(!isCanonicalUuid(requestKey)||body?.type!=='PETCURELAY_PRODUCT_REQUEST'||body.consent!==true))throw new OnboardingError('제품 신청 내용과 동의를 확인해 주세요.');
    if(method==='POST'&&u.pathname.includes('/shipping/')&&(!isCanonicalUuid(body?.requestId)||body?.consent!==true||typeof body?.noticeVersion!=='string'))throw new OnboardingError('배송지 확인 내용과 동의를 확인해 주세요.');
    const active=await requireSession(60000);assertCurrent(active);
    try{const result=await send(u.pathname+u.search,body,active.token,method,requestKey,'idempotency-key');assertCurrent(active);return result;}catch(error){throw await authFailure(error,active);}
  }

  async function featureRequest(feature,path, { method = 'GET', body, requestKey, signal } = {}) {
    verifyFeatureRequest(feature,path,{method,body,requestKey});
    if (!/^\/(functions\/v1\/|rest\/v1\/rpc\/)[a-z0-9-]/i.test(path)) {
      throw new Error('요청 경로를 확인해 주세요.');
    }
    const url = new URL(path, origin);
    if (url.origin !== origin || !/^\/(functions\/v1\/|rest\/v1\/rpc\/)/.test(url.pathname)) {
      throw new Error('요청 경로를 확인해 주세요.');
    }
    const active = await requireSession(60000);
    assertCurrent(active);
    const headers = { apikey: publishableKey, authorization: 'Bearer ' + active.token };
    const clinicUpload=feature==='healthClinic'&&url.pathname.endsWith('/upload')&&body instanceof Blob;
    const clinicPhoto=feature==='healthClinic'&&url.pathname.endsWith('/attachment');
    if (body !== undefined) headers['content-type'] = clinicUpload?body.type:'application/json';
    if (requestKey) headers['x-idempotency-key'] = requestKey;
    const ownerRead = method === 'GET' &&
      (url.pathname === '/functions/v1/clinic-owner-site/site' || url.pathname === '/functions/v1/clinic-owner-site/site' + '/context');
    const ownerDraftCommand = method === 'POST' && url.pathname === '/functions/v1/clinic-owner-site/site' && !url.search &&
      (body?.operation === 'RECONCILE' || (body?.operation === undefined && typeof body?.requestKey === 'string'));
    const ownerPhotoRequest=feature==='homepage'&&url.pathname==='/functions/v1/clinic-homepage-media';
    const response = await fetcher(url.href, {
      credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
      method,
      headers,
      body: body === undefined ? undefined : clinicUpload?body:JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal,AbortSignal.timeout(ownerRead || ownerDraftCommand || ownerPhotoRequest || ['healthClinic','homepage_staff'].includes(feature) ? 60000 : 15000)]) : AbortSignal.timeout(ownerRead || ownerDraftCommand || ownerPhotoRequest || ['healthClinic','homepage_staff'].includes(feature) ? 60000 : 15000),
    });
    const data = response.ok&&clinicPhoto?await response.blob():await response.json().catch(() => null);
    assertCurrent(active);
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
      error.code = data?.error?.code ?? ((feature==='healthClinic'||ownerPhotoRequest)&&typeof data?.code==='string'&&/^[A-Z0-9_]{1,96}$/.test(data.code)?data.code:undefined);
      throw await authFailure(error,active);
    }
    return data;
  }

  async function adminCareQuality(clinic, {signal} = {}) {
    if (!/^[0-9]{18}$/.test(clinic||'')) throw new Error('지원하는 병원을 확인해 주세요.');
    const active = await requireSession(); assertCurrent(active);
    const timeout = AbortSignal.timeout(10000);
    const url = new URL('/api/admin/care-quality', 'https://drpet.kr');
    url.searchParams.set('clinic', clinic);
    const response = await fetcher(url.href, {headers:{authorization:'Bearer '+active.token}, cache:'no-store', credentials:'omit',
      redirect:'error', referrerPolicy:'no-referrer', signal:signal?AbortSignal.any([signal,timeout]):timeout});
    assertCurrent(active);
    if(!response.ok){
      const data=await response.json().catch(()=>null);
      if(response.status===404&&data?.error==='CARE_UNCONNECTED')throw Object.assign(new Error('건강관리실 연결 확인 전'),{code:'CARE_UNCONNECTED'});
      throw new Error('건강관리실 운영 통계를 불러오지 못했습니다.');
    }
    return response.json();
  }

  async function adminOfferwallSummary() {
    const active = await requireSession();
    assertCurrent(active);
    const response = await fetcher('https://drpet.kr/api/admin/offerwall-test-summary', {
      headers:{authorization:'Bearer '+active.token}, credentials:'omit', cache:'no-store',
      redirect:'error', referrerPolicy:'no-referrer', signal:AbortSignal.timeout(10000)
    });
    assertCurrent(active);
    if (!response.ok) throw Error('시험 적립 조회 실패');
    return response.json();
  }

  async function operatingOfferwallRequest(operation, {body, signal, month} = {}) {
    const routes = {profile:'/profile', join:'/unified-1225/join', tnk:'/missions/tnk.web/list', performance:'/performance'};
    if (!Object.hasOwn(routes, operation) || (operation === 'join') !== (body !== undefined)) {
      throw new OnboardingError('오퍼월 요청을 확인해 주세요.');
    }
    if ((operation !== 'performance' && month !== undefined) ||
        (operation === 'performance' && (typeof month !== 'string' ||
          !/^(?!0000)[0-9]{4}-(0[1-9]|1[0-2])$/.test(month) || month.slice(0,4) > '9998'))) {
      throw new OnboardingError('조회할 연도와 월을 확인해 주세요.');
    }
    const query = operation === 'performance' ? '?'+new URLSearchParams({month}) : '';
    const active = await requireSession();
    assertCurrent(active);
    const headers = {authorization:'Bearer '+active.token, apikey:publishableKey};
    if (body !== undefined) headers['content-type'] = 'application/json';
    const timeout = AbortSignal.timeout(12000);
    const response = await fetcher(origin+'/functions/v1/offerwall-member'+routes[operation]+query, {
      method:['profile','performance'].includes(operation)?'GET':'POST', headers, body:body===undefined?undefined:JSON.stringify(body),
      credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
      signal:signal?AbortSignal.any([signal,timeout]):timeout,
    });
    const value = await response.json().catch(()=>null);
    assertCurrent(active);
    if (!response.ok) throw new OnboardingError('오퍼월 요청을 처리하지 못했습니다.', {
      status:response.status, code:value?.error??value?.state,
    });
    return value;
  }

  async function ownerTnkTestRequest(roomId, operation, signal) {
    if (!isCanonicalUuid(roomId) || !['status','launch'].includes(operation)) throw new Error('원장 시험 요청을 확인해 주세요.');
    const url = new URL('/api/rewards/tnk/owner-test/'+operation, 'https://drpet.kr');
    url.searchParams.set('room', roomId);
    const active = await requireSession(60000);
    assertCurrent(active);
    const timeout = new AbortController();
    const abort = () => timeout.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, {once:true});
    const timer = setTimeout(abort,18000);
    try {
      const result = await fetcher(url.href, {method:operation==='launch' ? 'POST' : 'GET',
        headers:{authorization:'Bearer '+active.token}, credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
        cache:'no-store', signal:timeout.signal});
      assertCurrent(active);
      return result;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort',abort);
    }
  }

  async function directCareOwnerRequest(clinic,id,path,{method='GET',body,headers:provided={},signal,message,view,cursor,before}={}){
    if(!/^[0-9]{18}$/.test(clinic||''))throw new Error('지원하는 동물병원 주소를 확인해 주세요.');
    const chatOrigin='https://drpet.kr', query=new URLSearchParams({clinic});
    let target='/api/direct-care/owner/rooms';
    if(path==='/bookings'||path==='/news'){
      if(id!==null||!['GET','POST'].includes(method)||(method==='GET'&&body!==undefined)||(method==='POST'&&typeof body!=='string')) throw new Error('병원 관리 요청을 확인해 주세요.');
      if(view!==undefined){
        if(path!=='/bookings'||method!=='GET'||!['pending','today','all'].includes(view))throw new Error('예약 목록을 확인해 주세요.');
        query.set('view',view);
      }
      if(cursor!==undefined){
        if(path!=='/bookings'||method!=='GET'||typeof cursor!=='string'||cursor.length>300||!cursor)throw new Error('예약 목록 위치를 확인해 주세요.');
        query.set('cursor',cursor);
      }
      if(before!==undefined){
        if(path!=='/news'||method!=='GET'||!Number.isSafeInteger(before)||before<=0)throw new Error('소식 목록 위치를 확인해 주세요.');
        query.set('before',String(before));
      }
      target='/api/direct-care/owner'+path;
    }else if(path==='/intake-cases'){
      if(id!==null||method!=='POST'||typeof body!=='string')throw new Error('예약 문진 목록 요청을 확인해 주세요.');
      target='/api/direct-care/owner/intake-cases';
    }else if(path==='/archived'){
      if(id!==null||method!=='GET'||body!==undefined)throw new Error('숨긴 보호자 목록 요청을 확인해 주세요.');
      target='/api/direct-care/owner/archived';
    }else if(path==='/conversations'){
      if(id!==null||method!=='GET'||body!==undefined)throw new Error('대화 목록 요청을 확인해 주세요.');
      target='/api/direct-care/owner/conversations';
    }else if(path==='/read'){
      if(!/^pair-[a-f0-9]{32}$/.test(id||'')||!/^[a-f0-9-]{36}$/.test(message||'')||method!=='POST'||body!==undefined)throw new Error('읽음 요청을 확인해 주세요.');
      query.set('room',id);query.set('message',message);target='/api/direct-care/owner/read';
    }else if(path==='/archive'){
      if(!/^pair-[a-f0-9]{32}$/.test(id||'')||!['POST','DELETE'].includes(method)||body!==undefined)throw new Error('목록 숨기기 요청을 확인해 주세요.');
      query.set('room',id);target='/api/direct-care/owner/archive';
    }else if(id!==null){
      if(!/^pair-[a-f0-9]{32}$/.test(id||'')||typeof path!=='string'||!/^\/api\/(?:chat-text|voice-preview|pet-cards|bookings|news|intake-summary|messages(?:\?id=[a-f0-9-]{36})?|media(?:\/[a-f0-9-]{36})?)$/.test(path)||!['GET','POST','DELETE'].includes(method)||(path==='/api/chat-text'&&(method!=='GET'||body!==undefined)))throw new Error('보호자 대화 주소를 확인해 주세요.');
      if(path==='/api/intake-summary'&&(!['GET','POST'].includes(method)||(method==='GET'&&body!==undefined)||(method==='POST'&&typeof body!=='string')))throw new Error('문진 요약 요청을 확인해 주세요.');
      if(path==='/api/voice-preview'&&(method!=='POST'||!(body instanceof Blob)||!body.size||body.size>12*1024*1024||!['audio/webm','audio/ogg','audio/mp4'].includes(body.type)||new Headers(provided).get('content-type')!==body.type))throw new Error('녹음 파일 형식을 확인해 주세요.');
      if((path==='/api/bookings'||path==='/api/news')&&(!['GET','POST'].includes(method)||(method==='GET'&&body!==undefined)))throw new Error('진료예약과 병원 소식 요청을 확인해 주세요.');
      query.set('room',id);query.set('side','owner');
      const u=new URL(path,chatOrigin);const m=u.searchParams.get('id');if(m)query.set('id',m);
      target='/api/direct-care/chat'+u.pathname.slice(4);
    }else if(path!==null||method!=='GET'||body!==undefined)throw new Error('보호자 목록 요청을 확인해 주세요.');
    const forwarded=new Headers();
    for(const key of ['content-type','x-media-bytes','x-media-id']){const value=new Headers(provided).get(key);if(value!==null)forwarded.set(key,value);}
    const intakeCase=new Headers(provided).get('x-doctorpet-intake-case');
    if(intakeCase!==null){
      if(path!=='/api/intake-summary'||!['GET','POST'].includes(method)||!/^(?:booking:)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(intakeCase))throw new Error('문진 선택을 확인해 주세요.');
      forwarded.set('x-doctorpet-intake-case',intakeCase);
    }
    const active=await requireSession(60000);assertCurrent(active);
    forwarded.set('authorization','Bearer '+active.token);
    const timeout=AbortSignal.timeout(method==='POST'&&target.endsWith('/media')?180000:target.endsWith('/voice-preview')?70000:18000);
    const response=await fetcher(chatOrigin+target+'?'+query,{method,body,headers:forwarded,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,timeout]):timeout});
    assertCurrent(active);
    return response;
  }

  // Reuse the operating member session, keeping its bearer inside this client.
  // Cloudflare independently rechecks the current Supabase membership on every request.
  async function communityRequest(operation, payload = {}, {signal} = {}) {
    const spec = communityRequestSpec(operation, payload);
    const active = await requireSession();
    assertCurrent(active);
    const headers = {...spec.headers,authorization:'Bearer '+active.token};
    if (spec.json !== undefined) headers['content-type']='application/json';
    const timeout = AbortSignal.timeout(['upload','download','trial_host_upload','trial_host_download','enterprise_media_upload','enterprise_media_download','workspace_media_upload','workspace_media_download'].includes(operation) ? 120000 : 20000);
    const response = await fetcher(COMMUNITY_ORIGIN + spec.path, {
      method:spec.method,headers,body:spec.json === undefined ? spec.body : JSON.stringify(spec.json),
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
      signal:signal ? AbortSignal.any([signal,timeout]) : timeout,
    });
    assertCurrent(active);
    if (!response.ok) {
      const data = await response.json().catch(()=>null);
      assertCurrent(active);
      const messages = {401:'로그인이 만료됐습니다. 다시 로그인해 주세요.',403:'이 소모임에 참여할 권한을 확인해 주세요.',
        404:'첨부파일이나 대화를 찾을 수 없습니다.',409:'이전 전송 결과를 확인해 주세요.',413:'첨부파일 크기를 줄여 주세요.',
        415:'지원하는 사진·문서·음성 파일을 선택해 주세요.',429:'요청이 많습니다. 잠시 후 다시 시도해 주세요.',
        503:'소모임 서버 연결이 지연됩니다. 잠시 후 다시 시도해 주세요.'};
      const code=typeof data?.error==='string'?data.error:data?.error?.code||data?.code||'';
      const workspaceMessages={COMMUNITY_TRIAL_CONTACT_ALREADY_CONNECTED:'이미 연결된 회원 대화가 있습니다. 내 대화 목록에서 확인해 주세요.',COMMUNITY_TRIAL_EXPIRED:'체험 기간이 끝났습니다. 초대한 분에게 확인해 주세요.',COMMUNITY_TRIAL_REVOKED:'종료된 체험입니다.',TRIAL_ALREADY_CLAIMED:'회원 대화로 전환되었습니다. 내 목록을 새로고침해 주세요.',WORKSPACE_OWNER_REQUIRED:'방장 또는 작성자만 변경할 수 있습니다.',WORKSPACE_ITEM_CHANGED:'내용이 변경되었습니다. 새로고침한 뒤 다시 확인해 주세요.',WORKSPACE_ITEM_UNAVAILABLE:'종료되었거나 현재 참여 후 확인할 수 없는 내용입니다.',WORKSPACE_POLL_UNAVAILABLE:'투표가 종료되었거나 참여할 수 없습니다.',WORKSPACE_DEADLINE_PASSED:'마감 시간이 지났습니다.',WORKSPACE_REQUEST_CONFLICT:'이전 요청 결과를 새로고침하여 확인해 주세요.',WORKSPACE_BAD_INPUT:'등록할 내용과 선택지를 확인해 주세요.',WORKSPACE_BAD_DATE:'날짜와 시간 순서를 확인해 주세요.',WORKSPACE_BAD_LINK:'https로 시작하는 지도·예약 링크를 입력해 주세요.'};
      if(spec.path==='/api/marketplace/command'){
        const marketErrors={MARKET_INVALID:'장터 등록 내용을 확인해 주세요. 제목, 설명, 분류, 가격을 확인하세요.',MARKET_PRIVATE_TEXT_INVALID:'글에서 연락처, 외부 링크, 계좌번호를 빼고 다시 등록해 주세요.',MARKET_PHOTO_INVALID:'사진 형식을 처리하지 못했습니다. 다른 JPG·PNG·WebP 사진을 선택해 주세요.',MARKET_BODY_LIMIT:'사진 용량을 줄여 주세요.',MARKET_CLOSED:'중고장터가 아직 열리지 않았습니다.',MARKET_NOT_FOUND:'등록한 물품이나 사진을 찾지 못했습니다.',MARKET_REQUEST_CONFLICT:'이전 임시저장 내용을 확인해 주세요.'};
        throw await authFailure(new OnboardingError(marketErrors[code] || (response.status===403?'장터 이용 권한을 확인해 주세요.':'장터 요청을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.'),{status:response.status,code}),active);
      }
      throw await authFailure(new OnboardingError(networkErrorMessage(code) || workspaceMessages[code] || messages[response.status] || '소모임 요청을 완료하지 못했습니다.', {
        status:response.status,code,
      }),active);
    }
    const data = spec.blob ? await response.blob() : await response.json();
    assertCurrent(active);
    return data;
  }

  async function seminarLaunch(op,payload={}) {
    if(!['list','upload','approve','withdraw','asset','live','report','settlement','review','join','questions','question','followup','record_estimate','staff_invite','staff_accept','staff_complete','followup_mark','profile','share_report','followup_batch','materials_save','material','detail','company_profile_save','company_profile_approve','history','followup_status_list','followup_status_set','clone_campaign'].includes(op)) throw new OnboardingError('세미나 요청을 확인해 주세요.');
    const active=await requireSession(); assertCurrent(active);
    const headers={apikey:publishableKey,authorization:'Bearer '+active.token};
    const form=payload instanceof FormData;
    if(!form)headers['content-type']='application/json';
    const r=await fetcher(origin+'/functions/v1/doctorpet-seminar-launch?op='+op,{
      method:'POST',headers,body:form?payload:JSON.stringify(payload),
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(45000),
    });
    if(!r.ok){const x=await r.json().catch(()=>null);throw await authFailure(new OnboardingError(x?.error||'세미나 요청을 완료하지 못했어요.',{status:r.status}),active);}
    const out=op==='asset'||(op==='material'&&payload.kind==='pdf')?await r.blob():await r.json();assertCurrent(active);return out;
  }

  async function seminarParticipation(payload={}) {
    const active=await requireSession();assertCurrent(active);
    const response=await fetcher(origin+'/functions/v1/doctorpet-clinic-participation',{
      method:'POST',headers:{apikey:publishableKey,authorization:'Bearer '+active.token,'content-type':'application/json'},
      body:JSON.stringify(payload),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(35000),
    });
    const x=await response.json().catch(()=>null);assertCurrent(active);
    if(!response.ok)throw new OnboardingError(x?.error||'병원 참여 기록을 불러오지 못했어요.',{status:response.status});
    return x;
  }

  async function vetPersonalHome(payload) {
    const active=await requireSession();assertCurrent(active);
    const response=await fetcher(origin+'/functions/v1/doctorpet-vet-personal-home',{
      method:'POST',headers:{apikey:publishableKey,authorization:'Bearer '+active.token,'content-type':'application/json'},
      body:JSON.stringify(payload),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(25000),
    });
    const x=await response.json().catch(()=>null);assertCurrent(active);
    if(!response.ok)throw await authFailure(new OnboardingError(x?.error||'홈페이지 초안을 열지 못했어요.',{status:response.status}),active);
    return x;
  }

  async function vetCare(payload) {
    const active=await requireSession();assertCurrent(active);
    const response=await fetcher(origin+'/functions/v1/doctorpet-vet-care',{
      method:'POST',headers:{apikey:publishableKey,authorization:'Bearer '+active.token,'content-type':'application/json'},
      body:JSON.stringify({...payload,mode:'vet'}),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(25000),
    });
    const x=await response.json().catch(()=>null);assertCurrent(active);
    if(!response.ok)throw await authFailure(new OnboardingError(x?.error||'상담함을 열지 못했어요.',{status:response.status}),active);
    return x;
  }

  async function careers(operation, payload = {}) {
    const endpoint = { guestChatOwner:'doctorpet_career_guest_chat_owner',resume:'doctorpet_career_resume',applyResume:'doctorpet_career_apply_resume',guestInbox:'doctorpet_career_guest_inbox',myApplications:'doctorpet_career_my_applications',reopen:'doctorpet_career_reopen',publish:'doctorpet_career_publish', apply:'doctorpet_career_apply', inbox:'doctorpet_career_inbox', previewClinic:'doctorpet_career_preview_clinic',mobileOptions:'doctorpet_career_mobile_options',setMobile:'doctorpet_career_set_public_mobile',myApplication:'doctorpet_career_my_application',chat:'doctorpet_career_chat',chatFiles:'doctorpet_career_chat_files' }[operation];
    if (!['guestChatOwner','resume','applyResume','guestInbox','myApplications','reopen','publish','apply','inbox','previewClinic','mobileOptions','setMobile','myApplication','chat','chatFiles'].includes(operation)) throw new OnboardingError('지원 요청을 확인해 주세요.',{status:400});
    const active = await requireSession();
    assertCurrent(active);
    try {
      const result = await send('/rest/v1/rpc/'+endpoint,payload,active.token);
      assertCurrent(active);
      return result;
    } catch(error) {
      throw await authFailure(error,active);
    }
  }

  async function hqSpotlight(operation,payload={}) {
    if(!['list','manage','save','hide'].includes(operation))throw new OnboardingError('운영팀 공지 요청을 확인해 주세요.');
    const active=await requireSession();assertCurrent(active);
    try{const data=await send('/rest/v1/rpc/doctorpet_hq_spotlight',{p_operation:operation,p_payload:payload},active.token);assertCurrent(active);return data;}
    catch(error){throw await authFailure(error,active);}
  }

  async function communityMembership(operation, payload = {}, {signal} = {}) {
    const input=communityMembershipPayload(operation,payload);
    const active=await requireSession();
    assertCurrent(active);
    const timeout=AbortSignal.timeout(20000);
    const response=await fetcher(origin+'/rest/v1/rpc/doctorpet_community',{
      method:'POST',headers:{apikey:publishableKey,authorization:'Bearer '+active.token,'content-type':'application/json'},
      body:JSON.stringify({p_operation:operation,p_payload:input}),
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
      signal:signal ? AbortSignal.any([signal,timeout]) : timeout,
    });
    const data=await response.json().catch(()=>null);
    assertCurrent(active);
    if (!response.ok) {
      const code=typeof data?.message==='string' && /^(COMMUNITY_|BUSINESS_|ONBOARDING_|WORKSPACE_|LIBRARY_|ORG_|BOARD_|SUPPORT_|HW_|VN_|ES_|HUB_)/.test(data.message) ? data.message : data?.code;
      const detail={ORG_CONTACT_SCOPE_REQUIRED:'기업을 선택해 새 초대를 만들어 주세요. 소속 기업이 여러 곳이면 내 네트워크에서 연결할 기업을 선택해 주세요.',ORG_PERMISSION_REQUIRED:'이 업무를 이용할 권한이 없습니다. 소속 원장 또는 기업 관리자에게 확인해 주세요.',ORG_VERSION_CHANGED:'다른 관리자가 권한을 변경했습니다. 새로고침 후 다시 확인해 주세요.',ORG_INVITATION_UNAVAILABLE:'직원 초대가 만료되거나 회수되었습니다. 새 초대를 받아 주세요.',ORG_EXISTING_MEMBERSHIP_REVIEW_REQUIRED:'기존 가입 상태를 먼저 확인해야 합니다. 닥터펫 관리자에게 문의해 주세요.',SUPPORT_CHAT_REQUIRED:'무료지원센터의 해당 요청에서 1:1 대화를 열어 주세요.',SUPPORT_REVIEW_REQUIRED:'무료지원센터에서 기업 연결 상태를 변경해 주세요.',BOARD_PUBLISH_PERMISSION_REQUIRED:'행사·채용 게시 권한은 소속 관리자에게 확인해 주세요.',COMMUNITY_INVITATION_UNAVAILABLE:'초대 링크가 만료되었거나 모임이 종료되었습니다. 새 링크를 받아 주세요.',
        COMMUNITY_INVITEE_ROLE_FORBIDDEN:'이 초대에 참여할 수 있는 회원 유형을 확인해 주세요.',COMMUNITY_KIND_FORBIDDEN:'현재 회원 유형으로 만들 수 없는 모임입니다.',
        COMMUNITY_PAIR_OCCUPIED:'이미 다른 기업과 연결된 1:1 대화입니다. 내 기업 초대 링크로 참여해 주세요.',
        COMMUNITY_ENTERPRISE_REQUIRED:'승인된 기업 회원 정보와 기업 연결 상태를 확인해 주세요.',COMMUNITY_ENTERPRISE_ROOM_REQUIRED:'해당 기업의 담당자가 먼저 이 방·모임에 참여해야 합니다.',
        COMMUNITY_COMMERCIAL_GRANT_REQUIRED:'이 활동에 필요한 이용 권한이 없습니다. 닥터펫에 신청해 주세요.',COMMUNITY_COMMERCIAL_GRANT_CHANGED:'이용 권한이 변경되었거나 만료되었습니다. 권한 내역을 다시 확인해 주세요.',
        COMMUNITY_APPLICATION_ALREADY_DECIDED:'이미 검토가 끝난 신청입니다. 신청 내역을 새로고침해 주세요.',COMMUNITY_INVALID_EXPIRY:'이용 기간은 현재부터 1년 이내로 입력해 주세요.',
        COMMUNITY_CONTACT_ARCHIVED:'종료된 1:1 대화입니다. 초대한 원장·수의사에게 확인해 주세요.',COMMUNITY_PARENT_OWNER_REQUIRED:'소속 모임의 방장만 지부·분과를 만들 수 있습니다.',COMMUNITY_INVALID_DESTINATION:'https로 시작하는 상세 안내 링크를 입력해 주세요.',
        COMMUNITY_OWNER_REQUIRED:'방장만 할 수 있는 작업입니다.',COMMUNITY_OWNER_CANNOT_LEAVE:'방장은 모임 종료 메뉴를 이용해 주세요.',
        COMMUNITY_MEMBERSHIP_CHANGED:'소모임 참여 상태가 바뀌었습니다. 목록에서 다시 열어 주세요.',
        COMMUNITY_REQUEST_CONFLICT:'이전 요청과 내용이 다릅니다. 결과를 확인한 뒤 다시 시도해 주세요.',
        COMMUNITY_INVITATION_CHANGED:'이전 초대 링크를 사용할 수 없습니다. 새 링크를 만들어 주세요.',
        BUSINESS_CAPABILITY_REQUIRED:'이 기능의 기업 이용 권한이 필요합니다. 기업 권한 관리에서 승인 범위와 기간을 확인해 주세요.',
        BUSINESS_CAMPAIGN_GRANT_REQUIRED:'이 캠페인 유형의 이용 권한이 필요합니다. 닥터펫에 신청해 주세요.',
        BUSINESS_CAMPAIGN_UNAVAILABLE:'이 캠페인이 종료되었거나 현재 참여할 수 없습니다.',
        BUSINESS_CAMPAIGN_EXPIRED:'캠페인 종료일을 확인해 주세요.',BUSINESS_CAMPAIGN_FULL:'캠페인 모집 수량이 모두 찼습니다.',
        BUSINESS_ALREADY_APPLIED:'이미 신청한 캠페인입니다. 신청 내역에서 확인해 주세요.',
        BUSINESS_VERSION_CHANGED:'다른 곳에서 내용이 변경됐습니다. 새로고침한 뒤 최신 내용을 확인해 주세요.',
        BUSINESS_TARGET_UNAVAILABLE:'기업이나 상품이 비공개 또는 종료 상태입니다. 기업관에서 다시 확인해 주세요.',
        BUSINESS_INQUIRY_FORBIDDEN:'현재 이 문의를 볼 수 있는 권한이 없습니다. 닥터펫에 확인해 주세요.',
        BUSINESS_INQUIRY_CLOSED:'종료된 문의입니다. 새 문의를 남겨 주세요.',
        BUSINESS_CHAT_REVIEW_REQUIRED:'기업과의 직접 대화는 닥터펫의 연결 승인과 해당 기업의 이용 권한이 필요합니다.',
        BUSINESS_CLINICAL_MEMBER_REQUIRED:'승인된 병원·수의사 회원으로 신청할 수 있습니다.',
        BUSINESS_UPLOAD_LIMIT:'오늘 올릴 수 있는 자료 수를 넘었습니다. 잠시 후 다시 시도해 주세요.',
        BUSINESS_SUPPORT_CLOSED:'이 상담방의 참여 상태가 변경됐습니다. 관리자에게 확인해 주세요.'};
      const fallback={400:'입력 내용을 확인해 주세요.',401:'로그인이 만료됐습니다. 다시 로그인해 주세요.',
        403:'회원 상태와 소모임 참여 권한을 확인해 주세요.',409:'소모임 상태가 변경되었습니다. 목록을 새로 확인해 주세요.',429:'요청이 많습니다. 잠시 후 다시 시도해 주세요.'};
      throw await authFailure(new OnboardingError(networkErrorMessage(code) || detail[code] || fallback[response.status] || '소모임 요청을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.',{status:response.status,code}),active);
    }
    if (!data || typeof data!=='object' || Array.isArray(data)) throw new OnboardingError('소모임 서버 응답을 확인할 수 없습니다.',{status:503});
    return data;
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


  async function deskRequest(path, {method,body,requestKey,signal,query}={}) {
    const routes = {"GET":["/enterprise/applications","/enterprise/availability","/unified-1225/admin/applications","/unified-1225/admin/alerts","/unified-1225/admin/summary","/unified-1225/admin/inquiry","/clinic/inquiries"],"POST":["/enterprise/signup","/enterprise/entry","/enterprise/banner","/enterprise/reapply","/unified-1225/admin/decision","/unified-1225/admin/alerts/read","/unified-1225/admin/triage","/director/ask","/clinic/inquiry"]};
    const queryKeys = {"/enterprise/applications":["before","limit","kind","status","enterprise_id"],"/enterprise/availability":["placement","starts_on","ends_on","enterprise_id"],"/unified-1225/admin/applications":["before","limit","kind","status"],"/unified-1225/admin/alerts":["before","limit","unread","priority","state"],"/unified-1225/admin/summary":[],"/unified-1225/admin/inquiry":["id"],"/clinic/inquiries":["clinic_id","limit","before"]};
    const verb = routes.GET.includes(path) ? 'GET' : routes.POST.includes(path) ? 'POST' : null;
    if (!verb || (method !== undefined && method !== verb) ||
        (verb === 'GET' && (body !== undefined || requestKey !== undefined)) ||
        (verb === 'POST' && (query !== undefined || !body || typeof body !== 'object' || Array.isArray(body))) ||
        ((path === '/enterprise/reapply' || requestKey !== undefined) && !isCanonicalUuid(requestKey))) {
      throw new OnboardingError('요청 경로와 입력값을 확인해 주세요.', {code:'invalid_request'});
    }
    const params = new URLSearchParams();
    if (query !== undefined) {
      if (!query || typeof query !== 'object' || ![Object.prototype,null].includes(Object.getPrototypeOf(query))) {
        throw new OnboardingError('조회 조건을 확인해 주세요.', {code:'invalid_query'});
      }
      for (const [name,value] of Object.entries(query)) {
        if (!queryKeys[path].includes(name) ||
            !(typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value))) {
          throw new OnboardingError('조회 조건을 확인해 주세요.', {code:'invalid_query'});
        }
        params.set(name,String(value));
      }
    }
    const suffix = params.size ? '?' + params.toString() : '';
    const payload = verb === 'POST' ? JSON.stringify(body) : undefined;
    const active = await requireSession(60000);
    assertCurrent(active);
    const headers = new Headers({accept:'application/json',authorization:'Bearer '+active.token});
    if (verb === 'POST') headers.set('content-type','application/json');
    if (requestKey !== undefined) headers.set('x-idempotency-key',requestKey);
    const timeout = AbortSignal.timeout(15000);
    const response = await fetcher(CUSTOMER_ORIGIN + '/api/drpet-desk/v1' + path + suffix, {
      method:verb, headers, body:payload, cache:'no-store', credentials:'omit',
      redirect:'error', referrerPolicy:'no-referrer', signal:signal ? AbortSignal.any([signal,timeout]) : timeout
    });
    assertCurrent(active);
    const result = await response.json().catch(() => null);
    assertCurrent(active);
    if (!response.ok || !result || typeof result !== 'object' || result.ok === false) {
      const code = result?.error?.code ?? result?.code ?? result?.error;
      throw new OnboardingError('요청을 처리하지 못했습니다.', {
        status:response.status, code:typeof code === 'string' && /^[A-Za-z0-9_]{1,80}$/.test(code) ? code : 'desk_error'
      });
    }
    return result;
  }
  return {
    deskRequest, enable, login, register, exchange, hospital, hospitals, restore, adminOfferwallSummary, adminCareQuality, adminOperatingRosterExport, promotionRead, promotionSubmit, productRequest, featureRequest, communityRequest, communityMembership, hqSpotlight, careers, directCareOwnerRequest, ownerTnkTestRequest, operatingOfferwallRequest, registerOfferwallPassword, startOfferwallEmail, finishOfferwallEmail,
    async platformRequest(operation,payload={}, {requestKey}={}) {
      const response=await featureRequest('platform','/functions/v1/doctorpet-platform',{
        method:'POST',body:{operation,payload},...(requestKey===undefined?{}:{requestKey}),
      });
      if(response?.ok!==true||!Object.hasOwn(response,'result'))throw new OnboardingError('서버 응답을 확인할 수 없습니다.');
      return response.result;
    },
    status: () => authenticated('status'),
    referralAvailability: () => rpc('availability', {}),
    ensureMemberReferralLink: () => authenticated('ensure_referral_link'),
    seminarLaunch,
    seminarParticipation,
    vetPersonalHome,
    vetCare,
    adminRoomAccess: () => authenticated('admin_room_access'),
    adminReviewQueue: () => authenticated('queue'),
    adminReviewApplication: payload => authenticated('review', payload),
    submit: application => authenticated('submit', application),
    async enterpriseAds(operation,payload) {
      if(!['list','submit'].includes(operation))throw new OnboardingError('광고 신청 요청을 확인해 주세요.',{status:400});
      const active=await requireSession();assertCurrent(active);
      try{
        const response=await send('/rest/v1/rpc/doctorpet_enterprise_ads',{p_operation:operation,p_payload:payload},active.token);
        assertCurrent(active);return response;
      }catch(error){throw await authFailure(error,active);}
    },
    enterpriseRoom: roomId => authenticated('enterprise_room', {roomId}),
    enterpriseCampaignDraftList: roomId => authenticated('enterprise_campaign_draft_list',{roomId}),
    enterpriseCampaignDraftOpen: (roomId,recordId) => authenticated('enterprise_campaign_draft_open',{roomId,recordId}),
    enterpriseCampaignDraftCreate: (roomId,requestKey,body) => authenticated('enterprise_campaign_draft_create',{roomId,requestKey,body}),
    enterpriseCampaignDraftEdit: (roomId,recordId,expectedVersion,body) => authenticated('enterprise_campaign_draft_edit',{roomId,recordId,expectedVersion,body}),
    enterpriseInquiryList: roomId => authenticated('enterprise_inquiry_list', {roomId}),
    enterpriseInquirySubmit: (roomId, payload) => authenticated('enterprise_inquiry_submit', {...payload,roomId}),
    adminEnterpriseInquiryList: roomId => authenticated('admin_enterprise_inquiry_list', {roomId}),
    enterpriseInquiryAssignedRooms: () => authenticated('admin_enterprise_inquiry_rooms'),
    logout: () => revoke(clear()),
    get signedIn() { return session !== null; },
    // Display-only identity from the authenticated server response. Never expose credentials or infer authorization.
    get accountEmail() { return session && session.expiresAt > now() ? session.email : ""; },
    get accountId() { return session && session.expiresAt > now() ? session.authUserId : ""; },
  };
}
