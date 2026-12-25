import {mountHomepageMediaEditor} from './homepage-media-editor.mjs?v=20261125-session-recovery1';
import { canPreviewSaved25 } from './owner-saved-preview.mjs';
import { mountApprovedHomepage } from './approved-homepage.mjs?v=20261125-homepage-design2';
import {
  normalizeSiteSave,
  requestHash,
  stableJson,
  validateSiteDraft,
} from './homepage-site-draft-domain.mjs';
import { customerFeatures } from './config.mjs';
import { homepagePublicationMarkup, mountHomepagePublication } from './homepage-publication.mjs?v=20261201-clinic-pilot';

const api = '/functions/v1/clinic-owner-site/site';
const uuid = value => typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const revision = value => Number.isSafeInteger(value) && value >= 0 && value < 2147483647;
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const keysAre = (value, keys) => value !== null && typeof value === 'object' &&
  !Array.isArray(value) && Object.keys(value).sort().join(',') === keys;

function ownerHint() {
  const query = new URLSearchParams(window.location.search);
  const hospitals = query.getAll('hospitalId');
  const rooms = query.getAll('roomId');
  if (!hospitals.length && !rooms.length) return null;
  if (hospitals.length !== 1 || rooms.length !== 1 || ![hospitals[0], rooms[0]].every(uuid)) {
    throw new Error('병원방에서 내 병원 홈페이지를 다시 열어 주세요.');
  }
  return { hospitalId: hospitals[0].toLowerCase(), roomId: rooms[0].toLowerCase() };
}

function checkedContext(response, hint) {
  const scope = response?.data;
  if (response?.ok !== true || !keysAre(scope, 'hospitalId,hospitalName,personId,roomId,siteId') ||
      ![scope.hospitalId, scope.personId, scope.roomId, scope.siteId].every(uuid) ||
      typeof scope.hospitalName !== 'string' || !scope.hospitalName.trim() ||
      (hint && (scope.hospitalId !== hint.hospitalId || scope.roomId !== hint.roomId))) {
    throw new Error('현재 병원과 원장 권한을 확인할 수 없습니다.');
  }
  return Object.freeze(scope);
}

function scopedDraft(response, scope) {
  if (!keysAre(response, 'data,receipt,schema') || response.schema !== 'CG14_DRAFT_RESPONSE_V1') {
    throw new Error('서버 초안 형식을 확인할 수 없습니다.');
  }
  if (response.data === null) return null;
  const draft = validateSiteDraft(response.data, scope);
  if (draft.id !== scope.siteId) throw new Error('현재 병원의 초안을 확인할 수 없습니다.');
  return draft;
}

function parseWitness(raw) {
  const value = JSON.parse(raw);
  if (!keysAre(value, 'expectedRevision,inputHash,requestKey,roomId,siteId') ||
      ![value.requestKey, value.roomId, value.siteId].every(uuid) ||
      !revision(value.expectedRevision) || !digest(value.inputHash)) {
    throw new Error('저장 요청 기록을 확인할 수 없습니다.');
  }
  return Object.freeze(value);
}

