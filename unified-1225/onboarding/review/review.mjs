import {loadPublicClinicAddresses} from '../../admin/public-clinic-address.mjs';
import {reviewCorrectionPhone} from './review-contact.mjs?v=20261206-review-contact1';
import {matchingEnterprises,enterpriseResolution} from './enterprise-review.mjs';
import { OPERATING_ORIGIN, PUBLISHABLE_KEY } from '../../config.mjs';
import { createCustomerClient } from '../../client.mjs';
import { CUSTOMER_ORIGIN, HOSPITAL_MANAGEMENT_ID, isCanonicalUuid } from '../client.mjs';

const rpcPath = '/rest/v1/rpc/doctorpet_onboarding06';
const usesAdminGate = ['/unified-1225/admin/', '/unified-1225/admin', '/unified-1225/admin/index.html'].includes(location.pathname);
const adminGate = usesAdminGate ? await import('../../admin/access-gate.mjs?v=20261216-participation') : null;
const client = adminGate ? adminGate.reviewClient : createCustomerClient();
const byId = id => document.getElementById(id);
const status = byId('review-status');
const loginCard = byId('review-login');
const loginForm = byId('review-login-form');
const queue = byId('review-queue');
const inboxFilters = byId('review-inbox-filters');
let inboxFilter = 'ALL';
let inboxRows = [];
const applications = byId('review-applications');
const selection = byId('review-selection');
const selectedTitle = byId('review-selected-title');
const details = byId('review-details');
const decisionForm = byId('review-decision');
const loginSubmit = loginForm.querySelector('button[type="submit"]');
const decisionSubmit = decisionForm.querySelector('button[type="submit"]');
const refresh = byId('review-refresh');
const retry = byId('review-retry');
const logout = byId('review-logout');
const empty = byId('review-empty');
const roleLabels = { HOSPITAL_OWNER: '동물병원 원장', VET: '개인 수의사', ENTERPRISE_USER: '기업 담당자' };
const stateLabels = { SUBMITTED: '접수', REVIEWING: '검토 중' };
const resultLabels = { APPROVE: '가입을 승인하고 공간을 연결했습니다.', HOLD: '검토 중으로 저장했습니다.', REJECT: '반려로 저장했습니다.' };
const resultStates = { APPROVE: 'APPROVED', HOLD: 'REVIEWING', REJECT: 'REJECTED' };
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' });
let ready = false;
let busy = false;
let selected = null;
let resumeAfterBusy = false;
let enterprises = [];
const enterpriseFields = byId('review-enterprise-fields');

function showStatus(message, failed = false) {
  status.textContent = message;
  status.classList.toggle('error', failed);
  if (retry) retry.hidden = !failed || !client.loggedIn;
}

function closeSelection() {
  selected = null;
  decisionForm.reset();
  enterpriseFields.hidden = true;
  decisionForm.elements.enterpriseTarget.required = false;
  selectedTitle.textContent = '';
  details.replaceChildren();
  selection.hidden = true;
}

function clearQueue() {
  inboxRows = []; inboxFilter = 'ALL'; inboxFilters?.replaceChildren();
  applications.replaceChildren();
  empty.hidden = true;
  queue.hidden = true;
  closeSelection();
}

