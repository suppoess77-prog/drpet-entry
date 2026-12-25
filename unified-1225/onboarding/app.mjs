import { OPERATING_ORIGIN, PUBLISHABLE_KEY } from '../config.mjs';
import {
  CUSTOMER_ORIGIN, HOSPITAL_MANAGEMENT_ID, OnboardingError, createOnboardingClient,
  isCanonicalUuid, onboardingAddress, readEmailCallback,
} from './client.mjs?v=20261120-public-referral';
import { referralFromSearch, withSignupReferral } from './signup-referral.mjs?v=20261124-business2';

const OWNER = 'HOSPITAL_OWNER';
const VET = 'VET';
const $ = id => document.getElementById(id);
const authForm = $('entry-form');
const applicationForm = $('application-form');
const auth = authForm.elements;
const application = applicationForm.elements;
const panels = ['auth-card', 'application-card', 'pending-card', 'context-card'];
const url = new URL(location.href);
let referralLinkPresent = false;
let referralToken = null;

function captureSignupReferral(address) {
  if (!address.searchParams.has('ref')) return;
  referralLinkPresent = true;
  const clean = new URL(address);
  clean.searchParams.delete('ref');
  try { history.replaceState(null, '', clean.pathname + clean.search + clean.hash); }
  catch { return; }
  if (address.origin !== CUSTOMER_ORIGIN || address.pathname !== '/unified-1225/onboarding/' ||
      address.searchParams.getAll('mode').join(',') !== 'signup' || address.hash ||
      ['code','error','error_code','error_description','access_token','refresh_token','token_hash']
        .some(key => address.searchParams.has(key))) return;
  const roles = address.searchParams.getAll('role');
  if (roles.length > 1 || (roles.length && ![OWNER, VET].includes(roles[0]))) return;
  try { referralToken = referralFromSearch(address.search); }
  catch { /* Do not silently downgrade an invalid referral to no referral. */ }
}

async function requireSignupReferralLink() {
  if (!referralLinkPresent) return;
  if (!referralToken) {
    throw new OnboardingError('현재 이 추천 링크로 가입할 수 없습니다. 추천 링크를 다시 확인해 주세요.');
  }
  await client.requireSignupReferralLink();
}
const approvalLabels = {
  SUBMITTED: '가입 신청이 접수됐습니다. 운영자 심사를 기다리고 있습니다.',
  REVIEWING: '운영자가 신청과 자격정보를 확인하고 있습니다.',
  REJECTED: '가입 신청이 승인되지 않았습니다. 운영팀에 문의해 주세요.',
  APPROVED: '승인된 계정과 연결 공간을 확인하고 있습니다.',
};

let client;
let currentNotice = null;
let matchedHospital = null;
let mode = 'login';
let view = null;
let busy = false;
let callbackCode = null;
let callbackError = null;
let requestedRole = url.searchParams.get('role') === VET ? VET : OWNER;

function message(text, isError = false) {
  const output = $('entry-status');
  output.textContent = text;
  output.classList.toggle('error', isError);
  output.hidden = !text;
}

function show(next) {
  view = next;
  for (const panel of panels) $(panel).hidden = panel !== next;
  $('notice-card').hidden = !currentNotice || !(next === 'application-card' || (next === 'auth-card' && mode === 'signup'));
  $('refresh-status').hidden = !client?.signedIn;
  $('logout').hidden = !client?.signedIn;
}

function setMode(next) {
  mode = next;
  const signup = mode === 'signup';
  $('login-tab').setAttribute('aria-pressed', String(!signup));
  $('signup-tab').setAttribute('aria-pressed', String(signup));
  $('auth-title').textContent = signup ? '신규 계정 등록' : '기존 계정 로그인';
  $('auth-note').textContent = signup
    ? '계정을 등록한 뒤 원장 또는 개인 수의사로 가입을 신청합니다. 관리자가 승인하면 이용할 수 있습니다.'
    : '가입 신청 또는 승인 내역을 이어서 확인합니다.';
  $('entry-submit').textContent = signup ? '계정 등록' : '로그인';
  $('account-acceptance').hidden = !signup;
  auth.acceptNotice.disabled = !signup;
  auth.acceptNotice.required = signup;
  auth.acceptNotice.checked = false;
  auth.password.value = '';
  auth.password.autocomplete = signup ? 'new-password' : 'current-password';
  show('auth-card');
}