export async function mount(panel, client) {
  panel.classList.add('dp-homepage-editor');
  panel.innerHTML = [
    '<header class="homepage-editor-heading"><p class="editor-eyebrow">무료 동물병원 홈페이지</p><h3>우리 동물병원의 첫인상을 관리하세요</h3><p class="editor-lead">진료시간과 소개를 입력하고 보호자 화면을 확인해 보세요. 초안을 저장한 뒤 공개할 내용을 직접 선택할 수 있습니다.</p></header>',
    '<p data-hospital></p>',
    '<p class="record-meta">초안을 저장해도 바로 공개되지 않습니다. 공개 상태는 아래에서 따로 관리합니다.</p>',
    '<p class="status" role="status"></p>',
    '<p class="record-meta" data-revision></p>',
    '<form method="post" hidden>',
    '  <fieldset class="fields">',
    '    <legend>동물병원 기본 정보</legend>',
    '    <label>동물병원 이름 <input name="name" required maxlength="4000"></label>',
    '    <label>대표 전화 <input name="phone" type="tel" required maxlength="4000"></label>',
    '    <label class="wide">주소·오시는 길 <input name="address" required maxlength="4000"></label>',
    '    <div class="wide editor-section-label">보호자가 궁금해하는 진료 안내</div>',
    '    <label class="wide">진료시간 <textarea name="hours" rows="3" placeholder="요일별 진료시간, 휴게시간과 휴진일을 안내해 주세요." required maxlength="4000"></textarea></label>',
    '    <label class="wide">우리 동물병원 소개 <textarea name="introduction" rows="4" placeholder="우리 동물병원의 진료 방향과 보호자에게 전할 소개를 적어 주세요." required maxlength="4000"></textarea></label>',
    '    <label class="wide">홈페이지 안내 문구 <textarea name="notice" rows="3" maxlength="4000"></textarea></label>',
    '    <label class="wide">진료분야 · 한 줄에 한 항목 <textarea name="careAreas" rows="3" maxlength="160039"></textarea></label>',
    '    <label class="wide">기존 홈페이지 HTTPS 주소 <input name="website" type="url" placeholder="https://" maxlength="4000"></label>',
    '  </fieldset>',
    '<section data-homepage-photos></section>',
    '  <div class="controls">',
    '    <button class="primary" type="submit">비공개 초안 저장</button>',
    '    <button type="button" data-reset>이번 입력 취소</button>',
    '  </div>',
    '</form>',
    '<p class="record-meta" data-receipt hidden></p>',
    '<div class="controls">',
    '  <button type="button" data-load>서버 초안 다시 읽기</button>',
    '  <button type="button" data-reconcile hidden>저장 결과 확인</button>',
    '</div>',
    customerFeatures.homepagePublication ? homepagePublicationMarkup : '',
  ].join('\n');
  const editorStyle = document.createElement('link');
  editorStyle.rel = 'stylesheet'; editorStyle.href = new URL('./homepage-editor.css?v=20261125-homepage-photo1', import.meta.url).href;
  panel.prepend(editorStyle);

  const preview = document.createElement('details');
  const previewTitle = document.createElement('summary'); previewTitle.textContent = '보호자 화면 미리보기';
  const previewHost = document.createElement('div'); preview.append(previewTitle, previewHost); panel.append(preview);
  let previewView = null;
  const form = panel.querySelector('form');
  const inputs = form.elements;
  const fieldset = form.querySelector('fieldset');
  const save = form.querySelector('button[type="submit"]');
  const reset = panel.querySelector('[data-reset]');
  const reload = panel.querySelector('[data-load]');
  const reconcile = panel.querySelector('[data-reconcile]');
  const status = panel.querySelector('.status');
  const revisionLabel = panel.querySelector('[data-revision]');
  const receiptLabel = panel.querySelector('[data-receipt]');
  const textFields = ['name', 'phone', 'address', 'hours', 'introduction', 'notice', 'website'];
  let scope = null;
  let journalKey = null;
  let current = null;
  let pending = null;
  let journalFailed = false;
  let ready = false;
  let dirty = false;
  let busy = false;
  let mediaBusy = false;
  let previewMedia = {photos:[],representativePhotoId:null};

  const active = () => panel.contains(form) && client.loggedIn;
  const announce = message => { if (active()) status.textContent = message; };
  const currentScope = () => ({ hospitalId: scope.hospitalId, roomId: scope.roomId });
  const publication = customerFeatures.homepagePublication ? mountHomepagePublication(
    panel.querySelector('[data-publication]'), { client, api, active, run },
  ) : null;

  const photoHost = panel.querySelector('[data-homepage-photos]');
  const photoEditor = mountHomepageMediaEditor(photoHost, {
    client, active,
    onChange(media) { previewMedia = media; clearSavedPreview(); refreshPreview(); },
    onBusy(value) { mediaBusy = value; controls(); },
  });

  const savedPreview = document.createElement('section');
  savedPreview.hidden = true;
  const savedButton = document.createElement('button');
  savedButton.type = 'button'; savedButton.textContent = '공개할 내용 확인 · 저장 v3 미리보기';
  const savedNote = document.createElement('p');
  savedNote.textContent = '원장 전용 비공개 미리보기입니다. 이 버튼은 저장하거나 게시하지 않습니다.';
  const savedHost = document.createElement('div');
  savedHost.hidden = true;
  savedPreview.append(savedButton, savedNote, savedHost);
  preview.before(savedPreview);
  let savedView = null;
  const savedAllowed = () => canPreviewSaved25({ scope, draft: current, active: active(), ready, dirty, busy:busy || mediaBusy, pending, journalFailed });
  function clearSavedPreview() {
    savedView?.clear(); savedView = null; savedHost.replaceChildren(); savedHost.hidden = true;
  }
  savedButton.addEventListener('click', () => {
    if (!savedAllowed()) { clearSavedPreview(); return; }
    clearSavedPreview();
    try {
      savedView = mountApprovedHomepage(savedHost, current.body.content, { mode: 'draft', media:photoEditor?.savedMedia ?? previewMedia });
      savedHost.hidden = false;
    } catch { announce('저장된 내용을 다시 읽은 후 확인해 주세요.'); }
  });

  function refreshPreview() {
    if (!active() || !ready || !preview.open) return;
    const value = {}; for (const key of textFields) value[key] = inputs.namedItem(key).value;
    value.careAreas = inputs.careAreas.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    previewView?.clear();
    try { previewView = mountApprovedHomepage(previewHost, value, { mode: 'draft', media:previewMedia }); }
    catch { const message = document.createElement('p'); message.textContent = '입력 내용을 확인하면 미리보기가 표시됩니다.'; (previewHost.shadowRoot || previewHost).replaceChildren(message); }
  }
  preview.addEventListener('toggle', refreshPreview);
  function controls() {
    const allowed = savedAllowed();
    savedPreview.hidden = !allowed;
    if (!allowed) clearSavedPreview();
    if (!active()) return;
    form.hidden = !ready;
    preview.hidden = !ready;
    refreshPreview();
    photoEditor?.setLocked(busy || !ready || !!pending || journalFailed);
    fieldset.disabled = busy || mediaBusy || !ready || !!pending || journalFailed;
    save.disabled = fieldset.disabled || !dirty;
    reset.disabled = busy || mediaBusy || !dirty || !!pending || journalFailed;
    reload.disabled = busy || mediaBusy || (dirty && !pending);
    reconcile.hidden = !pending || journalFailed;
    reconcile.disabled = busy || mediaBusy || !pending || journalFailed;
    publication?.update({ scope, draft: current, dirty, busy:busy || mediaBusy, blocked: !ready || !!pending || journalFailed });
  }

  function readPending() {
    const raw = sessionStorage.getItem(journalKey);
    if (raw === null) return null;
    const value = parseWitness(raw);
    if (value.roomId !== scope.roomId || value.siteId !== scope.siteId) {
      throw new Error('이전 저장 요청과 현재 병원방을 확인해 주세요.');
    }
    return value;
  }

  function showDraft(draft, { preserveInput = false } = {}) {
    current = draft;
    ready = true;
    photoEditor?.setContext(scope, {saved:Boolean(draft)});
    revisionLabel.textContent = draft ? '비공개 저장 버전 ' + draft.revision : '아직 저장된 초안이 없습니다.';
    if (!preserveInput) {
      for (const key of textFields) {
        inputs.namedItem(key).value = draft?.body.content[key] ?? (key === 'name' ? scope.hospitalName : '');
      }
      inputs.careAreas.value = draft?.body.content.careAreas.join('\n') ?? '';
      dirty = false;
    }
    controls();
  }

  async function read() {
    if (!scope) {
      const hint = ownerHint();
      const query = hint ? '?' + new URLSearchParams(hint).toString() : '';
      const response = await client.request(api + '/context' + query);
      if (!active()) return;
      scope = checkedContext(response, hint);
      journalKey = 'doctorpet:homepage:pending:v2:' + scope.personId + ':' + scope.hospitalId;
      panel.querySelector('[data-hospital]').textContent = scope.hospitalName;
      try {
        pending = readPending();
      } catch {
        journalFailed = true;
      }
    }

    const response = await client.request(api + '?' + new URLSearchParams(currentScope()).toString());
    if (!active()) return;
    const draft = scopedDraft(response, scope);
    if (response.receipt !== null) throw new Error('서버 초안 조회 형식을 확인할 수 없습니다.');
    showDraft(draft, { preserveInput: dirty && !!pending });
    if (journalFailed) {
      announce('이전 저장 요청 기록을 확인할 수 없습니다. 운영 담당자에게 문의해 주세요.');
    } else if (pending) {
      announce('이전 저장 결과를 먼저 확인해 주세요. 서버 초안 조회만으로는 저장을 확정할 수 없습니다.');
    } else {
      announce(draft ? '서버의 비공개 초안을 읽었습니다.' : '병원 홈페이지 초안을 입력해 주세요.');
    }
    void publication?.read();
  }

  async function committed(response) {
    const draft = scopedDraft(response, scope);
    const receipt = response.receipt;
    if (!pending || !draft || !keysAre(receipt, 'eventId,hospitalId,inputHash,outcome,personId,requestKey,revision,roomId,schema,siteId') ||
        receipt.schema !== 'CG14_SAVE_RECEIPT_V1' || receipt.outcome !== 'COMMITTED' ||
        receipt.requestKey !== pending.requestKey || receipt.personId !== scope.personId ||
        receipt.hospitalId !== scope.hospitalId || receipt.roomId !== scope.roomId ||
        receipt.siteId !== scope.siteId || receipt.revision !== pending.expectedRevision + 1 ||
        receipt.revision !== draft.revision || receipt.inputHash !== pending.inputHash || !uuid(receipt.eventId)) {
      throw new Error('저장 영수증을 확인할 수 없습니다.');
    }
    const verifiedHash = await requestHash({
      ...currentScope(),
      requestKey: pending.requestKey,
      expectedRevision: pending.expectedRevision,
      content: draft.body.content,
    });
    if (!active()) return;
    if (receipt.inputHash !== verifiedHash || stableJson(readPending()) !== stableJson(pending)) {
      throw new Error('저장 영수증을 확인할 수 없습니다.');
    }
    sessionStorage.removeItem(journalKey);
    if (readPending() !== null) throw new Error('저장 요청 기록을 정리할 수 없습니다.');
    pending = null;
    showDraft(draft);
    receiptLabel.textContent = '저장 완료 · 비공개 버전 ' + receipt.revision + ' · 영수증 ' + receipt.eventId;
    receiptLabel.hidden = false;
    announce('초안과 저장 영수증을 확인했습니다.');
    void publication?.read();
  }

  async function run(work, onError) {
    if (busy || mediaBusy || !active()) return;
    busy = true;
    controls();
    try {
      await work();
      if (active()) await photoEditor?.load();
    } catch (error) {
      if (active()) announce(onError(error));
    } finally {
      busy = false;
      controls();
    }
  }

  function readError(error) {
    if ((error.status === 401 && error.authRequired !== false)) return '다시 로그인해 주세요.';
    if (error.status === 403) return '현재 병원의 원장 권한을 확인할 수 없습니다.';
    if (error.status === 400) return '병원방에서 내 병원 홈페이지를 다시 열어 주세요.';
    return '서버 초안을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }

  form.addEventListener('input', event => {
    if (event.target.closest('[data-homepage-photos]')) return;
    if (!active() || busy || mediaBusy || pending || !ready) return;
    dirty = true;
    controls();
  });
  reset.addEventListener('click', () => {
    if (!active() || busy || mediaBusy || pending || !ready) return;
    showDraft(current);
    announce('이번 입력을 취소했습니다.');
  });
  reload.addEventListener('click', () => {
    if (!dirty || pending) void run(read, readError);
  });
  reconcile.addEventListener('click', () => {
    if (!pending || journalFailed) return;
    void run(async () => {
      const response = await client.request(api, {
        method: 'POST',
        body: { operation: 'RECONCILE', ...currentScope(), requestKey: pending.requestKey },
      });
      if (active()) await committed(response);
    }, () => '같은 요청의 저장 영수증이 아직 확인되지 않았습니다. 운영 담당자에게 문의해 주세요.');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!ready || !dirty || busy || mediaBusy || pending || journalFailed || !form.reportValidity()) return;
    void run(async () => {
      const content = { ...(current?.body.content ?? { photos: [], staff: [], facilities: [] }) };
      for (const key of textFields) content[key] = inputs.namedItem(key).value;
      content.careAreas = inputs.careAreas.value.split(/\r?\n/).map(item => item.trim()).filter(Boolean);
      const command = normalizeSiteSave({
        ...currentScope(), requestKey: crypto.randomUUID(), expectedRevision: current?.revision ?? 0, content,
      });
      const inputHash = await requestHash(command);
      if (!active()) return;
      try {
        pending = readPending();
        if (pending) {
          announce('이전 요청의 저장 결과를 먼저 확인해 주세요.');
          return;
        }
        const witness = {
          requestKey: command.requestKey, expectedRevision: command.expectedRevision, inputHash,
          roomId: scope.roomId, siteId: scope.siteId,
        };
        sessionStorage.setItem(journalKey, JSON.stringify(witness));
        pending = readPending();
        if (stableJson(pending) !== stableJson(witness)) throw new Error('기록 불일치');
      } catch {
        journalFailed = true;
        throw new Error('저장 요청 기록을 준비하지 못했습니다.');
      }
      receiptLabel.hidden = true;
      announce('초안을 저장하고 영수증을 확인하고 있습니다.');
      const response = await client.request(api, { method: 'POST', body: command });
      if (active()) await committed(response);
    }, error => {
      if (journalFailed) return '저장 요청 기록을 확인할 수 없습니다. 운영 담당자에게 문의해 주세요.';
      if (pending) return '저장 결과가 확인되지 않았습니다. 저장 결과 확인을 눌러 주세요.';
      if (error.code === 'SITE_WEBSITE_INVALID') return '기존 홈페이지 주소를 HTTPS로 입력해 주세요.';
      if (error.code === 'SITE_COMMAND_TOO_LARGE') return '입력 내용의 전체 크기를 줄여 주세요.';
      return '필수 입력 항목과 글자 수를 확인해 주세요.';
    });
  });

  announce('병원방 권한과 초안을 확인하고 있습니다.');
  await run(read, readError);
  return {dispose(){photoEditor?.dispose();previewView?.clear();clearSavedPreview();}};
}
