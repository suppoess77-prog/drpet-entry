import {publicClinicDestination,clinicPilotHref} from './clinic-public-navigation.mjs?v=20261201-clinic-pilot';
const MANAGEMENT_ID = /^[0-9]{18}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isRevision = value => Number.isSafeInteger(value) && value > 0 && value <= 2147483647;
const keysAre = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).sort().join(',') === keys;

export const homepagePublicationMarkup = `
  <section class="panel" data-publication aria-label="병원 홈페이지 공개 관리" hidden>
    <h4>병원 홈페이지 공개</h4>
    <p class="record-meta" data-publication-status role="status"></p>
    <div class="controls">
      <button type="button" data-publish-review hidden>공개할 내용 확인</button>
      <button type="button" data-withdraw-review hidden>공개 내리기</button>
      <button type="button" data-publication-retry hidden>공개 처리 결과 확인</button>
      <a class="action" data-open-member-homepage target="_blank" rel="noopener noreferrer" hidden>회원용 홈페이지 보기</a>
    </div>
    <form data-publication-confirm hidden>
      <p data-publication-question tabindex="-1"></p>
      <dl data-publication-fields></dl>
      <label class="check"><input type="checkbox" data-publication-ack required> <span data-publication-ack-text></span></label>
      <div class="controls">
        <button class="primary" type="submit" data-publication-submit disabled>확인</button>
        <button type="button" data-publication-cancel>취소</button>
      </div>
    </form>
  </section>`;

function checkedStatus(value) {
  if (!keysAre(value, 'managementId,official,revision,schema,state') ||
      value.schema !== 'DP01_PUBLICATION_STATUS_V1' || typeof value.managementId !== 'string' ||
      !MANAGEMENT_ID.test(value.managementId) ||
      !['NONE', 'PUBLISHED', 'WITHDRAWN'].includes(value.state) ||
      (value.state === 'NONE' ? value.revision !== null : !isRevision(value.revision)) ||
      !keysAre(value.official, 'address,name,phone') ||
      Object.values(value.official).some(item => typeof item !== 'string') || !value.official.name.trim()) {
    throw new Error('공개 상태를 확인할 수 없습니다.');
  }
  return Object.freeze({ ...value, official: Object.freeze({ ...value.official }) });
}

function checkedWitness(value, scope, managementId) {
  if (!keysAre(value, 'expectedRevision,managementId,operation,requestKey,siteId') ||
      !['PUBLISH', 'WITHDRAW'].includes(value.operation) || typeof value.requestKey !== 'string' ||
      !UUID.test(value.requestKey) || value.siteId !== scope.siteId ||
      value.managementId !== managementId || !isRevision(value.expectedRevision)) {
    throw new Error('이전 공개 요청을 확인할 수 없습니다.');
  }
  return Object.freeze(value);
}

function checkedReceipt(value, witness) {
  if (!keysAre(value, 'managementId,requestKey,revision,schema,state') ||
      value.schema !== 'DP01_PUBLICATION_RECEIPT_V1' ||
      value.managementId !== witness.managementId || value.revision !== witness.expectedRevision ||
      value.requestKey !== witness.requestKey ||
      value.state !== (witness.operation === 'PUBLISH' ? 'PUBLISHED' : 'WITHDRAWN')) {
    throw new Error('공개 요청 영수증을 확인할 수 없습니다.');
  }
}

function renderFields(container, official, content) {
  const fields = [
    ['병원명', official.name], ['주소', official.address], ['전화', official.phone],
    ['진료시간', content.hours], ['병원 소개', content.introduction],
    ['진료분야', content.careAreas.join('\n')], ['안내', content.notice],
  ];
  const elements = [];
  for (const [label, text] of fields) {
    if (!text) continue;
    const name = document.createElement('dt');
    name.textContent = label;
    const value = document.createElement('dd');
    value.className = 'notice';
    value.textContent = text;
    elements.push(name, value);
  }
  container.replaceChildren(...elements);
}

