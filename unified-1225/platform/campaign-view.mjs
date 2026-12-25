const LABELS = Object.freeze({
  DRAFT: '작성 중', SUBMITTED: '검토 대기', CHANGES_REQUESTED: '보완 요청',
  APPROVED: '승인 완료', SCHEDULED: '모집 예정', OPEN: '모집 중', CLOSED: '모집 마감',
  SELECTED: '선정 완료', STARTED: '활동 중', IN_PROGRESS: '활동 중',
  RESULT_SUBMITTED: '결과 검토 중', COMPLETED: '완료', REJECTED: '승인되지 않음', CANCELLED: '취소됨',
});
const ACTIONS = Object.freeze({
  save: '초안 수정', submit: '심사 요청', requestChanges: '보완 요청', approve: '승인', reject: '반려',
  schedule: '모집 예약', publish: '모집 공개', apply: '참여 신청', select: '신청자 선정',
  start: '활동 시작', submitResult: '활동 결과 제출', confirmResult: '결과 확인',
  copy: '새 캠페인으로 복사', cancel: '진행 취소', configureActivity: '활동 일정 설정',
  confirmFreeCampaign: '무료 운영 확인', setTerms: '집행 조건 기록',
  saveCampaignStory: '상세 소개 수정', submitCampaignStory: '상세 소개 심사 요청',
  approveCampaignStory: '상세 소개 승인', requestCampaignStoryChanges: '상세 소개 보완 요청',
  rejectCampaignStory: '상세 소개 반려',
});
const TARGETS = Object.freeze({ HOSPITAL: '동물병원', VET: '수의사 개인', BOTH: '동물병원 · 수의사' });
const capacityText = body => `${body.capacity}${body.targetType === 'HOSPITAL' ? '곳' : body.targetType === 'VET' ? '명' : '건'}`;
const FREE_POLICY = 'V1_FREE_20261017';
const dateText = value => {
  if (!value || !Number.isFinite(Date.parse(value))) return '일정 확인 전';
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
};
const dateInput = value => value && Number.isFinite(Date.parse(value))
  ? new Date(Date.parse(value) + 9 * 60 * 60 * 1000).toISOString().slice(0, 16) : '';
const toInstant = value => value ? value + ':00+09:00' : '';
const allowed = (record, command) => Array.isArray(record?.allowedActions) && record.allowedActions.includes(command);
const titleOf = record => record?.body?.title || record?.campaign_title || record?.approved_body?.title || '캠페인';

function messageFor(error) {
  const code = error?.code || '';
  const messages = {
    VERSION_CONFLICT: '다른 변경이 반영됐습니다. 최신 내용을 다시 불러와 주세요.',
    IDEMPOTENCY_CONFLICT: '앞선 요청과 내용이 다릅니다. 처리 결과를 다시 확인해 주세요.',
    CAPACITY_EXCEEDED: '모집 정원이 모두 찼습니다. 현재 선정 현황을 다시 확인해 주세요.',
    DUPLICATE_APPLICATION: '이미 신청한 캠페인입니다. 내 참여 내역에서 확인해 주세요.',
    ADMIN_SCOPE_DENIED: '이 캠페인을 관리할 권한이 없습니다. 현재 계정과 관리 범위를 확인해 주세요.',
    PERMISSION_DENIED: '현재 이 작업을 할 수 없습니다. 선택한 방과 회원 권한을 확인해 주세요.',
    CAMPAIGN_ORG_DENIED: '기업 소속과 캠페인 관리 권한을 다시 확인해 주세요.',
    ENTERPRISE_DENIED: '현재 기업방의 소속과 이용 권한을 확인해 주세요.',
    HOSPITAL_DENIED: '현재 병원방의 소속과 이용 권한을 확인해 주세요.',
    CAMPAIGN_SOURCE_NOT_CANONICAL: '이 초안은 기존 초안 관리 화면에서 확인해 주세요.',
    RECRUITMENT_CLOSED: '현재 모집 중인 캠페인이 아닙니다. 모집 일정을 확인해 주세요.',
    FILE_DENIED: '첨부 자료를 확인하지 못했습니다. 해당 업무에 저장한 자료인지 확인해 주세요.',
    SHIPMENT_RECEIPT_REQUIRED: '실물 수령 확인이 완료된 뒤 활동을 마칠 수 있습니다.',
    BUSINESS_RETRY_REQUIRED: '다른 변경이 처리 중입니다. 같은 요청으로 다시 확인해 주세요.',
  };
  if (messages[code]) return messages[code];
  if (/SCHEMA|NOT_CONFIGURED|NOT_READY|UNAVAILABLE|CONFIGURATION/.test(code)) return '캠페인 연결을 준비하고 있습니다. 연결 확인 후 기존 권한으로 이용할 수 있습니다.';
  if (/AUTH|LOGIN|SESSION|MEMBERSHIP/.test(code)) return '로그인과 회원 상태를 다시 확인해 주세요.';
  if (typeof error?.message === 'string' && /[가-힣]/.test(error.message) && error.message.length < 400) return error.message;
  return '처리 결과를 확인하지 못했습니다. 잠시 후 다시 확인해 주세요.';
}