function setNotice(notice) {
  currentNotice = notice;
  $('notice-version').textContent = `안내 버전 ${notice.version}`;
  $('notice-text').textContent = notice.noticeText;
}

function invalidateHospital() {
  matchedHospital = null;
  const results = $('hospital-results');
  results.replaceChildren();
  results.hidden = true;
  const match = $('hospital-match');
  match.textContent = '';
  match.hidden = true;
}

function applyRole() {
  const owner = application.role.value === OWNER;
  $('hospital-fields').hidden = !owner;
  $('hospital-fields').disabled = !owner;
  application.hospitalName.required = owner;
  invalidateHospital();
}

function showReceipt(applicationId) {
  const receipt = $('application-receipt');
  receipt.hidden = !isCanonicalUuid(applicationId);
  receipt.textContent = receipt.hidden ? '' : `신청번호 ${applicationId}`;
}

function showApplication() {
  if (view !== 'application-card') {
    application.role.value = requestedRole;
    applyRole();
  }
  let referralNotice=$('referral-group-notice');if(!referralNotice){referralNotice=document.createElement('p');referralNotice.id='referral-group-notice';referralNotice.className='note';$('application-card').prepend(referralNotice);}referralNotice.hidden=!referralToken;referralNotice.textContent='추천 링크로 가입하면 관리자 승인 후 추천인의 소모임에 자동으로 참여합니다. 같은 모임 회원에게 이름과 소속이 표시되며, 참여 후 모임에서 나갈 수 있습니다.';
  show('application-card');
  message('계정 연결을 확인했습니다. 자격정보와 참여 유형을 입력해 주세요.');
}

function eligibleRooms(status) {
  if (status.personStatus !== 'ACTIVE' || status.membershipState !== 'ACTIVE') return [];
  return status.rooms.filter(room =>
    isCanonicalUuid(room?.id)
    && typeof room.name === 'string'
    && (room.room_type === 'VET_PRIVATE' || (room.room_type === 'HOSPITAL_PRIVATE' && isCanonicalUuid(room.hospital_id))));
}

function roomLabel(room) {
  return room.room_type === 'HOSPITAL_PRIVATE' ? '동물병원방' : '수의사방';
}

function showSpace(room, status) {
  $('space-title').textContent = `${roomLabel(room)} · ${room.name}`;
  const owner = room.room_type === 'HOSPITAL_PRIVATE' && room.membership_role === 'OWNER';
  const provisioning = status.application?.provisioning;
  const draftReady = owner && provisioning?.hospitalId === room.hospital_id && provisioning.hospitalRoomId === room.id
    && ['INITIALIZED', 'ALREADY_INITIALIZED'].includes(provisioning.siteInitialization?.status)
    && isCanonicalUuid(provisioning.siteInitialization.siteId);
  $('homepage-draft-status').hidden = !draftReady;
  $('homepage-draft-status').textContent = draftReady ? '비공개 병원 홈페이지 초안이 준비됐습니다.' : '';
  const services = [
    ...(owner ? [['#homepage-pilot', '우리 병원 홈페이지 관리'], ['#promotion', '홍보체험단 신청']] : []),
    ['#assistant', '내 개인비서'],
    ['#health', '개인 건강수첩 · 내 반려동물'],
  ];
  const list = services.map(([hash, title]) => {
    const row = document.createElement('li');
    const link = document.createElement('a');
    const destination = new URL('/' + hash, CUSTOMER_ORIGIN);
    if (hash === '#homepage-pilot') {
      destination.searchParams.set('hospitalId', room.hospital_id);
      destination.searchParams.set('roomId', room.id);
    }
    link.href = destination.href;
    link.referrerPolicy = 'no-referrer';
    link.textContent = title;
    row.append(link);
    return row;
  });
  $('space-services').replaceChildren(...list);
  $('selected-space').hidden = false;
  $('space-title').focus();
}

