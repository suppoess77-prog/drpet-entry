const endpoint = '/functions/v1/doctorpet-promotion07/promotions/applications';
const policyCode = 'DOCTORPET_PROMOTION_APPLICATION_PRIVACY';
const noticeVersion = 'dp-promotion-privacy-20261108-v1';
const noticeSha = '1c62fb844d0b08dd32d962f1a94f55d4abe694968bff4fc9231934aadf39031e';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const states = Object.freeze({
  RECEIVED: '접수 완료', REVIEWING: '검토 중', ON_HOLD: '보류',
  CONTACTED: '담당자 연락', COMPLETED: '처리 완료', CANCELLED: '취소',
});
const time = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul',
});
const mounts = new WeakMap();
const pageSize = 30;

function element(doc, tag, options = {}, children = []) {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(options)) {
    if (name === 'text') node.textContent = value;
    else if (name in node) node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

function hasReceipt(record, subjectId) {
  const r = record?.receipt;
  return record?.subjectType === 'HOSPITAL' && record.subjectId === subjectId &&
    uuid.test(String(record.id)) && typeof record.title === 'string' && record.title.trim() &&
    Object.hasOwn(states, record.state) && uuid.test(String(r?.consentId)) &&
    uuid.test(String(r.policyVersionId)) && r.policyCode === policyCode && r.policyVersion === 1 &&
    r.noticeVersion === noticeVersion && r.noticeSha256 === noticeSha &&
    ['AGREED', 'WITHDRAWN'].includes(r.status) && Number.isFinite(Date.parse(r.agreedAt)) &&
    (r.status === 'WITHDRAWN' ? Number.isFinite(Date.parse(r.withdrawnAt)) : r.withdrawnAt == null);
}

async function verifyNotice(notice) {
  if (notice?.approved !== true || notice.source !== 'SERVER_APPROVED_NOTICE' ||
      notice.version !== noticeVersion || notice.sha256 !== noticeSha || typeof notice.text !== 'string' ||
      !notice.text.trim() || notice.text.length > 10000) return false;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(notice.text));
  return [...new Uint8Array(hash)].map(value => value.toString(16).padStart(2, '0')).join('') === noticeSha;
}

function errorCopy(error, fallback) {
  const status = error?.status ?? error?.statusCode;
  if (status === 401) return '로그인 후 다시 확인해 주세요.';
  if (status === 403) return '이 병원의 신청 권한을 확인해 주세요.';
  return fallback;
}