function updateSessionView() {
  loginCard.hidden = Boolean(adminGate) || !ready || client.loggedIn;
  logout.hidden = !client.loggedIn;
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function showApplication(application) {
  selected = application;
  decisionForm.reset();
  selectedTitle.textContent = application.displayName || '가입 신청자';
  const time = new Date(application.submitted_at);
  const fields = [
    ['가입 유형', roleLabels[application.requestedRole]],
    ['상태', stateLabels[application.status]],
    ...(application.requestedRole === 'ENTERPRISE_USER' ? [
      ['신청 ID', application.id], ['기업명', application.organizationName], ['휴대전화', application.enterprisePhone],
      ['계정 이메일', application.enterpriseEmail],
      ['동의 기록', application.consentRecord?.status === 'AGREED' && !application.consentRecord?.withdrawnAt ? '동의' : '재확인 필요'],
      ['고지 버전', application.consentVersion], ['고지 지문', application.noticeSha256],
      ['동의 시각', application.consentedAt], ['동의 기록 ID', application.consentRecord?.id]
    ] : [['면허번호', application.licenseNumber || '확인 필요']]),
    ['신청 시각', Number.isNaN(time.getTime()) ? '확인 필요' : dateFormat.format(time)],
  ];
  if ((!adminGate || adminGate.hasAdminAccess()) && client.loggedIn) {
    const contact = reviewCorrectionPhone(application);
    if (contact) fields.push(['휴대전화 (가입 보완 연락용)', contact]);
  }
  if (application.requestedRole === 'HOSPITAL_OWNER') {
    fields.push(['병원', application.hospitalName || '공식 관리번호로 확인'], ['공식 관리번호', application.hospitalManagementId]);
  }
  if (application.requestedRole === 'VET' && application.hospitalName) {
    fields.push(['신청한 소속 병원', application.hospitalName], ['소속 확인', '신청자가 선택한 병원 · 병원 권한 미부여']);
  }
  details.replaceChildren(...fields.flatMap(([label, value]) => [element('dt', label), element('dd', value)]));
  if (client.loggedIn && (!adminGate || adminGate.hasAdminAccess())
      && ['HOSPITAL_OWNER', 'VET'].includes(application.requestedRole)
      && HOSPITAL_MANAGEMENT_ID.test(application.hospitalManagementId ?? '')) {
    const address = element('dd', '공개 병원 주소 확인 중');
    details.append(element('dt', '병원 주소 (공개 정보)'), address);
    void loadPublicClinicAddresses([application.hospitalManagementId]).then(rows => {
      if (selected === application && client.loggedIn && (!adminGate || adminGate.hasAdminAccess()) && address.isConnected) {
        address.textContent = rows[0]?.address || '공식 관리번호와 일치하는 공개 주소 없음';
      }
    }, () => {
      if (selected === application && address.isConnected) address.textContent = '공개 주소를 불러오지 못했습니다.';
    });
  }
  enterpriseFields.hidden = application.requestedRole !== 'ENTERPRISE_USER';
  const target = decisionForm.elements.enterpriseTarget;
  target.replaceChildren(new Option('직접 선택해 주세요', ''), new Option('별개 기업으로 새로 생성', 'CREATE_NEW'));
  const matches = matchingEnterprises(application, enterprises);
  for (const row of matches) target.append(new Option(row.name + ' · ' + row.id, row.id));
  byId('review-enterprise-duplicate').textContent = matches.length ? '동명 기업이 있습니다. 자동으로 합치지 않습니다. 기업 소속을 확인하고 연결 대상을 선택해 주세요.' : '기업과 담당자의 소속을 확인하고 새 기업 생성을 선택해 주세요.';
  selection.hidden = false;
  selectedTitle.focus();
}

function rpc(operation, payload = {}) {
  return client.request(rpcPath, { method: 'POST', body: { p_operation: operation, p_payload: payload } });
}

async function loadQueue() {
  const expectedView = viewGeneration;
  const response = await rpc('queue');
  if (expectedView !== viewGeneration || (adminGate && !adminGate.hasAdminAccess())) {
    throw new Error('화면이 변경되었습니다. 권한 확인 후 신청 목록을 다시 확인해 주세요.');
  }
  if (!Array.isArray(response?.applications)) throw new Error('가입 신청 목록을 확인할 수 없습니다.');
  enterprises = Array.isArray(response.enterprises) ? response.enterprises : [];
  inboxRows = response.applications.filter(application => isCanonicalUuid(application?.id)
    && Object.hasOwn(roleLabels, application.requestedRole) && Object.hasOwn(stateLabels, application.status));
  renderInbox();
}

function renderInbox() {
  if (adminGate && !adminGate.hasAdminAccess()) return;
  const folders = [['ALL','전체'],['SUBMITTED','접수'],['REVIEWING','검토 중']];
  if (inboxFilters) {
    const focusKey = inboxFilters.contains(document.activeElement) ? document.activeElement.dataset.folder : null;
    const controls = folders.map(([key, label]) => {
      const count = key === 'ALL' ? inboxRows.length : inboxRows.filter(row => row.status === key).length;
      const control = element('button', label + ' ' + count);
      control.type = 'button'; control.className = 'secondary'; control.dataset.folder = key;
      control.setAttribute('aria-pressed', String(inboxFilter === key));
      control.addEventListener('click', () => { if (!busy) { inboxFilter = key; renderInbox(); } });
      return control;
    });
    inboxFilters.replaceChildren(...controls);
    controls.find(control => control.dataset.folder === focusKey)?.focus();
  }
  const rows = inboxFilters && inboxFilter !== 'ALL' ? inboxRows.filter(row => row.status === inboxFilter) : inboxRows;
  applications.replaceChildren(...rows.map(application => {
    const row = document.createElement('li');
    const hospital = typeof application.hospitalName === 'string' ? application.hospitalName.trim() : '';
    const company = typeof application.organizationName === 'string' ? application.organizationName.trim() : '';
    const affiliation = application.requestedRole === 'ENTERPRISE_USER' ? company || '기업명 확인 필요'
      : hospital || (application.requestedRole === 'HOSPITAL_OWNER' ? '병원명 확인 필요' : '신청한 소속 병원 없음');
    const label = [application.displayName || '가입 신청자', roleLabels[application.requestedRole], affiliation, stateLabels[application.status]].join(' · ');
    const button = element('button', inboxFilters ? undefined : label);
    button.className = inboxFilters ? 'secondary review-inbox-row' : 'secondary';
    if (inboxFilters) {
      const summary = element('span'); summary.className = 'review-inbox-summary';
      summary.append(element('strong', application.displayName || '가입 신청자'), element('small', [roleLabels[application.requestedRole], affiliation].join(' · ')));
      const state = element('span', stateLabels[application.status]); state.className = 'review-inbox-state';
      button.append(summary, state);
    }
    button.type = 'button';
    button.addEventListener('click', () => { if (!busy) showApplication(application); });
    row.append(button);
    return row;
  }));
  closeSelection();
  empty.hidden = rows.length > 0;
  queue.hidden = false;
}

async function run(button, operation) {
  if (busy) return;
  const expectedView = viewGeneration;
  busy = true;
  button.disabled = true;
  try {
    await operation();
  } catch (error) {
    // A response from before pagehide/authorization loss cannot update a new view
    // or sign out the restored tab session.
    if (adminGate && expectedView !== viewGeneration) return;
    if (error.status === 401 || error.status === 403) {
      clearQueue();
      if (!adminGate || error.status === 401) void client.logout();
      updateSessionView();
    }
    showStatus(error.status === 409 && error.code === 'ONBOARDING_HOME_NOT_READY'
      ? '홈페이지 공개를 확인하지 못해 승인을 취소했습니다. 병원 정보와 공개 설정을 확인한 뒤 다시 승인해 주세요.'
      : error.status === 403 ? '이 계정의 가입 심사 권한을 확인해 주세요.' : (error.status === 409 && error.code === 'ONBOARDING_EXISTING_VET_REVIEW_REQUIRED' ? '승인을 완료하지 못했습니다. 해당 면허번호가 기존 수의사 정보와 일치합니다. 신청 내용을 확인하고 운영 절차에 따라 검토해 주세요.' : error.message), true);
  } finally {
    button.disabled = false;
    busy = false;
    if (adminGate && resumeAfterBusy) {
      resumeAfterBusy = false;
      void restoreAdminReview();
    }
  }
}

loginForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!ready || busy) return;
  const email = loginForm.elements.email.value.trim();
  const password = loginForm.elements.password.value;
  loginForm.elements.password.value = '';
  void run(loginSubmit, async () => {
    showStatus('운영 계정을 확인하고 있습니다.');
    if (!(await client.login(email, password))) return;
    updateSessionView();
    await loadQueue();
    showStatus('가입 신청을 확인하고 심사 결과를 선택해 주세요.');
  });
});