function renderStatus(status, selectedRoomId) {
  if (typeof status?.emailVerified !== 'boolean' || !Array.isArray(status.rooms)) {
    throw new OnboardingError('가입 상태를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.');
  }
  const active = status.personStatus === 'ACTIVE' && status.membershipState === 'ACTIVE';
  if (active) {
    const rooms = eligibleRooms(status);
    $('selected-space').hidden = true;
    const choices = rooms.map(room => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = `${roomLabel(room)} · ${room.name} 열기`;
      button.addEventListener('click', () => run(async () => renderStatus(await client.status(), room.id), button));
      return button;
    });
    $('context-choices').replaceChildren(...choices);
    show('context-card');
    message(rooms.length ? '승인된 공간을 선택해 주세요.' : '기존 회원 서비스에서 이용 가능한 기능을 확인하세요.');
    if (selectedRoomId) {
      const selected = rooms.find(room => room.id === selectedRoomId);
      if (selected) showSpace(selected, status);
      else message('이 공간의 이용 권한을 확인할 수 없습니다.', true);
    }
    return;
  }
  if (!status.emailVerified) {
    $('pending-state').textContent = '이메일 인증을 완료한 뒤 같은 계정으로 다시 로그인해 주세요.';
  } else if (!status.personId && !status.application) {
    showApplication();
    return;
  } else {
    $('pending-state').textContent = approvalLabels[status.application?.status]
      ?? '기존 회원 연결 상태를 운영팀에서 확인하고 있습니다.';
  }
  showReceipt(status.application?.id);
  show('pending-card');
  message('');
}

function gateFailure(error) {
  currentNotice = null;
  show(null);
  $('retry-gate').hidden = false;
  message(errorMessage(error), error.code !== 'ONBOARDING_INTAKE_OFF');
}

function errorMessage(error) {
  return error instanceof OnboardingError ? error.message : '요청을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.';
}

async function run(action, button) {
  if (busy) return;
  busy = true;
  if (button) button.disabled = true;
  try { await action(); }
  catch (error) {
    if (error.code === 'ONBOARDING_INTAKE_OFF') gateFailure(error);
    else message(errorMessage(error), true);
  } finally {
    busy = false;
    if (button) button.disabled = false;
  }
}

async function start() {
  $('retry-gate').hidden = true;
  message('운영 가입 상태를 확인하고 있습니다.');
  try { setNotice(await client.enable()); }
  catch (error) { gateFailure(error); return; }
  if (client.signedIn) {
    renderStatus(await client.status());
    return;
  }
  setMode(!callbackCode && !callbackError && url.searchParams.get('mode') === 'signup' ? 'signup' : 'login');
  message('');
  if (callbackError) {
    message(callbackError.message, true);
    callbackError = null;
  }
  if (!callbackCode) return;
  const code = callbackCode;
  callbackCode = null;
  try {
    requestedRole = await client.exchange(code) ?? requestedRole;
    renderStatus(await client.status());
  } catch (error) {
    if (client.signedIn) show(view);
    message(errorMessage(error), true);
  }
}

function onExpire() {
  referralToken = null;
  applicationForm.reset();
  $('context-choices').replaceChildren();
  $('selected-space').hidden = true;
  $('space-services').replaceChildren();
  invalidateHospital();
  if (currentNotice) setMode('login');
  else show(null);
  message('로그인이 만료됐습니다. 같은 계정으로 다시 로그인해 주세요.', true);
}

$('login-tab').addEventListener('click', () => { if (!busy) setMode('login'); });
$('signup-tab').addEventListener('click', () => { if (!busy) setMode('signup'); });
$('retry-gate').addEventListener('click', event => run(start, event.currentTarget));
$('refresh-status').addEventListener('click', event =>
  run(async () => renderStatus(await client.status()), event.currentTarget));
$('logout').addEventListener('click', event => run(async () => {
  await client.logout();
  referralToken = null;
  applicationForm.reset();
  $('context-choices').replaceChildren();
  $('selected-space').hidden = true;
  $('space-services').replaceChildren();
  invalidateHospital();
  if (currentNotice) setMode('login');
  else show(null);
  message('로그아웃했습니다.');
}, event.currentTarget));

authForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!currentNotice || busy || client.signedIn || view !== 'auth-card') return;
  void run(async () => {
    const email = auth.email.value.trim();
    const password = auth.password.value;
    auth.password.value = '';
    if (mode === 'login') {
      await client.login(email, password);
      try { renderStatus(await client.status()); }
      finally { $('refresh-status').hidden = !client.signedIn; $('logout').hidden = !client.signedIn; }
      return;
    }
    if (!auth.acceptNotice.checked) return;
    const { policyVersionId, noticeSha256 } = currentNotice;
    try {
      await requireSignupReferralLink();
      await client.register({ email, password, role: requestedRole, policyVersionId, noticeSha256 });
    }
    catch (error) {
      if (error.code === 'ONBOARDING_CURRENT_NOTICE_REQUIRED') {
        setNotice(await client.enable());
        auth.acceptNotice.checked = false;
      }
      throw error;
    }
    try { renderStatus(await client.status()); }
    finally { $('refresh-status').hidden = !client.signedIn; $('logout').hidden = !client.signedIn; }
  }, $('entry-submit'));
});

