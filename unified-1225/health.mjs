import { customerFeatures } from './config.mjs';

const rpc = '/rest/v1/rpc/doctorpet_health02';
const enrollmentRpc = '/rest/v1/rpc/doctorpet_health02_enroll';
import {publicOrigin as customerOrigin} from './shared/customer-links.mjs';
const noticePath = '/unified-1225/health02/privacy-notice.md';
const approvedNoticeUrl = customerOrigin + noticePath;
const approvedNoticeHash = 'c562053414ac6452443eda794295d8aca4f48f6cd5f401a15ba1de6f6661891e';
const enrollmentNoticePath = '/unified-1225/health02/pet-registration-privacy-notice.md';
const enrollmentNoticeUrl = customerOrigin + enrollmentNoticePath;
const labels = { OBSERVATION: '건강 관찰', CARE_NOTE: '돌봄 메모', OTHER: '기타' };
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const speciesChoices = new Set(['DOG', 'CAT', 'OTHER']);

function unavailable(reason) {
  return reason === 'NOTICE_NOT_READY'
    ? '개인정보 안내문을 준비하고 있습니다.'
    : '개인 건강수첩을 준비하고 있습니다.';
}

function dateInSeoul() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
}

async function readNotice(path, expectedHash) {
  const response = await fetch(path, { credentials: 'omit', redirect: 'error', cache: 'no-store',
    signal: AbortSignal.timeout(10000) });
  if (!response.ok) return null;
  const bytes = await response.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  if (hash !== expectedHash) return null;
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

async function verifiedNotice(notice) {
  if (notice?.noticeUrl !== approvedNoticeUrl || notice.noticeSha256 !== approvedNoticeHash ||
      !uuid.test(notice.approvalId) || !uuid.test(notice.policyVersionId) ||
      !Number.isSafeInteger(notice.noticeVersion) || notice.noticeVersion < 1) return null;
  return readNotice(noticePath, approvedNoticeHash);
}

function validEnrollmentNotice(notice) {
  return notice?.noticeUrl === enrollmentNoticeUrl &&
    uuid.test(notice.approvalId) && uuid.test(notice.policyVersionId) &&
    /^[a-f0-9]{64}$/.test(notice.noticeSha256) &&
    Number.isSafeInteger(notice.noticeVersion) && notice.noticeVersion > 0;
}

export async function mount(panel, client) {
  const view = document.createElement('div');
  view.innerHTML = `
    <h3>개인 건강수첩</h3>
    <p class="status" role="status"></p>
    <p><a href="/unified-1225/health02/privacy-notice" target="_blank" rel="noopener noreferrer">개인정보 안내 원문</a></p>
    <fieldset>
      <legend>건강수첩 이용</legend>
      <div class="controls"><button type="button" data-refresh>다시 확인</button></div>
      <label data-pet-label hidden>반려동물 <select data-pet></select></label>
      <form data-enroll hidden>
        <h4>반려동물 등록</h4>
        <p>반려동물 이름과 종류를 내 닥터펫 계정에 등록합니다. 건강수첩 이용 동의는 등록 후 선택할 수 있습니다.</p>
        <details open>
          <summary>반려동물 등록 개인정보 수집·이용 안내</summary>
          <p><a href="/unified-1225/health02/pet-registration-privacy-notice" target="_blank" rel="noopener noreferrer">반려동물 등록 안내 원문</a></p>
          <p class="notice" data-enroll-notice></p>
        </details>
        <div class="fields">
          <label>반려동물 이름 <input name="petName" required maxlength="160" autocomplete="off"></label>
          <label>반려동물 종류
            <select name="species" required>
              <option value="">선택해 주세요</option>
              <option value="DOG">강아지</option>
              <option value="CAT">고양이</option>
              <option value="OTHER">기타</option>
            </select>
          </label>
        </div>
        <label class="check"><input name="noticeRead" type="checkbox" required> 반려동물 등록 개인정보 수집·이용에 동의합니다.</label>
        <label class="check"><input name="primaryGuardian" type="checkbox" required> 저는 이 반려동물의 주 보호자입니다.</label>
        <button type="submit" class="primary" disabled>반려동물 등록</button>
      </form>
      <form data-accept hidden>
        <details>
          <summary>개인정보 수집·이용 안내</summary>
          <p class="notice" data-notice></p>
        </details>
        <label class="check"><input name="accepted" type="checkbox" required> 개인정보 수집·이용에 동의합니다.</label>
        <button type="submit" class="primary">동의하고 수첩 열기</button>
      </form>
      <div data-notebook hidden>
        <form data-save>
          <div class="fields">
            <label>기록 종류 <select name="recordKind"><option value="OBSERVATION">건강 관찰</option><option value="CARE_NOTE">돌봄 메모</option><option value="OTHER">기타</option></select></label>
            <label>기록일 <input name="recordedOn" type="date" required></label>
            <label class="wide">메모 <textarea name="noteText" rows="4" maxlength="8000" required></textarea></label>
          </div>
          <button type="submit" class="primary">저장</button>
        </form>
        <h4>내 기록</h4>
        <ul class="records" data-entries></ul>
        <button type="button" data-next hidden>기록 더 보기</button>
      </div>
      <details data-consents hidden>
        <summary>동의 이력 및 철회</summary>
        <ul class="records" data-receipts></ul>
      </details>
    </fieldset>
  `;
  panel.replaceChildren(view);
  panel.hidden = false;

  const $ = selector => view.querySelector(selector);
  const controls = $('fieldset');
  const status = $('.status');
  const pets = $('[data-pet]');
  const enrollForm = $('[data-enroll]');
  const enrollButton = enrollForm.querySelector('button[type="submit"]');
  const enrollNoticeText = $('[data-enroll-notice]');
  const acceptForm = $('[data-accept]');
  const saveForm = $('[data-save]');
  const notebook = $('[data-notebook]');
  const entries = $('[data-entries]');
  const nextButton = $('[data-next]');
  const attempts = new Map();
  let busy = false;
  let currentPet = null;
  let consentNotice = null;
  let registrationNotice = null;
  let cursor = null;

  saveForm.elements.recordedOn.value = dateInSeoul();
  const active = () => view.parentNode === panel && client.loggedIn !== false;
  const request = (operation, payload = {}) => client.request(rpc, {
    method: 'POST',
    body: { p_operation: operation, p_payload: payload },
  });
  const requestEnrollment = (operation, payload = {}) => client.request(enrollmentRpc, {
    method: 'POST',
    body: { p_operation: operation, p_payload: payload },
  });

  async function run(work, failureMessage) {
    if (busy || !active()) return;
    busy = true;
    controls.disabled = true;
    status.textContent = '확인하고 있습니다.';
    try {
      await work();
    } catch (error) {
      if (!active()) return;
      status.textContent = (error.status === 401 && error.authRequired !== false)
        ? '로그인이 만료됐습니다. 다시 로그인해 주세요.'
        : failureMessage;
    } finally {
      controls.disabled = false;
      busy = false;
    }
  }

  function resetPetView() {
    consentNotice = null;
    acceptForm.reset();
    acceptForm.hidden = true;
    $('[data-notice]').textContent = '';
    notebook.hidden = true;
    entries.replaceChildren();
    cursor = null;
    nextButton.hidden = true;
  }

  function hideEnrollment() {
    registrationNotice = null;
    enrollForm.hidden = true;
    enrollForm.elements.noticeRead.checked = false;
    enrollForm.elements.primaryGuardian.checked = false;
    enrollNoticeText.textContent = '';
    enrollButton.disabled = true;
  }

  function registrationConfirmed() {
    return customerFeatures.healthEnrollment && !enrollForm.hidden && registrationNotice &&
      enrollForm.elements.noticeRead.checked && enrollForm.elements.primaryGuardian.checked;
  }

  async function offerEnrollment(notebookReady = true) {
    if (!customerFeatures.healthEnrollment) return;
    let eligibility;
    try {
      eligibility = await requestEnrollment('status');
    } catch (error) {
      if (error.status === 403) return;
      throw error;
    }
    if (!active() || eligibility?.eligible !== true) return;
    if (eligibility.enrolled === true) {
      status.textContent = notebookReady
        ? '등록한 반려동물의 건강수첩을 불러오지 못했습니다. 다시 확인해 주세요.'
        : '등록한 반려동물을 확인했습니다. 개인 건강수첩을 준비하고 있습니다.';
      return;
    }
    if (eligibility.enrolled !== false || eligibility.enrollmentAvailable !== true) return;
    const notice = eligibility.enrollmentNotice;
    const text = validEnrollmentNotice(notice) ? await readNotice(enrollmentNoticePath, notice.noticeSha256) : null;
    if (!active()) return;
    if (!text) {
      status.textContent = '승인된 반려동물 등록 개인정보 안내문을 확인할 수 없습니다.';
      return;
    }
    registrationNotice = notice;
    enrollNoticeText.textContent = text;
    enrollForm.hidden = false;
    status.textContent = '반려동물 정보를 입력하고 개인정보 안내를 확인해 주세요.';
  }

  function showReceipts(receipts) {
    const list = $('[data-receipts]');
    list.replaceChildren();
    $('[data-consents]').hidden = receipts.length === 0;
    for (const receipt of receipts) {
      const item = document.createElement('li');
      item.className = 'record';
      const title = document.createElement('strong');
      title.textContent = receipt.status === 'AGREED' ? '동의 완료' : '동의 철회';
      const date = document.createElement('p');
      date.textContent = '확인번호 ' + receipt.receipt_id;
      item.append(title, date);
      if (receipt.status === 'AGREED') {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = '동의 철회';
        const warning = document.createElement('p');
        warning.textContent = '철회하면 이 동의로만 보관하던 수첩 기록이 삭제됩니다.';
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = '동의 철회 확인';
        button.addEventListener('click', () => run(async () => {
          const result = await request('withdraw', {
            receiptId: receipt.receipt_id,
            approvalId: receipt.approval_id,
            policyVersionId: receipt.policy_version_id,
          });
          if (!active()) return;
          if (result?.status !== 'WITHDRAWN') throw new Error('WITHDRAWAL_UNCONFIRMED');
          attempts.clear();
          saveForm.reset();
          saveForm.elements.recordedOn.value = dateInSeoul();
          resetPetView();
          await refresh('동의를 철회했습니다.');
        }, '철회 결과를 확인할 수 없습니다. 다시 확인해 주세요.'));
        details.append(summary, warning, button);
        item.append(details);
      }
      list.append(item);
    }
  }

  async function loadEntries(next = false) {
    const payload = { petId: currentPet, limit: 20 };
    if (next && cursor) {
      payload.cursorAt = cursor.createdAt;
      payload.cursorId = cursor.id;
    }
    const page = await request('list', payload);
    if (!active()) return;
    if (!Array.isArray(page?.entries)) {
      resetPetView();
      status.textContent = unavailable(page?.reason);
      return;
    }
    if (page.entries.some(record => record?.petId !== currentPet)) throw new Error('ENTRY_SCOPE_MISMATCH');
    if (!next) entries.replaceChildren();
    if (!next && page.entries.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = '저장한 기록이 없습니다.';
      entries.append(empty);
    }
    for (const record of page.entries) {
      const item = document.createElement('li');
      item.className = 'record';
      const heading = document.createElement('strong');
      heading.textContent = [record.recordedOn, labels[record.recordKind]].filter(Boolean).join(' · ');
      const note = document.createElement('p');
      note.textContent = record.noteText;
      item.append(heading, note);
      entries.append(item);
    }
    cursor = page.nextCursor;
    nextButton.hidden = !cursor;
  }

  async function loadPet() {
    const petId = pets.value;
    if (petId !== currentPet) {
      saveForm.reset();
      saveForm.elements.recordedOn.value = dateInSeoul();
    }
    currentPet = petId;
    resetPetView();
    if (!petId) {
      status.textContent = '건강수첩을 볼 반려동물을 선택해 주세요.';
      return;
    }
    const state = await request('status', { petId });
    if (!active()) return;
    if (!state?.available) {
      status.textContent = unavailable(state?.reason);
      return;
    }
    if (state.petId !== petId) throw new Error('PET_SCOPE_MISMATCH');
    if (state.accepted === true) {
      notebook.hidden = false;
      status.textContent = '';
      await loadEntries();
      return;
    }
    if (state.receipt) {
      status.textContent = '현재 반려동물의 동의 범위를 다시 확인해야 합니다. 개인정보 안내의 문의처로 문의해 주세요.';
      return;
    }
    const text = await verifiedNotice(state.notice);
    if (!active()) return;
    if (!text) {
      status.textContent = '승인된 개인정보 안내문을 확인할 수 없습니다.';
      return;
    }
    $('[data-notice]').textContent = text;
    consentNotice = state.notice;
    acceptForm.hidden = false;
    status.textContent = '안내를 읽고 동의 여부를 선택해 주세요.';
  }

  async function refresh(confirmation) {
    const selected = pets.value;
    resetPetView();
    hideEnrollment();
    const [history, animals] = await Promise.allSettled([request('consents'), request('pets')]);
    if (!active()) return;
    const notebookNotReady = animals.status === 'fulfilled' && animals.value?.available === false &&
      animals.value.reason === 'NOT_READY';
    if (history.status === 'fulfilled' && Array.isArray(history.value?.receipts)) {
      showReceipts(history.value.receipts);
    }
    pets.replaceChildren();
    $('[data-pet-label]').hidden = true;
    if (animals.status === 'rejected') {
      status.textContent = ({
        401: '로그인이 만료됐습니다. 다시 로그인해 주세요.',
        403: '보호자방과 주 보호자 연결이 확인되면 수첩을 이용할 수 있습니다.',
      })[animals.reason?.status] ?? '반려동물 정보를 확인할 수 없습니다. 다시 시도해 주세요.';
      if (animals.reason?.status === 403) await offerEnrollment();
    } else if (!animals.value?.available) {
      status.textContent = unavailable(animals.value?.reason);
      if (notebookNotReady) await offerEnrollment(false);
    } else if (!Array.isArray(animals.value.pets)) {
      status.textContent = '반려동물 정보를 확인할 수 없습니다. 다시 시도해 주세요.';
    } else {
      const options = animals.value.pets.filter(pet => uuid.test(pet?.id));
      if (options.length === 0) {
        status.textContent = '연결된 반려동물이 없습니다.';
        if (animals.value.pets.length === 0) await offerEnrollment();
      } else {
        for (const pet of options) {
          const option = document.createElement('option');
          option.value = pet.id;
          option.textContent = pet.name;
          pets.append(option);
        }
        if (options.some(pet => pet.id === selected)) pets.value = selected;
        $('[data-pet-label]').hidden = false;
        await loadPet();
      }
    }
    if (confirmation && active()) status.textContent = confirmation;
    return notebookNotReady;
  }

  $('[data-refresh]').addEventListener('click', () => run(refresh, '건강수첩을 확인할 수 없습니다.'));
  enrollForm.addEventListener('change', () => {
    enrollButton.disabled = !registrationConfirmed();
  });
  enrollForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!registrationConfirmed()) return;
    void run(async () => {
      const { petName, species } = enrollForm.elements;
      const name = petName.value.trim();
      if (!name || [...name].length > 80 || /\p{Cc}/u.test(name) || !speciesChoices.has(species.value)) {
        status.textContent = '반려동물 이름을 1자 이상 80자 이내로 입력하고 종류를 선택해 주세요.';
        return;
      }
      const { approvalId, policyVersionId, noticeVersion, noticeSha256 } = registrationNotice;
      let result;
      try {
        result = await requestEnrollment('register', {
          petName: name, species: species.value, accepted: true, primaryGuardian: true,
          approvalId, policyVersionId, noticeVersion, noticeSha256,
        });
      } catch (error) {
        if (active()) hideEnrollment();
        throw error;
      }
      if (!active()) return;
      hideEnrollment();
      if (result?.eligible !== true || result.enrolled !== true || !uuid.test(result.pet?.id)) {
        throw new Error('ENROLLMENT_UNCONFIRMED');
      }
      enrollForm.reset();
      let notebookNotReady;
      try {
        notebookNotReady = await refresh();
      } catch {
        if (active()) status.textContent = '반려동물을 등록했습니다. 다시 확인을 눌러 건강수첩을 불러와 주세요.';
        return;
      }
      if (active()) {
        if (notebookNotReady) {
          status.textContent = '반려동물을 등록했습니다. 개인 건강수첩을 준비하고 있습니다.';
        } else {
          status.textContent = pets.value === result.pet.id
            ? ['반려동물을 등록했습니다.', status.textContent].filter(Boolean).join(' ')
            : '반려동물을 등록했습니다. 다시 확인을 눌러 건강수첩을 불러와 주세요.';
        }
      }
    }, '등록 결과를 확인할 수 없습니다. 다시 확인을 눌러 등록 상태를 확인해 주세요.');
  });
  pets.addEventListener('change', () => run(loadPet, '반려동물의 건강수첩을 확인할 수 없습니다.'));
  nextButton.addEventListener('click', () => run(async () => {
    await loadEntries(true);
    if (status.textContent === '확인하고 있습니다.') status.textContent = '';
  }, '기록을 더 불러올 수 없습니다.'));

  acceptForm.addEventListener('submit', event => {
    event.preventDefault();
    void run(async () => {
      if (!consentNotice || !acceptForm.elements.accepted.checked) return;
      const { approvalId, policyVersionId, noticeVersion, noticeSha256 } = consentNotice;
      const receipt = await request('accept', {
        petId: currentPet, accepted: true, approvalId, policyVersionId, noticeVersion, noticeSha256,
      });
      if (!active()) return;
      if (receipt?.status !== 'AGREED') throw new Error('ACCEPTANCE_UNCONFIRMED');
      await refresh('동의가 저장됐습니다.');
    }, '동의 결과를 확인할 수 없습니다. 다시 확인해 주세요.');
  });

  saveForm.addEventListener('submit', event => {
    event.preventDefault();
    void run(async () => {
      const { recordKind, recordedOn, noteText } = saveForm.elements;
      const memo = noteText.value.trim();
      if (!memo || [...memo].length > 4000) {
        status.textContent = '메모를 1자 이상 4,000자 이내로 입력해 주세요.';
        return;
      }
      const payload = { petId: currentPet, recordKind: recordKind.value, recordedOn: recordedOn.value, noteText: memo };
      const signature = JSON.stringify(payload);
      let pending = attempts.get(currentPet);
      if (pending?.signature !== signature) {
        pending = { signature, operationId: crypto.randomUUID() };
        attempts.set(currentPet, pending);
      }
      const result = await request('save', { ...payload, operationId: pending.operationId });
      if (!active()) return;
      if (!result?.record?.id || result.record.petId !== currentPet) {
        status.textContent = result?.available === false ? unavailable(result.reason)
          : '저장 결과를 확인할 수 없습니다. 같은 내용으로 다시 저장해 주세요.';
        return;
      }
      attempts.delete(currentPet);
      noteText.value = '';
      status.textContent = '기록을 저장했습니다.';
      try { await loadEntries(); }
      catch { status.textContent = '기록을 저장했습니다. 다시 확인을 눌러 목록을 불러와 주세요.'; }
    }, '저장 결과를 확인할 수 없습니다. 같은 내용으로 다시 저장해 주세요.');
  });

  await run(refresh, '건강수첩을 확인할 수 없습니다.');
}