retry?.addEventListener('click', () => void restoreAdminReview());

refresh.addEventListener('click', () => void run(refresh, async () => {
  await loadQueue();
  showStatus('신청 목록을 새로 불러왔습니다.');
}));

decisionForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!selected || busy) return;
  const decision = decisionForm.elements.decision.value;
  if (!Object.hasOwn(resultLabels, decision)) return;
  const payload = { applicationId: selected.id, decision, reason: decisionForm.elements.reason.value.trim() };
  if (decision === 'APPROVE' && selected.requestedRole === 'HOSPITAL_OWNER') {
    if (!HOSPITAL_MANAGEMENT_ID.test(selected.hospitalManagementId ?? '')) {
      showStatus('신청한 병원의 공식 관리번호를 확인해 주세요.', true);
      return;
    }
    payload.hospitalManagementId = selected.hospitalManagementId;
  }
  if (decision === 'APPROVE' && selected.requestedRole === 'ENTERPRISE_USER') {
    try {
      payload.enterpriseResolution = enterpriseResolution(selected, enterprises, {
        enterpriseTarget: decisionForm.elements.enterpriseTarget.value,
        enterpriseConfirmed: decisionForm.elements.enterpriseConfirmed.checked,
        enterpriseSeparate: decisionForm.elements.enterpriseSeparate.checked,
      });
    } catch (error) { showStatus(error.message, true); return; }
  }
  void run(decisionSubmit, async () => {
    const result = await rpc('review', payload);
    if (result?.applicationId !== payload.applicationId || result.status !== resultStates[decision]) {
      throw new Error('심사 결과를 확인할 수 없습니다. 목록을 새로고침해 주세요.');
    }
    closeSelection();
    showStatus(resultLabels[decision]);
    const home = result.publicHome;
    if (decision === 'APPROVE' && payload.hospitalManagementId && home?.managementId === payload.hospitalManagementId
        && typeof home.slug === 'string' && /^[가-힣a-z0-9-]{1,120}$/u.test(home.slug)) {
      const link = element('a', '공개된 병원 홈페이지 열기');
      link.href = '/' + encodeURIComponent(home.slug);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.id = 'approved-home-link';
      status.append(' ', link);
    }
    await loadQueue().catch(() => {
      clearQueue();
      showStatus(`${resultLabels[decision]} 최신 목록은 다시 로그인해 확인해 주세요.`);
      void client.logout();
      updateSessionView();
    });
  });
});