application.role.addEventListener('change', () => {
  requestedRole = application.role.value;
  applyRole();
});
application.hospitalName.addEventListener('input', () => {
  invalidateHospital();
  message('');
});
application.hospitalName.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    $('check-hospital').click();
  }
});
$('check-hospital').addEventListener('click', event => run(async () => {
  const query = application.hospitalName.value.trim();
  const current = () => view === 'application-card' && application.role.value === OWNER &&
    application.hospitalName.value.trim() === query;
  invalidateHospital();
  message('병원을 검색하고 있습니다.');
  let hospitals;
  try { hospitals = await client.hospitals(query); }
  catch (error) { if (current()) throw error; return; }
  if (!current()) return;
  if (hospitals.length === 0) {
    message('검색 결과가 없습니다. 병원 이름을 다시 확인해 주세요.', true);
    return;
  }
  const results = $('hospital-results');
  for (const hospital of hospitals.slice(0, 20)) {
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'secondary';
    pick.textContent = `${hospital.name} · ${hospital.address}`;
    pick.addEventListener('click', () => run(async () => {
      if (!current() || !results.contains(pick) || results.hidden) return;
      const confirmed = await client.hospital(hospital.managementId);
      if (!current() || !results.contains(pick)) return;
      matchedHospital = confirmed;
      const match = $('hospital-match');
      match.textContent = `선택한 병원 ${confirmed.name}${confirmed.address ? ' · ' + confirmed.address : ''}`;
      match.hidden = false;
      results.hidden = true;
      message('');
    }, pick));
    results.append(pick);
  }
  results.hidden = false;
  message(hospitals.length > 20 ? '병원 이름을 더 자세히 입력하거나 주소가 맞는 병원을 선택해 주세요.' : '주소가 맞는 병원을 선택해 주세요.');
}, event.currentTarget));

applicationForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!currentNotice || view !== 'application-card' || !application.privacyConsent.checked) return;
  const role = application.role.value;
  const hospitalManagementId = matchedHospital?.managementId;
  if (role === OWNER && !HOSPITAL_MANAGEMENT_ID.test(hospitalManagementId ?? '')) {
    message('병원 이름을 검색하고 주소가 맞는 병원을 선택해 주세요.', true);
    return;
  }
  void run(async () => {
    const { policyVersionId, noticeSha256 } = currentNotice;
    try {
      await requireSignupReferralLink();
      const base = {
        role,
        displayName: application.displayName.value.trim(),
        licenseNumber: application.licenseNumber.value.trim(),
        ...(role === OWNER ? { hospitalManagementId } : {}),
        privacyConsent: true,
        policyVersionId,
        noticeSha256,
      };
      const receipt = await client.submit(referralLinkPresent
        ? withSignupReferral(base, { mode: 'LINK', token: referralToken })
        : base);
      if (!receipt?.applicationId || !Object.hasOwn(approvalLabels, receipt.status)) {
        throw new OnboardingError('가입 신청 상태를 다시 확인해 주세요.');
      }
      $('pending-state').textContent = approvalLabels[receipt.status];
      showReceipt(receipt.applicationId);
      referralToken = null;
      show('pending-card');
    } catch (error) {
      if (['ONBOARDING_EXISTING_MEMBER', 'ONBOARDING_APPLICATION_ALREADY_SUBMITTED'].includes(error.code)) {
        renderStatus(await client.status());
        return;
      }
      if (error.code === 'ONBOARDING_CURRENT_NOTICE_REQUIRED') {
        setNotice(await client.enable());
        application.privacyConsent.checked = false;
      }
      throw error;
    }
    applicationForm.reset();
    invalidateHospital();
    renderStatus(await client.status());
  }, event.submitter);
});

if (onboardingAddress(url)) {
  captureSignupReferral(url);
  try {
    callbackCode = readEmailCallback(url, path => history.replaceState(null, '', path));
  } catch (error) { callbackError = error; }
  try {
    client = createOnboardingClient({
      origin: OPERATING_ORIGIN, publishableKey: PUBLISHABLE_KEY, storage: localStorage, onExpire,
    });
    void run(start);
  } catch (error) { gateFailure(error); }
} else {
  message('현재 주소에서는 운영 가입을 열 수 없습니다.');
}