export async function mount(panel, client) {
  mounts.get(panel)?.();
  const doc = panel.ownerDocument;
  const make = (tag, options, children) => element(doc, tag, options, children);
  const status = make('p', { className: 'status', role: 'status', text: '신청 가능한 병원을 확인하는 중입니다.' });
  const select = make('select', { required: true, disabled: true });
  const hospital = make('label', { hidden: true }, [make('span', { text: '신청 병원' }), select]);
  const reloadContext = make('button', { type: 'button', text: '병원 다시 확인', hidden: true });
  const noticeBody = make('pre', { className: 'notice' });
  const agreement = make('input', { type: 'checkbox', required: true, disabled: true });
  const notice = make('section', { hidden: true }, [
    make('h3', { text: '개인정보 수집·이용 안내' }), noticeBody,
    make('label', {}, [agreement, make('span', { text: '안내를 읽었으며 개인정보 수집·이용에 동의합니다.' })]),
  ]);
  const inputs = {};
  function field(label, name, tag, attributes) {
    const input = make(tag, { name, ...attributes });
    inputs[name] = input;
    return make('label', {}, [make('span', { text: label }), input]);
  }
  const submit = make('button', { type: 'submit', className: 'primary', text: '신청하기', disabled: true });
  const form = make('form', { hidden: true }, [
    make('div', { className: 'fields' }, [
      field('신청 제목', 'title', 'input', { required: true, maxLength: 120 }),
      field('희망 모집 인원', 'capacity', 'input', { type: 'number', required: true, min: '1', max: '10000', step: '1' }),
      field('신청 내용', 'description', 'textarea', { required: true, maxLength: 4000, rows: 5 }),
      field('활동 지역', 'region', 'input', { maxLength: 100 }),
      field('희망 시작일', 'startsAt', 'input', { type: 'date' }),
      field('희망 종료일', 'endsAt', 'input', { type: 'date' }),
      field('제공 혜택', 'benefits', 'textarea', { maxLength: 2000, rows: 2 }),
      field('예상 예산', 'requestedBudget', 'input', { maxLength: 100 }),
    ]),
    notice, make('div', { className: 'controls' }, [submit]),
  ]);
  const receipt = make('section', { hidden: true });
  const recordStatus = make('p', { className: 'status', role: 'status' });
  const records = make('div', { className: 'records' });
  const refresh = make('button', { type: 'button', text: '내역 새로고침' });
  const more = make('button', { type: 'button', text: '더 보기', hidden: true });
  const recordSection = make('section', { hidden: true }, [
    make('h3', { text: '내 신청 내역' }), recordStatus, records,
    make('div', { className: 'controls' }, [refresh, more]),
  ]);
  const shell = make('div', {}, [
    status, make('div', { className: 'controls' }, [hospital, reloadContext]),
    form, receipt, recordSection,
  ]);
  panel.replaceChildren(shell);
  const events = new AbortController();
  const cleanup = () => {
    events.abort();
    if (panel.contains(shell)) panel.replaceChildren();
    if (mounts.get(panel) === cleanup) mounts.delete(panel);
  };
  mounts.set(panel, cleanup);
  const current = () => !events.signal.aborted && panel.contains(shell);
  const on = (target, name, handler) => target.addEventListener(name, handler, { signal: events.signal });

  let subjectId = '', scopeVersion = 0, listVersion = 0;
  let noticeReady = false, sending = false, pending = null, cursor = null;
  let rowIds = new Set();

  async function request(path, options) {
    const result = await client.request(endpoint + path, options);
    if (result && typeof result === 'object' && Object.hasOwn(result, 'data')) return result.data;
    if (result?.error) throw Object.assign(new Error('Promotion request failed'), { code: result.error.code, status: result.status });
    return result;
  }

  function setControls() {
    const frozen = sending || pending !== null;
    select.disabled = !subjectId || frozen;
    for (const input of Object.values(inputs)) input.disabled = frozen;
    agreement.disabled = !noticeReady || frozen;
    submit.disabled = !noticeReady || sending;
    submit.textContent = sending ? '신청 확인 중' : pending ? '같은 신청 다시 확인' : '신청하기';
  }

  function recordCard(record, heading = record.title) {
    const rows = [
      ['상태', states[record.state]],
    ];
    return make('article', {}, [
      make('h4', { text: heading }),
      make('dl', {}, rows.flatMap(([name, value]) => [make('dt', { text: name }), make('dd', { text: value })])),
    ]);
  }

  async function loadRecords(append = false) {
    if (!subjectId || (append && !cursor)) return;
    const version = ++listVersion, target = subjectId;
    const query = new URLSearchParams({ subjectId: target, count: String(pageSize) });
    if (append) {
      query.set('beforeCreatedAt', cursor.beforeCreatedAt);
      query.set('beforeId', cursor.beforeId);
    }
    refresh.disabled = more.disabled = true;
    recordStatus.textContent = '신청 내역을 확인하는 중입니다.';
    try {
      const list = await request('?' + query, { method: 'GET' });
      if (!current() || version !== listVersion || target !== subjectId) return;
      if (!Array.isArray(list) || list.length > pageSize || list.some(row => !hasReceipt(row, target)))
        throw new Error('Unconfirmed promotion records');
      if (!append) {
        rowIds = new Set();
        records.replaceChildren();
      }
      for (const row of list) {
        if (!rowIds.has(row.id)) records.append(recordCard(row));
        rowIds.add(row.id);
      }
      const next = list.at(-1)?.pageCursor;
      cursor = list.length === pageSize && uuid.test(String(next?.beforeId)) &&
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(next.beforeCreatedAt) ? next : null;
      more.hidden = !cursor;
      recordStatus.textContent = rowIds.size ? '' : '아직 신청 내역이 없습니다.';
    } catch (error) {
      if (current() && version === listVersion && target === subjectId)
        recordStatus.textContent = errorCopy(error, '신청 내역을 확인하지 못했습니다. 새로고침해 주세요.');
    } finally {
      if (current() && version === listVersion) refresh.disabled = more.disabled = false;
    }
  }

  async function selectHospital(target) {
    const version = ++scopeVersion;
    subjectId = target;
    listVersion++;
    cursor = null;
    rowIds = new Set();
    records.replaceChildren();
    more.hidden = true;
    noticeReady = false;
    form.reset();
    form.hidden = notice.hidden = receipt.hidden = true;
    receipt.replaceChildren();
    noticeBody.textContent = '';
    reloadContext.hidden = true;
    recordSection.hidden = false;
    status.textContent = '신청 안내를 확인하는 중입니다.';
    setControls();
    const recordsReady = loadRecords();
    try {
      const data = await request('/notice?' + new URLSearchParams({ subjectId: target }), { method: 'GET' });
      if (!await verifyNotice(data)) throw new Error('Unconfirmed promotion notice');
      if (!current() || version !== scopeVersion) return;
      noticeBody.textContent = data.text;
      notice.hidden = form.hidden = false;
      noticeReady = true;
      status.textContent = '';
    } catch (error) {
      if (current() && version === scopeVersion)
        status.textContent = errorCopy(error, '승인된 안내문을 확인하지 못했습니다. 병원을 다시 확인해 주세요.');
      if (current() && version === scopeVersion) reloadContext.hidden = false;
    } finally {
      if (current() && version === scopeVersion) setControls();
    }
    await recordsReady;
  }

  async function loadContext() {
    const version = ++scopeVersion;
    status.textContent = '신청 가능한 병원을 확인하는 중입니다.';
    reloadContext.hidden = true;
    noticeReady = false;
    select.disabled = true;
    form.hidden = recordSection.hidden = receipt.hidden = true;
    try {
      const hospitals = await request('/context', { method: 'GET' });
      if (!current() || version !== scopeVersion) return;
      if (!Array.isArray(hospitals) || hospitals.some(row => !uuid.test(String(row?.subjectId)) ||
          typeof row.displayName !== 'string' || !row.displayName.trim()))
        throw new Error('Unconfirmed hospital permissions');
      if (!hospitals.length) {
        hospital.hidden = form.hidden = recordSection.hidden = receipt.hidden = true;
        subjectId = '';
        status.textContent = '현재 계정에서 신청할 수 있는 병원이 없습니다.';
        return;
      }
      select.replaceChildren(...hospitals.map(row => make('option', { value: row.subjectId, text: row.displayName })));
      select.value = hospitals.some(row => row.subjectId === subjectId) ? subjectId : hospitals[0].subjectId;
      hospital.hidden = false;
      await selectHospital(select.value);
    } catch (error) {
      if (current() && version === scopeVersion) {
        status.textContent = errorCopy(error, '병원 권한을 확인하지 못했습니다. 다시 확인해 주세요.');
        reloadContext.hidden = false;
      }
    }
  }

  on(select, 'change', () => { if (!sending && !pending) void selectHospital(select.value); });
  on(reloadContext, 'click', () => { if (!sending && !pending) void loadContext(); });
  on(refresh, 'click', () => void loadRecords());
  on(more, 'click', () => void loadRecords(true));
  on(form, 'submit', async event => {
    event.preventDefault();
    if (!current() || !noticeReady || sending) return;
    if (!pending) {
      if (!agreement.checked || !form.reportValidity()) return;
      const body = Object.fromEntries(Object.entries(inputs).map(([name, input]) => [name, input.value.trim()]));
      body.capacity = Number(body.capacity);
      if (body.startsAt && body.endsAt && body.startsAt > body.endsAt) {
        status.textContent = '희망 종료일을 시작일 이후로 선택해 주세요.';
        inputs.endsAt.focus();
        return;
      }
      pending = { requestKey: 'promotion07:' + crypto.randomUUID(), body: {
        subjectType: 'HOSPITAL', subjectId, body, privacyAccepted: true, privacyNoticeVersion: noticeVersion,
      } };
    }
    sending = true;
    setControls();
    status.textContent = '신청을 접수하는 중입니다.';
    try {
      const saved = await request('', { method: 'POST', ...pending });
      if (!current()) return;
      if (!hasReceipt(saved, subjectId)) throw new Error('Unconfirmed receipt');
      pending = null;
      form.reset();
      receipt.replaceChildren();
      receipt.hidden = true;
      status.textContent = '신청이 접수되었습니다.';
      await loadRecords();
    } catch (error) {
      if (!current()) return;
      const http = error?.status ?? error?.statusCode;
      const knownRejection = [400, 401, 403, 409, 413, 415].includes(http);
      if (knownRejection) pending = null;
      status.textContent = knownRejection
        ? errorCopy(error, '신청 내용과 동의를 다시 확인해 주세요.')
        : '접수 결과를 아직 확인하지 못했습니다. 같은 신청 다시 확인을 누르면 기존 요청으로 조회합니다.';
    } finally {
      sending = false;
      if (current()) setControls();
    }
  });
  await loadContext();
  return cleanup;
}
