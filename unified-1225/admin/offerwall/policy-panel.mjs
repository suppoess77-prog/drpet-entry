import {
  formatBpsAsPercent, parsePercentToBps, validatePolicyPayload,
  validatePolicySnapshot, validatePolicyWriteResult,
} from './policy-contract.mjs?v=tnk-policy-v1';

const fieldDefinitions = [
  ['providerFeeBps', 'TNK 수수료'],
  ['companyBps', '닥터펫'],
  ['participantBps', '광고 참여자'],
  ['referral1', '추천 1차'], ['referral2', '추천 2차'],
  ['referral3', '추천 3차'], ['referral4', '추천 4차'],
  ['promotionReserveBps', '이벤트 재원'],
];

function errorStatus(error) {
  const value = error?.status ?? error?.statusCode ?? error?.response?.status;
  return Number.isInteger(value) ? value : null;
}

function sameAllocation(a, b) {
  return a.providerFeeBps === b.providerFeeBps &&
    ['providerRateBps', 'companyBps', 'participantBps', 'promotionReserveBps']
      .every(key => a.policy[key] === b.policy[key]) &&
    a.policy.referralBps.every((value, i) => value === b.policy.referralBps[i]);
}

// The caller owns the authenticated transport. Call clear before account,
// permission or route changes, including while a request is still pending.
export function mountTnkPolicyPanel({root, request, makeRequestId = () => globalThis.crypto.randomUUID()} = {}) {
  if (!root?.ownerDocument || typeof request !== 'function' || typeof makeRequestId !== 'function')
    throw Error('INVALID_POLICY_MOUNT');
  const doc = root.ownerDocument;
  const element = (tag, text, parent, attrs = {}) => {
    const node = doc.createElement(tag);
    if (text !== null) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (parent) parent.append(node);
    return node;
  };
  const section = element('section', null, null, {class: 'tnk-policy-panel', 'aria-label': 'TNK 배분 설정'});
  element('h2', 'TNK 배분 설정', section);
  element('p', 'TNK 수수료를 뺀 닥터펫 정산금 전체를 100%로 나누어 설정합니다.', section, {class: 'tnk-policy-description'});
  const status = element('p', '', section, {class: 'tnk-policy-status', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', 'data-policy-status': ''});
  const savedAt = element('p', '', section, {class: 'tnk-policy-saved-at', 'data-policy-saved-at': ''});
  const refresh = element('button', '저장된 설정 불러오기', section, {type: 'button', class: 'tnk-policy-refresh', 'data-policy-refresh': ''});
  const form = element('form', null, section, {class: 'tnk-policy-form', novalidate: ''});
  const fields = element('div', null, form, {class: 'tnk-policy-fields'});
  const inputs = {};
  for (const [key, title] of fieldDefinitions) {
    const label = element('label', null, fields, {class: 'tnk-policy-field'});
    element('span', title + ' (%)', label);
    inputs[key] = element('input', null, label, {
      type: 'number', inputmode: 'decimal', min: '0', max: '100', step: '0.01', required: '',
      autocomplete: 'off', name: key, 'data-policy-field': key,
    });
  }
  element('p', '소수 둘째 자리까지 입력할 수 있습니다.', form, {class: 'tnk-policy-input-note'});
  const total = element('p', '배분 합계 —', form, {class: 'tnk-policy-total', 'data-policy-total': '', 'aria-live': 'polite'});
  element('p', 'TNK 수수료는 배분 합계에 포함하지 않습니다.', form, {class: 'tnk-policy-total-note'});
  const save = element('button', '배분 설정 저장', form, {type: 'submit', class: 'tnk-policy-save', 'data-policy-save': ''});
  root.replaceChildren(section);

  let generation = 0, disposed = false, phase = 'empty', snapshot = null, pending = null;

  function setPhase(value) {
    phase = value;
    for (const input of Object.values(inputs)) input.disabled = value !== 'ready';
    save.disabled = value !== 'ready' && value !== 'uncertain';
    save.textContent = value === 'uncertain' ? '같은 요청으로 다시 확인' : '배분 설정 저장';
    refresh.disabled = !['ready', 'load-error', 'conflict'].includes(value);
    refresh.textContent = value === 'conflict' ? '최신 설정 불러오기' : '저장된 설정 불러오기';
    if (['loading', 'saving'].includes(value)) section.setAttribute('aria-busy', 'true');
    else section.removeAttribute('aria-busy');
  }

  function wipeValues() {
    snapshot = null;
    for (const input of Object.values(inputs)) {
      input.value = '';
      input.removeAttribute('aria-invalid');
    }
    savedAt.textContent = '';
    total.textContent = '배분 합계 —';
    form.hidden = true;
  }

  function clear() {
    generation++;
    pending = null;
    wipeValues();
    setPhase('empty');
    status.textContent = '';
  }

  function current(ticket) {
    if (disposed || ticket !== generation) return false;
    if (!root.isConnected || section.parentNode !== root) { clear(); return false; }
    return true;
  }

  function values() {
    return Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, parsePercentToBps(input.value)]));
  }

  function showTotal() {
    const draft = values();
    const amounts = Object.keys(inputs).filter(key => key !== 'providerFeeBps').map(key => draft[key]);
    const sum = amounts.includes(null) ? null : amounts.reduce((a, b) => a + b, 0);
    total.textContent = sum === null ? '배분 합계 —' : '배분 합계 ' +
      (Math.floor(sum / 100) + (sum % 100 ? '.' + String(sum % 100).padStart(2, '0').replace(/0$/, '') : '')) + '%';
    return {draft, sum};
  }

  function render(view) {
    snapshot = view;
    inputs.providerFeeBps.value = formatBpsAsPercent(view.providerFeeBps);
    for (const key of ['companyBps', 'participantBps', 'promotionReserveBps']) inputs[key].value = formatBpsAsPercent(view.policy[key]);
    for (let i = 0; i < 4; i++) inputs['referral' + (i + 1)].value = formatBpsAsPercent(view.policy.referralBps[i]);
    savedAt.textContent = '마지막 저장: ' + new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).format(new Date(view.recordedAt));
    form.hidden = false;
    showTotal();
    setPhase('ready');
  }

  function deny() {
    clear();
    status.textContent = '관리자 권한을 확인할 수 없습니다. 다시 로그인해 주세요.';
  }

  async function read(saved = false) {
    const ticket = ++generation;
    wipeValues();
    setPhase('loading');
    status.textContent = saved ? '배분 설정을 저장했습니다. 저장된 내용을 확인하고 있습니다.' : '저장된 설정을 불러오고 있습니다.';
    try {
      const response = await request('GET');
      if (!current(ticket)) return;
      const view = validatePolicySnapshot(response);
      if (!view) throw Error('INVALID_POLICY_RESPONSE');
      render(view);
      status.textContent = saved ? '배분 설정을 저장했습니다.' : '저장된 배분 설정입니다.';
    } catch (error) {
      if (!current(ticket)) return;
      if ([401, 403].includes(errorStatus(error))) { deny(); return; }
      wipeValues();
      setPhase('load-error');
      status.textContent = saved
        ? '배분 설정을 저장했습니다. 저장된 내용을 다시 확인하려면 설정을 불러와 주세요.'
        : '저장된 설정을 불러오지 못했습니다. 다시 불러와 주세요.';
    }
  }

  async function load() {
    if (disposed) return;
    // A fresh GET cannot settle an ambiguous POST. Keep its exact idempotency
    // key and body until the same write returns an authoritative result.
    if (pending) return;
    return read();
  }

  async function write() {
    if (!pending || disposed) return;
    const attempt = pending, ticket = ++generation;
    setPhase('saving');
    status.textContent = '배분 설정을 저장하고 있습니다.';
    try {
      const response = await request('POST', attempt.body);
      if (!current(ticket)) return;
      const result = validatePolicyWriteResult(response);
      if (!result || result.policy.sourceKind !== 'manager' ||
          result.policy.versionId === attempt.body.expectedVersionId ||
          BigInt(result.policy.revision) <= BigInt(attempt.revision) ||
          !sameAllocation(result.policy, attempt.body)) throw Error('UNCONFIRMED_POLICY_RESPONSE');
      pending = null;
      await read(true);
    } catch (error) {
      if (!current(ticket)) return;
      const code = errorStatus(error);
      if ([401, 403].includes(code)) { deny(); return; }
      if (code === 409) {
        pending = null;
        wipeValues();
        setPhase('conflict');
        status.textContent = '다른 설정이 먼저 저장되었습니다. 최신 설정을 불러온 뒤 확인해 주세요.';
        refresh.focus();
      } else if ([400, 413, 415, 422].includes(code)) {
        pending = null;
        setPhase('ready');
        status.textContent = '입력한 설정을 저장할 수 없습니다. 값을 확인한 뒤 다시 시도해 주세요.';
      } else {
        setPhase('uncertain');
        status.textContent = '저장 결과를 아직 확인하지 못했습니다. 같은 요청으로 다시 확인해 주세요. 확인 전에는 설정을 변경할 수 없습니다.';
        save.focus();
      }
    }
  }

  async function submit() {
    if (disposed) return;
    if (phase === 'uncertain' && pending) return write();
    if (phase !== 'ready' || !snapshot) return;
    const {draft, sum} = showTotal();
    let invalid;
    for (const [key, input] of Object.entries(inputs)) {
      if (draft[key] === null) { input.setAttribute('aria-invalid', 'true'); invalid ??= input; }
      else input.removeAttribute('aria-invalid');
    }
    if (invalid) {
      status.textContent = '각 비율을 0~100 사이의 숫자로, 소수 둘째 자리까지 입력해 주세요.';
      invalid.focus();
      return;
    }
    if (sum !== 10000) {
      status.textContent = '닥터펫·광고 참여자·추천 1~4차·이벤트 재원의 배분 합계를 100%로 맞춰 주세요.';
      inputs.companyBps.focus();
      return;
    }
    let body;
    try {
      body = validatePolicyPayload({
        requestId: makeRequestId(), expectedVersionId: snapshot.versionId, providerFeeBps: draft.providerFeeBps,
        policy: {
          providerRateBps: 10000 - draft.providerFeeBps, companyBps: draft.companyBps,
          participantBps: draft.participantBps, referralBps: [1, 2, 3, 4].map(i => draft['referral' + i]),
          promotionReserveBps: draft.promotionReserveBps,
        },
      });
    } catch { /* A missing or invalid request id never starts a write. */ }
    if (!body) { status.textContent = '저장 요청을 준비하지 못했습니다. 다시 시도해 주세요.'; return; }
    pending = {body, revision: snapshot.revision};
    return write();
  }

  refresh.onclick = () => { void load(); };
  form.onsubmit = event => { event.preventDefault(); void submit(); };
  for (const input of Object.values(inputs)) input.oninput = () => {
    if (phase === 'ready') { input.removeAttribute('aria-invalid'); showTotal(); }
  };
  clear();
  return {
    load, clear,
    dispose() {
      clear(); disposed = true;
      refresh.onclick = form.onsubmit = null;
      for (const input of Object.values(inputs)) input.oninput = null;
      section.remove();
    },
  };
}