export function mountHomepagePublication(section, { client, api, active, run, storage = sessionStorage }) {
  const find = key => section.querySelector(`[data-${key}]`);
  const status = find('publication-status');
  const form = find('publication-confirm');
  const question = find('publication-question');
  const fields = find('publication-fields');
  const ack = find('publication-ack');
  const ackText = find('publication-ack-text');
  const submit = find('publication-submit');
  const publish = find('publish-review');
  const withdraw = find('withdraw-review');
  const cancel = find('publication-cancel');
  const retry = find('publication-retry');
  const memberHomepage = find('open-member-homepage');
  let view = {};
  let remote = null;
  let publicationScope = null;
  let review = null;
  let pending = null;
  let storageFailed = false;
  let message = '';
  let statusGeneration = 0;

  function available(operation) {
    if (!remote || !view.scope || view.blocked || pending || storageFailed) return false;
    if (operation === 'WITHDRAW') return remote.state === 'PUBLISHED';
    return Boolean(view.draft && !view.dirty && (remote.state !== 'PUBLISHED' ||
      remote.revision !== view.draft.revision));
  }

  function closeReview() {
    review = null;
    form.hidden = true;
    fields.replaceChildren();
    ack.checked = false;
    submit.disabled = true;
  }

  function canOpenMemberHomepage() {
    return active() && view.scope && publicationScope === view.scope &&
      remote?.state === 'PUBLISHED' && !pending && !storageFailed;
  }

  function refreshMemberHomepage() {
    memberHomepage.hidden = !canOpenMemberHomepage();
    if (memberHomepage.hidden) {
      memberHomepage.removeAttribute('href');
      return;
    }
    const publicHref = clinicPilotHref(remote.managementId) || publicClinicDestination(remote.managementId);
    const url = new URL('https://drpet.kr/clinic-homepage/');
    url.searchParams.set('clinic', remote.managementId);
    memberHomepage.href = publicHref || url.href;
    memberHomepage.textContent = publicHref ? '공개 홈페이지 보기' : '회원용 홈페이지 보기';
  }

  function refreshControls() {
    section.hidden = !remote && !pending && !storageFailed && !message;
    const canPublish = available('PUBLISH');
    const canWithdraw = available('WITHDRAW');
    publish.hidden = !canPublish;
    withdraw.hidden = !canWithdraw;
    publish.disabled = withdraw.disabled = Boolean(view.busy || !active());
    refreshMemberHomepage();
    retry.hidden = !pending;
    retry.disabled = Boolean(view.busy || view.blocked || !remote || storageFailed || !active());
    retry.textContent = pending?.operation === 'WITHDRAW' ? '같은 공개 내리기 요청 확인' : '같은 공개 요청 확인';
    if (review && (!available(review.operation) || review.remote !== remote ||
      (review.operation === 'PUBLISH' && review.draft !== view.draft))) closeReview();
    submit.disabled = Boolean(view.busy || !review || !ack.checked || !active());
    status.textContent = message || (pending
      ? `버전 ${pending.expectedRevision}의 처리 결과를 확인해 주세요.`
      : remote?.state === 'PUBLISHED'
        ? `공개 중 · 저장 버전 ${remote.revision}`
        : remote?.state === 'WITHDRAWN' ? '공개 내림' : '공개 전');
  }

  function update(nextView) {
    if (nextView.scope !== view.scope) publicationScope = null;
    view = nextView;
    refreshControls();
  }

  function storageKey(scope) {
    return `doctorpet:homepage:publication:v1:${scope.personId}:${scope.hospitalId}:${scope.roomId}:${scope.siteId}`;
  }

  function clearPending(scope) {
    storage.removeItem(storageKey(scope));
    if (storage.getItem(storageKey(scope)) !== null) throw new Error('공개 요청 기록 정리 실패');
    pending = null;
  }

  async function read() {
    const scope = view.scope;
    if (!scope || !active()) return;
    const generation = ++statusGeneration;
    publicationScope = null;
    refreshMemberHomepage();
    const query = new URLSearchParams({ hospitalId: scope.hospitalId, roomId: scope.roomId, publication: '1' });
    let next;
    try {
      next = checkedStatus(await client.request(api + '?' + query));
    } catch (error) {
      if (!active() || view.scope !== scope || generation !== statusGeneration) return;
      remote = null;
      message = pending ? '공개 상태를 확인하지 못했습니다. 다시 조회해 주세요.' : '';
      refreshControls();
      return;
    }
    if (!active() || view.scope !== scope || generation !== statusGeneration) return;
    remote = next;
    publicationScope = scope;
    try {
      const raw = storage.getItem(storageKey(scope));
      pending = raw === null ? null : checkedWitness(JSON.parse(raw), scope, next.managementId);
      storageFailed = false;
      message = '';
    } catch {
      storageFailed = true;
      message = '이전 공개 요청 기록을 확인할 수 없습니다. 운영 담당자에게 문의해 주세요.';
    }
    refreshControls();
  }

  function openReview(operation) {
    if (!active() || view.busy || !available(operation)) return;
    const expectedRevision = operation === 'PUBLISH' ? view.draft.revision : remote.revision;
    review = { operation, expectedRevision, remote, draft: view.draft };
    form.hidden = false;
    ack.checked = false;
    question.textContent = operation === 'PUBLISH'
      ? `저장 버전 ${expectedRevision}에서 다음 내용을 공개합니다.`
      : `현재 공개 중인 버전 ${expectedRevision}을 내립니다.`;
    ackText.textContent = operation === 'PUBLISH'
      ? `위 내용을 확인했고 저장 버전 ${expectedRevision}의 공개를 승인합니다.`
      : `공개 버전 ${expectedRevision}을 내리는 데 동의합니다.`;
    submit.textContent = operation === 'PUBLISH' ? '이 버전 공개' : '이 버전 공개 내리기';
    if (operation === 'PUBLISH') renderFields(fields, remote.official, view.draft.body.content);
    else fields.replaceChildren();
    refreshControls();
    question.focus();
  }

  async function send(witness) {
    const scope = view.scope;
    const payload = {
      operation: witness.operation,
      hospitalId: scope.hospitalId,
      roomId: scope.roomId,
      requestKey: witness.requestKey,
      expectedRevision: witness.expectedRevision,
      confirmed: true,
    };
    try {
      if (!pending) {
        storage.setItem(storageKey(scope), JSON.stringify(witness));
        const stored = checkedWitness(JSON.parse(storage.getItem(storageKey(scope))), scope, witness.managementId);
        if (JSON.stringify(stored) !== JSON.stringify(witness)) throw new Error('공개 요청 기록 불일치');
        pending = stored;
      }
      closeReview();
      const response = await client.request(api, { method: 'POST', body: payload });
      if (!active() || view.scope !== scope) return;
      checkedReceipt(response, witness);
      clearPending(scope);
      await read();
      if (active() && !remote) message = '공개 요청은 확인했습니다. 서버 상태를 다시 조회해 주세요.';
    } catch (error) {
      if (!active() || view.scope !== scope) return;
      if ([400, 403, 405, 409].includes(error.status) && pending) {
        try {
          clearPending(scope);
          await read();
          message = error.status === 409
            ? '공개 상태나 저장 버전이 달라졌습니다. 다시 확인해 주세요.'
            : '이 요청의 공개 권한 또는 상태를 확인해 주세요.';
        } catch {
          storageFailed = true;
          message = '공개 요청 기록을 정리할 수 없습니다. 운영 담당자에게 문의해 주세요.';
        }
      } else {
        storageFailed = !pending;
        message = pending ? '요청 결과를 확인하지 못했습니다. 같은 요청으로 확인해 주세요.'
          : '공개 요청 기록을 준비할 수 없습니다.';
      }
    }
    refreshControls();
  }

  publish.addEventListener('click', () => openReview('PUBLISH'));
  withdraw.addEventListener('click', () => openReview('WITHDRAW'));
  memberHomepage.addEventListener('click', event => {
    if (!canOpenMemberHomepage()) event.preventDefault();
  });
  cancel.addEventListener('click', () => { closeReview(); refreshControls(); });
  ack.addEventListener('change', refreshControls);
  retry.addEventListener('click', () => {
    if (!active() || retry.disabled || !pending || !remote) return;
    const witness = pending;
    void run(() => send(witness));
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!active() || !review || !ack.checked || view.busy || !available(review.operation) ||
        review.remote !== remote || (review.operation === 'PUBLISH' && review.draft !== view.draft)) return;
    const witness = Object.freeze({
      operation: review.operation, requestKey: crypto.randomUUID(), expectedRevision: review.expectedRevision,
      managementId: remote.managementId, siteId: view.scope.siteId,
    });
    void run(() => send(witness));
  });

  return { update, read };
}