/** Existing operating room mount. All writes require a deliberate form submit. */
export async function mountOperatingCampaigns({ host, client, room = null, admin = false, permission = null, initialKind = 'CAMPAIGN', isCurrent = () => true, onBack } = {}) {
  if (!host || typeof client?.platformRequest !== 'function') throw new Error('CAMPAIGN_CLIENT_REQUIRED');
  const doc = host.ownerDocument;
  const el = (tag, className, text) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  };
  const button = (text, action, primary = false) => {
    const node = el('button', 'dp-campaign-button' + (primary ? ' is-primary' : ''), text);
    node.type = 'button'; node.addEventListener('click', action); return node;
  };
  const stylesheet = new URL('./campaign-view.css', import.meta.url).href;
  if (![...doc.querySelectorAll('link[rel="stylesheet"]')].some(link => link.href === stylesheet)) {
    const link = el('link'); link.rel = 'stylesheet'; link.href = stylesheet; doc.head.append(link);
  }
  const section = el('section', 'dp-campaign-workspace');
  const header = el('header', 'dp-campaign-header');
  const heading = el('div');
  heading.append(el('p', 'dp-campaign-eyebrow', admin ? '닥터펫 · 캠페인 운영' : room?.kind === 'enterprise' ? '닥터펫 · 우리 기업' : '닥터펫 · 참여와 혜택'));
  const headingTitle = el('h1', '', admin ? '캠페인 심사·운영' : room?.kind === 'enterprise' ? '우리 기업 캠페인' : '우리에게 맞는 캠페인');
  heading.append(headingTitle, el('p', 'dp-campaign-lead', admin ? '신청 내용부터 참여 결과까지, 진행 상황을 한곳에서 확인하세요.' : room?.kind === 'enterprise' ? '캠페인을 준비하고, 심사와 참여 현황을 이어서 확인하세요.' : '모집 조건을 살펴보고 신청부터 활동 결과까지 차근차근 진행하세요.'));
  const headerActions = el('div', 'dp-campaign-header-actions');
  if (typeof onBack === 'function') headerActions.append(button('내 공간으로', () => onBack()));
  const refresh = button('새로고침', () => void initialize());
  headerActions.append(refresh); header.append(heading, headerActions);
  const status = el('div', 'dp-campaign-status', '캠페인 이용 권한을 확인하고 있습니다.');
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const navigation = el('nav', 'dp-campaign-tabs'); navigation.setAttribute('aria-label', '캠페인 메뉴');
  const readOnlyNotice = el('p', 'dp-campaign-note dp-campaign-read-only', '현재 캠페인 현황을 조회할 수 있습니다. 신청과 변경 기능은 운영 연결 확인 후 열립니다.');
  readOnlyNotice.hidden = true;
  const content = el('div', 'dp-campaign-content');
  section.append(header, status, readOnlyNotice, navigation, content); host.replaceChildren(section);
  let alive = true, generation = 0, busy = false, writeEnabled = false, context = null, kind = initialKind === 'APPLICATION' ? 'APPLICATION' : 'CAMPAIGN', currentRecord = null, parentRecord = null, pending = null;
  const live = () => alive && isCurrent() && client.signedIn !== false && client.loggedIn !== false;
  const roomId = admin ? null : room?.roomId ?? null;
  const request = (operation, payload, options) => client.platformRequest(operation, payload, options);
  const dispose = () => { alive = false; generation++; section.remove(); };
  const announce = (text, error = false) => { status.replaceChildren(el('span', '', text)); status.classList.toggle('is-error', error); };
  const setBusy = value => {
    busy = value; section.setAttribute('aria-busy', String(value));
    section.querySelectorAll('button').forEach(node => { node.disabled = value || node.dataset.keepDisabled === 'true'; });
  };

  function tabs() {
    navigation.replaceChildren();
    for (const [value, label] of [['CAMPAIGN', admin ? '캠페인 검토' : context.kind === 'enterprise' ? '캠페인 현황' : '캠페인 둘러보기'], ['APPLICATION', admin ? '신청·참여 결과' : context.kind === 'enterprise' ? '참여 현황' : '내 참여 내역']]) {
      const tab = button(label, () => { kind = value; currentRecord = null; void loadList(); });
      tab.className = 'dp-campaign-tab'; tab.setAttribute('aria-current', String(kind === value)); navigation.append(tab);
    }
    if (writeEnabled && context.allowedCreate?.includes('CAMPAIGN')) {
      const create = button('＋ 새 캠페인', () => renderForm('save', null), true);
      create.classList.add('dp-campaign-create'); navigation.append(create);
    }
  }

  function empty(title, detail, retry = false) {
    const panel = el('div', 'dp-campaign-empty'); panel.append(el('h2', '', title), el('p', '', detail));
    if (retry) panel.append(button('연결 다시 확인', () => void initialize(), true));
    content.replaceChildren(panel);
  }

  async function initialize() {
    if (!live() || busy) return;
    const run = ++generation; setBusy(true);
    announce('현재 계정과 선택한 공간을 확인하고 있습니다.');
    try {
      const availability = await request('platform.availability', {});
      if (!live() || run !== generation) return;
      if (availability?.campaigns?.read !== true) throw Object.assign(new Error('CAMPAIGN_NOT_READY'), { code: 'CAMPAIGN_NOT_READY' });
      writeEnabled = availability.campaigns.write === true;
      readOnlyNotice.hidden = writeEnabled;
      const result = await request('campaign.context', { roomId });
      if (!live() || run !== generation) return;
      if (!result || result.roomId !== roomId ||
          (admin ? result.kind !== 'admin' || result.canManage !== true :
            !['enterprise','hospital','vet'].includes(room?.kind) || result.kind !== room.kind || result.personId !== room.personId ||
            (room.kind === 'hospital' && result.hospitalId !== room.hospitalId))) throw new Error('CAMPAIGN_CONTEXT_UNAVAILABLE');
      if (result.kind === 'enterprise' && (!permission || result.organizationId !== permission.organizationId ||
          result.enterpriseId !== permission.enterpriseId || result.personId !== permission.personId)) {
        throw Object.assign(new Error('CAMPAIGN_ORG_DENIED'), { code: 'CAMPAIGN_ORG_DENIED' });
      }
      context = result; setBusy(false);
      if (currentRecord) await openRecord(currentRecord.id, currentRecord.kind);
      else await loadList();
    } catch (error) {
      if (!live() || run !== generation) return;
      context = null; writeEnabled = false; readOnlyNotice.hidden = true; navigation.replaceChildren(); announce(messageFor(error), true);
      empty('캠페인 연결 확인 중', '기존 자료는 그대로 보관됩니다. 연결 상태가 확인되면 현재 방의 권한에 맞는 내용을 표시합니다.', true);
    } finally { if (live() && run === generation) setBusy(false); }
  }

  async function loadList(parentId = null) {
    if (!live() || !context || busy) return;
    const run = ++generation; currentRecord = null; parentRecord = null;
    tabs(); setBusy(true); announce(kind === 'APPLICATION' ? '참여 내역을 불러오고 있습니다.' : '캠페인 현황을 불러오고 있습니다.');
    try {
      const records = await request('campaign.view', { roomId, kind, ...(parentId ? { parentId } : {}), ...(kind === 'CAMPAIGN' && ['hospital', 'vet'].includes(context.kind) ? { target: context.kind === 'hospital' ? 'HOSPITAL' : 'VET' } : {}) });
      if (!live() || run !== generation) return;
      if (!Array.isArray(records)) throw new Error('CAMPAIGN_VIEW_UNAVAILABLE');
      if (!records.length) {
        empty(kind === 'APPLICATION' ? '표시할 참여 내역이 없습니다' : '표시할 캠페인이 없습니다', kind === 'APPLICATION' ? '신청한 캠페인의 선정과 활동 결과를 이곳에서 확인할 수 있습니다.' : context.kind === 'enterprise' ? '새 캠페인을 작성하면 심사 진행과 모집 현황을 이어서 확인할 수 있습니다.' : '현재 계정으로 확인할 수 있는 캠페인이 등록되면 이곳에 표시됩니다.');
      } else {
        const grid = el('div', 'dp-campaign-grid');
        for (const record of records) {
          const card = el('article', 'dp-campaign-card');
          const top = el('div', 'dp-campaign-card-top');
          top.append(el('span', 'dp-campaign-badge state-' + String(record.state).toLowerCase(), LABELS[record.state] || '진행 확인'), el('span', 'dp-campaign-company', record.enterprise_name || record.subject_name || (kind === 'APPLICATION' ? '참여 캠페인' : '닥터펫 캠페인')));
          card.append(top, el('h2', '', titleOf(record)));
          const body = record.body || {};
          card.append(el('p', 'dp-campaign-card-description', kind === 'APPLICATION' ? body.message || '신청 내용과 활동 진행을 확인하세요.' : body.benefits || body.description || '캠페인 내용을 확인하세요.'));
          const info = el('dl', 'dp-campaign-card-meta');
          if (kind === 'CAMPAIGN') {
            pair(info, '모집 대상', TARGETS[body.targetType] || '대상 확인');
            if (body.capacity) pair(info, '모집 규모', capacityText(body));
            if (body.recruitEnd) pair(info, '모집 마감', dateText(body.recruitEnd));
          } else {
            pair(info, '신청 명의', record.subject_name || (record.subject_type === 'HOSPITAL' ? '동물병원' : '수의사 개인'));
            pair(info, '최근 진행', dateText(record.updated_at || record.created_at));
          }
          card.append(info, button('상세 보기 →', () => void openRecord(record.id, record.kind), true)); grid.append(card);
        }
        content.replaceChildren(grid);
      }
      announce(`${records.length}건을 확인했습니다.`);
    } catch (error) {
      if (!live() || run !== generation) return;
      announce(messageFor(error), true); empty('목록을 확인하지 못했습니다', '새로고침으로 현재 권한과 연결 상태를 다시 확인해 주세요.');
    } finally { if (live() && run === generation) setBusy(false); }
  }

  function pair(list, term, value) {
    const row = el('div'); row.append(el('dt', '', term), el('dd', '', value)); list.append(row);
  }

  async function openRecord(recordId, recordKind = kind) {
    if (!live() || !context || busy) return;
    const run = ++generation; setBusy(true); announce('상세 내용을 확인하고 있습니다.');
    try {
      const detail = await request('campaign.view', { roomId, kind: recordKind, recordId });
      if (!live() || run !== generation) return;
      if (!detail?.record || detail.record.id !== recordId) throw new Error('CAMPAIGN_VIEW_UNAVAILABLE');
      currentRecord = detail.record; parentRecord = null;
      if (currentRecord.kind === 'APPLICATION') {
        const parent = await request('campaign.view', { roomId, kind: 'CAMPAIGN', recordId: currentRecord.parent_id });
        if (!live() || run !== generation) return;
        parentRecord = parent.record;
      }
      if (pending?.input?.recordId === currentRecord.id && currentRecord.version > pending.input.expectedVersion) pending = null;
      renderDetail(detail); announce('최신 진행 상황을 확인했습니다.');
    } catch (error) {
      if (!live() || run !== generation) return;
      announce(messageFor(error), true);
    } finally { if (live() && run === generation) setBusy(false); }
  }

  function renderDetail({ record, history = [] }) {
    const container = el('div', 'dp-campaign-detail');
    const top = el('div', 'dp-campaign-detail-top');
    top.append(button('← 목록', () => { currentRecord = null; void loadList(); }), el('span', 'dp-campaign-badge state-' + String(record.state).toLowerCase(), LABELS[record.state] || '진행 확인'));
    const layout = el('div', 'dp-campaign-detail-layout');
    const main = el('article', 'dp-campaign-panel');
    main.append(el('p', 'dp-campaign-eyebrow', record.enterprise_name || record.subject_name || '캠페인 상세'), el('h2', 'dp-campaign-detail-title', titleOf(record)));
    const body = record.body || {};
    const descriptive = record.kind === 'APPLICATION'
      ? [['신청 내용', body.message], ['활동 결과', body.result?.summary], ['결과 확인', body.resultReview]]
      : [['캠페인 소개', body.description], ['캠페인 목적', body.objective], ['제공 혜택', body.benefits], ['참여 조건', body.conditions]];
    for (const [label, text] of descriptive) if (text) { const block = el('section', 'dp-campaign-copy'); block.append(el('h3', '', label), el('p', '', text)); main.append(block); }
    if (body.reviewReason) { const note = el('div', 'dp-campaign-note'); note.append(el('strong', '', '검토 의견'), el('p', '', body.reviewReason)); main.append(note); }
    if (record.kind === 'APPLICATION' && body.result?.answers) {
      const answers = el('dl', 'dp-campaign-result-answers');
      for (const question of parentRecord?.approved_body?.questions || []) pair(answers, question.label, body.result.answers[question.key] || '작성 내용 없음');
      if (answers.childElementCount) main.append(answers);
    }
    const story = body.story || record.approved_body?.story;
    if (record.kind === 'CAMPAIGN' && story?.blocks?.length) {
      const storySection = el('section', 'dp-campaign-copy'); storySection.append(el('h3', '', '상세 소개'));
      for (const block of story.blocks) if (typeof block.text === 'string' && block.text.trim()) storySection.append(el(['heading', 'subheading'].includes(block.type) ? 'h4' : 'p', '', block.text));
      main.append(storySection);
    }
    if (record.attachedFiles?.length) main.append(el('p', 'dp-campaign-muted', `이 업무에 저장된 첨부 자료 ${record.attachedFiles.length}개가 있습니다.`));
    const aside = el('aside', 'dp-campaign-panel dp-campaign-progress');
    aside.append(el('h3', '', record.kind === 'APPLICATION' ? '참여 진행' : '모집 안내'));
    const meta = el('dl', 'dp-campaign-summary'); const campaign = record.kind === 'APPLICATION' ? parentRecord?.approved_body || {} : record.approved_body || body;
    pair(meta, '대상', TARGETS[campaign.targetType] || (record.subject_type === 'HOSPITAL' ? '동물병원' : '수의사 개인'));
    if (campaign.capacity) pair(meta, '모집 규모', capacityText(campaign));
    if (campaign.recruitStart) pair(meta, '모집 시작', dateText(campaign.recruitStart));
    if (campaign.recruitEnd) pair(meta, '모집 마감', dateText(campaign.recruitEnd));
    const deadline = campaign.activityEnd || (record.kind === 'APPLICATION' ? parentRecord?.body?.campaignOperation?.end : body.campaignOperation?.end);
    if (deadline) pair(meta, '활동 마감', dateText(deadline));
    if (record.selection_capacity) pair(meta, '선정 현황', `${record.selection_capacity.used} / ${record.selection_capacity.total}`);
    aside.append(meta);
    if (admin && record.state === 'SUBMITTED' && record.selection_check?.message)
      aside.append(el('p', 'dp-campaign-note', record.selection_check.message));
    const actions = el('div', 'dp-campaign-actions');
    for (const command of writeEnabled ? record.allowedActions || [] : []) if (ACTIONS[command]) {
      const action = button(ACTIONS[command], () => renderForm(command, record), !['cancel', 'copy', 'reject', 'requestChanges', 'setTerms'].includes(command));
      if (['cancel', 'reject', 'rejectCampaignStory'].includes(command)) action.classList.add('is-danger');
      actions.append(action);
    }
    if (record.kind === 'CAMPAIGN' && (admin || context.kind === 'enterprise')) actions.append(button('신청·참여 현황 보기', () => { kind = 'APPLICATION'; void loadList(record.id); }));
    if (!actions.childElementCount) actions.append(el('p', 'dp-campaign-muted', '현재 진행 상태를 확인하고 있습니다. 다음 단계가 열리면 이곳에서 진행할 수 있습니다.'));
    aside.append(actions);
    if (history.length) {
      const timeline = el('ol', 'dp-campaign-history');
      for (const row of history.slice(-5).reverse()) { const item = el('li'); item.append(el('strong', '', LABELS[row.state] || '진행 기록'), el('time', '', dateText(row.occurred_at))); timeline.append(item); }
      aside.append(el('h4', '', '최근 진행 기록'), timeline);
    }
    layout.append(main, aside); container.append(top, layout); content.replaceChildren(container);
  }

  function field(form, label, name, { type = 'text', value = '', required = false, options, maxLength = 4000, wide = false, hint } = {}) {
    const wrap = el('label', 'dp-campaign-field' + (wide ? ' is-wide' : ''));
    wrap.append(el('span', 'dp-campaign-field-label', label + (required ? ' *' : '')));
    const input = el(type === 'textarea' ? 'textarea' : options ? 'select' : 'input');
    input.name = name; input.required = required;
    if (options) for (const [key, text] of options) { const option = el('option', '', text); option.value = key; input.append(option); }
    else if (type !== 'textarea') input.type = type;
    if (type === 'textarea') input.rows = 4;
    if (type === 'number') { input.min = '0'; input.step = '1'; input.inputMode = 'numeric'; }
    if (['text', 'textarea'].includes(type)) input.maxLength = maxLength;
    input.value = String(options && value === '' ? options[0][0] : value ?? ''); wrap.append(input); if (hint) wrap.append(el('small', '', hint));
    form.append(wrap); return input;
  }

  function check(form, label, name, checked = false) {
    const wrap = el('label', 'dp-campaign-check is-wide'), input = el('input'); input.type = 'checkbox'; input.name = name; input.checked = checked;
    wrap.append(input, el('span', '', label)); form.append(wrap); return input;
  }

  function renderForm(command, record) {
    if (!live() || busy || !writeEnabled || !context || record && !allowed(record, command) || !record && !context.allowedCreate?.includes('CAMPAIGN')) return;
    if (!record) { currentRecord = null; parentRecord = null; kind = 'CAMPAIGN'; }
    const panel = el('section', 'dp-campaign-panel dp-campaign-editor');
    const title = command === 'save' && !record ? '새 캠페인 작성' : ACTIONS[command];
    panel.append(button('← ' + (record ? '상세 내용' : '목록'), () => record ? renderDetail({ record }) : void loadList()), el('h2', '', title));
    const form = el('form', 'dp-campaign-form'); const fields = el('div', 'dp-campaign-fields');
    const formStatus = el('p', 'dp-campaign-form-status'); formStatus.setAttribute('role', 'status');
    const body = record?.body || {};
    let makeInput;
    if (command === 'save') {
      panel.append(el('p', 'dp-campaign-muted', '작성 중에는 초안으로 저장합니다. 준비가 되면 상세 화면에서 심사를 요청해 주세요.'));
      field(fields, '캠페인 이름', 'title', { value: body.title, required: true, maxLength: 120, wide: true });
      field(fields, '캠페인 소개', 'description', { value: body.description, type: 'textarea', wide: true });
      field(fields, '캠페인 목적', 'objective', { value: body.objective, type: 'textarea', wide: true });
      field(fields, '모집 대상', 'targetType', { value: body.targetType || 'HOSPITAL', options: Object.entries(TARGETS) });
      const capacity = field(fields, '모집 규모', 'capacity', { value: body.capacity || '', type: 'number' }); capacity.min = '1'; capacity.max = '10000';
      for (const [key, label] of [['recruitStart', '모집 시작'], ['recruitEnd', '모집 마감'], ['activityStart', '활동 시작'], ['activityEnd', '활동 마감']]) field(fields, `${label} · 한국 시간`, key, { value: dateInput(body[key]), type: 'datetime-local' });
      field(fields, '제공 혜택', 'benefits', { value: body.benefits, type: 'textarea', wide: true });
      field(fields, '참여 조건', 'conditions', { value: body.conditions, type: 'textarea', wide: true });
      field(fields, '제공 방식', 'provisionMethod', { value: body.provisionMethod || (body.deliveryType === 'PHYSICAL' ? 'SHIPPING' : body.deliveryType === 'NON_PHYSICAL' ? 'ONLINE' : 'NEGOTIATED'), options: [['ONLINE', '온라인 제공'], ['ONSITE', '현장 제공'], ['COUPON', '쿠폰'], ['SHIPPING', '실물 배송'], ['NEGOTIATED', '협의 후 결정']] });
      field(fields, '요청 예산 · 원', 'requestedBudget', { value: body.requestedBudget ?? '', type: 'number' });
      field(fields, '활동 후 확인할 질문', 'questions', { value: (body.questions || []).map(question => question.label).join('\n'), type: 'textarea', wide: true, maxLength: 2100, hint: '질문마다 한 줄씩 입력해 주세요. 최대 10개까지 등록할 수 있습니다.' });
      if (!record) check(fields, '무료 캠페인으로 운영비 면제 검토를 요청합니다.', 'freeRequested');
      makeInput = data => {
        const draft = Object.fromEntries(['title', 'description', 'objective', 'benefits', 'conditions', 'targetType', 'provisionMethod'].map(key => [key, String(data.get(key) || '').trim()]));
        for (const key of ['recruitStart', 'recruitEnd', 'activityStart', 'activityEnd']) draft[key] = toInstant(data.get(key));
        if (data.get('capacity')) draft.capacity = Number(data.get('capacity'));
        draft.requestedBudget = data.get('requestedBudget') ? Number(data.get('requestedBudget')) : null;
        const questions = String(data.get('questions') || '').split('\n').map(value => value.trim()).filter(Boolean);
        if (questions.length > 10 || questions.some(value => value.length > 200)) throw new Error('질문은 최대 10개, 각 200자까지 입력해 주세요.');
        draft.questions = questions.map((label, index) => ({ label, required: body.questions?.[index]?.label === label ? body.questions[index].required !== false : true }));
        if (data.has('freeRequested')) { if (Number(draft.requestedBudget) > 0) throw new Error('무료 캠페인은 요청 예산을 0원으로 확인해 주세요.'); draft.billingPolicy = FREE_POLICY; }
        return { command, ...(record ? { recordId: record.id, expectedVersion: record.version } : { kind: 'CAMPAIGN', enterpriseId: context.enterpriseId }), body: draft };
      };
    } else if (command === 'apply') {
      fields.append(el('div', 'dp-campaign-note is-wide', `${context.kind === 'hospital' ? room?.name || '현재 병원' : '수의사 개인'} 명의로 신청합니다. 모집 혜택과 참여 조건을 확인해 주세요.`));
      field(fields, '참여 신청 내용', 'message', { type: 'textarea', wide: true, maxLength: 1000 });
      makeInput = data => ({ command, recordId: record.id, subjectType: context.subjectType, subjectId: context.subjectId, body: { message: String(data.get('message') || '').trim() || '참여 신청' } });
    } else if (command === 'submitResult') {
      const questions = parentRecord?.approved_body?.questions || [];
      for (const question of questions) field(fields, question.label, question.key, { type: 'textarea', wide: true, required: question.required !== false, value: body.result?.answers?.[question.key] || '' });
      field(fields, '활동 결과와 전달할 내용', 'summary', { type: 'textarea', wide: true, required: !questions.length, value: body.result?.summary || '' });
      makeInput = data => ({ command, recordId: record.id, expectedVersion: record.version, body: { answers: Object.fromEntries(questions.map(question => [question.key, String(data.get(question.key) || '').trim()])), summary: String(data.get('summary') || '').trim(), fileIds: body.result?.fileIds || [] } });
    } else if (command === 'configureActivity') {
      field(fields, '활동 시작 · 한국 시간', 'start', { type: 'datetime-local' });
      field(fields, '활동 마감 · 한국 시간', 'end', { type: 'datetime-local', required: true });
      makeInput = data => ({ command, recordId: record.id, expectedVersion: record.version, body: { start: toInstant(data.get('start')) || null, end: toInstant(data.get('end')) } });
    } else if (command === 'setTerms') {
      fields.append(el('p', 'dp-campaign-muted is-wide', '실제로 확인한 계약·발행·입금 또는 면제 근거를 입력해 주세요. 저장만으로 결제나 외부 발행이 이루어지지 않습니다.'));
      field(fields, '합의 금액 · 원', 'agreedAmount', { type: 'number', required: true });
      field(fields, '입금 상태', 'paymentState', { options: [['UNCONFIRMED', '미확인'], ['CONFIRMED', '입금 확인'], ['WAIVED', '0원 면제']] });
      field(fields, '계약 또는 면제 근거', 'contractReference', { maxLength: 200, required: true, wide: true });
      field(fields, '계약 확인 상태', 'contractState', { options: [['REVIEW', '검토 중'], ['CONFIRMED', '확인 완료'], ['REQUESTED', '요청'], ['CANCELLED', '취소']] });
      field(fields, '계산서 상태', 'invoiceState', { options: [['PLANNED', '발행 예정'], ['ISSUED', '발행 완료'], ['CORRECTED', '수정 발행'], ['NOT_REQUIRED', '발행 대상 아님'], ['CANCELLED', '취소']] });
      field(fields, '외부 발행 참조', 'invoiceReference', { maxLength: 200 });
      field(fields, '발행 일시 · 한국 시간', 'invoiceDate', { type: 'datetime-local' });
      field(fields, '세금 표시 기준', 'taxBasis', { maxLength: 200 });
      field(fields, '확인한 입금액 · 원', 'bankAmount', { type: 'number' });
      field(fields, '입금 일시 · 한국 시간', 'bankDate', { type: 'datetime-local' });
      field(fields, '입금 확인 근거', 'paymentReference', { maxLength: 200 });
      check(fields, '입금액·일자·근거를 실제 내역과 대조했습니다.', 'bankVerified');
      check(fields, '계약과 입금 또는 면제 조건을 확인하여 집행을 승인합니다.', 'executionConfirmed');
      field(fields, '기록 사유', 'reason', { type: 'textarea', required: true, maxLength: 500, wide: true });
      makeInput = data => ({ command, recordId: record.id, expectedVersion: record.version, body: {
        currency: 'KRW', financeStatus: 'NORMAL', agreedAmount: Number(data.get('agreedAmount')),
        bankAmount: data.get('bankAmount') ? Number(data.get('bankAmount')) : null,
        ...Object.fromEntries(['paymentState', 'contractReference', 'contractState', 'invoiceState', 'invoiceReference', 'taxBasis', 'paymentReference', 'reason'].map(key => [key, String(data.get(key) || '').trim()])),
        invoiceDate: toInstant(data.get('invoiceDate')) || null, bankDate: toInstant(data.get('bankDate')) || null,
        bankVerified: data.has('bankVerified'), executionConfirmed: data.has('executionConfirmed'),
      } });
    } else if (command === 'saveCampaignStory') {
      const story = record.storyDraft?.story || body.story || record.approved_body?.story || { version: 1, blocks: [{ id: 'intro', type: 'paragraph', text: body.description || '' }] };
      for (const [index, block] of story.blocks.entries()) if (typeof block.text === 'string') {
        field(fields, ['heading', 'subheading'].includes(block.type) ? '소개 제목' : '소개 내용', 'story-' + index, { value: block.text, type: 'textarea', maxLength: ['heading', 'subheading'].includes(block.type) ? 200 : 8000, wide: true });
        if (['link', 'video'].includes(block.type)) field(fields, '연결 주소', 'url-' + index, { value: block.url, type: 'url', wide: true });
      }
      makeInput = data => ({ command, recordId: record.id, expectedVersion: record.version, body: { story: { ...story, blocks: story.blocks.map((block, index) => {
        if (typeof block.text !== 'string') return block;
        const next = { ...block, text: String(data.get('story-' + index) || '') }; delete next.textRuns;
        if (['link', 'video'].includes(block.type)) next.url = String(data.get('url-' + index) || '').trim();
        return next;
      }) } } });
    } else {
      const descriptions = {
        submit: '저장된 캠페인 내용을 심사에 제출합니다. 모집 대상, 기간, 제공 혜택과 참여 조건을 확인해 주세요.',
        publish: '승인된 내용과 집행 조건으로 캠페인 모집을 공개합니다.',
        schedule: '승인된 모집 일정에 맞춰 캠페인을 예약합니다.',
        start: '선정된 캠페인 활동을 시작합니다. 활동 마감일 안에 결과를 제출해 주세요.',
        select: '이 신청을 선정합니다. 모집 정원과 동일 수령 주체 여부를 확인합니다.',
        copy: '기존 캠페인 내용을 새 초안으로 복사합니다. 기간과 첨부 자료는 다시 확인해 주세요.',
        cancel: '진행 취소 사유를 남깁니다. 처리 후 현재 진행 상태가 변경됩니다.',
        confirmFreeCampaign: '실제 무료 캠페인인지 확인하고 운영비 면제 근거를 기록합니다.',
        submitCampaignStory: '저장한 상세 소개 수정안을 검토에 제출합니다.',
      };
      fields.append(el('p', 'dp-campaign-muted is-wide', descriptions[command] || '내용을 확인하고 검토 의견을 남겨 주세요.'));
      const needsReason = ['approve', 'requestChanges', 'reject', 'cancel', 'confirmResult', 'confirmFreeCampaign', 'approveCampaignStory', 'requestCampaignStoryChanges', 'rejectCampaignStory'].includes(command);
      if (needsReason) field(fields, ['cancel', 'reject', 'rejectCampaignStory'].includes(command) ? '처리 사유' : '검토 의견', 'reason', { type: 'textarea', required: true, maxLength: command === 'confirmFreeCampaign' ? 500 : 1000, wide: true });
      if (command === 'confirmResult') field(fields, '확인 결과', 'accepted', { options: [['', '결과 선택'], ['true', '활동 완료로 확인'], ['false', '보완 후 다시 제출']], required: true });
      if (command === 'approve' && Number(body.requestedBudget || 0) === 0) {
        if (body.billingPolicy === FREE_POLICY) fields.append(el('div', 'dp-campaign-note is-wide', '무료 캠페인으로 신청됐습니다. 승인하면 운영비 면제 내역을 함께 기록합니다.'));
        else check(fields, '무료 캠페인으로 확인하고 운영비 면제를 승인합니다.', 'confirmFreeCampaign');
      }
      const needsDeadline = command === 'select' && !(parentRecord?.approved_body?.activityEnd || parentRecord?.body?.campaignOperation?.end);
      if (needsDeadline) field(fields, '활동 결과 마감 · 한국 시간', 'resultDeadline', { type: 'datetime-local', required: true });
      makeInput = data => ({ command, recordId: record.id, expectedVersion: record.version,
        ...(needsReason ? { reason: String(data.get('reason') || '').trim() } : {}),
        ...(command === 'confirmResult' ? { accepted: data.get('accepted') === 'true' } : {}),
        ...(command === 'confirmFreeCampaign' || data.has('confirmFreeCampaign') ? { confirmFreeCampaign: true } : {}),
        ...(needsDeadline ? { body: { resultDeadline: toInstant(data.get('resultDeadline')) } } : {}),
        ...(command === 'copy' ? { enterpriseId: record.enterprise_id } : {}),
      });
    }
    const submit = el('button', 'dp-campaign-button is-primary', command === 'save' ? '초안 저장' : title); submit.type = 'submit';
    const footer = el('div', 'dp-campaign-form-footer'); footer.append(submit);
    form.append(fields, formStatus, footer); panel.append(form); content.replaceChildren(panel);
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (!live() || busy || !form.reportValidity()) return;
      try { await commit(makeInput(new FormData(form)), formStatus); }
      catch (error) { if (live()) formStatus.textContent = messageFor(error); }
    });
    panel.querySelector('input,textarea,select')?.focus({ preventScroll: true });
  }

  async function commit(input, formStatus, replayPending = false) {
    if (!live() || busy || !writeEnabled) return;
    const fingerprint = JSON.stringify(input);
    if (pending && pending.fingerprint !== fingerprint && !replayPending) {
      formStatus.textContent = '앞선 처리 결과를 먼저 확인해 주세요. 같은 내용으로 재시도하면 중복 없이 확인합니다.'; return;
    }
    pending ||= { input, fingerprint, key: globalThis.crypto.randomUUID() };
    setBusy(true); if (formStatus) formStatus.textContent = '요청을 처리하고 있습니다.';
    try {
      const result = await request('campaign.command', { roomId, input: pending.input }, { requestKey: pending.key });
      if (!live()) return;
      if (!result?.recordId) throw new Error('CAMPAIGN_RESULT_UNAVAILABLE');
      pending = null; setBusy(false);
      kind = input.command === 'apply' || currentRecord?.kind === 'APPLICATION' && input.command !== 'copy' ? 'APPLICATION' : 'CAMPAIGN';
      await openRecord(result.recordId, kind);
      if (live()) announce(result.replayed ? '앞선 요청의 처리 결과를 확인했습니다.' : '요청을 반영했습니다. 최신 진행 상황을 확인해 주세요.');
    } catch (error) {
      if (!live()) return;
      if ([400, 401, 403, 404, 409].includes(error.status)) pending = null;
      if (formStatus) formStatus.textContent = messageFor(error);
      announce(messageFor(error), true);
      if (pending) status.append(button('같은 요청 다시 확인', () => void commit(pending.input, formStatus, true)));
    } finally { if (live()) setBusy(false); }
  }

  await initialize();
  return { dispose, refresh: initialize, authorized: () => live() && !!context };
}