logout.addEventListener('click', () => {
  clearQueue();
  void client.logout();
  updateSessionView();
  showStatus('로그아웃했습니다.');
});

client.setExpiryHandler(() => {
  clearQueue();
  updateSessionView();
  showStatus('로그인이 만료됐습니다. 다시 로그인해 주세요.');
});

async function checkAvailability() {
  if (location.origin !== CUSTOMER_ORIGIN) return;
  const response = await fetch(OPERATING_ORIGIN + rpcPath, {
    method: 'POST',
    headers: { apikey: PUBLISHABLE_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ p_operation: 'availability', p_payload: {} }),
    credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) return;
  ready = (await response.json())?.reviewEnabled === true;
}

// Never revive applicant details from a page snapshot after authorization loss.
let viewGeneration = 0;
function invalidateReviewView() { viewGeneration++; resumeAfterBusy = false; clearQueue(); }
window.addEventListener('pagehide', invalidateReviewView);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') invalidateReviewView();
});

async function restoreAdminReview() {
  if (!adminGate || !client.loggedIn) return;
  if (busy) { resumeAfterBusy = true; return; }
  updateSessionView();
  await run(refresh, async () => {
    showStatus('가입 신청 목록을 불러오고 있습니다.');
    await loadQueue();
    showStatus('가입 신청을 확인하고 심사 결과를 선택해 주세요.');
  });
}

// The admin adapter authenticates every queue request. The legacy standalone
// page's public-origin availability check must not block the custom domain.
if (adminGate) {
  window.addEventListener('doctorpet-admin-access', event => {
    if (event.detail?.allowed !== true) { invalidateReviewView(); updateSessionView(); }
    else void restoreAdminReview();
  });
  if (await adminGate.ready) { if (!busy && queue.hidden) await restoreAdminReview(); }
  else showStatus('가입심사 관리자 권한을 확인한 뒤 목록을 표시합니다.');
} else {
  await checkAvailability().catch(() => {});
  updateSessionView();
  showStatus(ready ? '심사 권한이 있는 운영 계정으로 로그인해 주세요.' : '현재 가입 심사 연결을 준비하고 있습니다.');
}
