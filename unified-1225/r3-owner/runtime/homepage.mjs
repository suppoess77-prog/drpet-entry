import {eziOwnerCare} from '../../clinic-share/pilot-runtime/ezi-confirmed-baseline.mjs?v=20261202-fixed-copy';
import {readClinicNotices} from '../../clinic-share/pilot-runtime/25si-notices.mjs?v=20261202';
import {PILOT_OWNER_ROOM} from '../../login/owner-homepage-entry.mjs';
import {clinicLandingIntroduction,standardClinicHours} from '../../clinic-share/pilot-runtime/clinic-landing-copy.mjs?v=20261202-fixed-copy';
import {twentyFiveIntro} from '../../clinic-share/pilot-runtime/25si-welcome.mjs?v=20261202-fixed-copy';
import {twentyFiveClinicHours} from '../../clinic-share/pilot-runtime/25si-hours.mjs?v=20261202';
import {mountSingleHomepagePhoto} from './single-homepage-photo.mjs?v=20261201-25si-direct-photo';
import {mountHomepageMediaEditor} from './homepage-media-editor.mjs?v=20261201-25si-clean-form';
import { canPreviewSavedOwner } from './owner-saved-preview.mjs?v=20261128-publish-template';
import { mountApprovedHomepage, clinicIntroduction } from './approved-homepage.mjs?v=20261218-p0';
import {
  normalizeSiteSave,
  requestHash,
  stableJson,
  validateSiteDraft,
} from './homepage-site-draft-domain.mjs';
import { customerFeatures } from './config.mjs';
import { homepagePublicationMarkup, mountHomepagePublication } from './homepage-publication.mjs?v=20261218-p0';

const ownerApi = '/functions/v1/clinic-owner-site/site';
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

// Only replace the stock introduction in the 25시 compact editor; do not modify custom copy.
export function compactClinicIntro(name, value){
 return twentyFiveIntro(value,clinicIntroduction(name,''));
}

export async function mount(panel, client, {contract = null, compact = false, isPilot = false} = {}) {
  panel.classList.add('dp-homepage-editor');
  const api = contract?.api ?? ownerApi;
  const publicationEnabled = contract?.publicationEnabled ?? customerFeatures.homepagePublication;
  panel.innerHTML = [
    '<h2 data-editor-title style="font-size:clamp(1.5rem,3vw,2rem);line-height:1.35;margin:0 0 1rem">홈페이지 관리</h2>',
    '<p data-hospital hidden></p>',
    '<p data-access-info>저장한 내용은 공개하기 전까지 원장님만 볼 수 있습니다.</p>',
    '<p class="status" role="status"></p>',
    '<p class="record-meta" data-revision></p>',
    '<form method="post" aria-busy="true">',
    '  <fieldset class="fields" disabled>',
    '    <legend>동물병원 기본 정보</legend>',
    '    <label>동물병원 이름 <input name="name" required maxlength="4000"></label>',
    '    <label>대표 전화 <input name="phone" type="tel" required maxlength="4000"></label>',
    '    <label class="wide">주소·오시는 길 <input name="address" required maxlength="4000"></label>',
    '    <label class="wide">진료시간 <textarea name="hours" rows="3" placeholder="요일별 진료시간, 휴게시간과 휴진일을 안내해 주세요." required maxlength="4000"></textarea></label>',
    '    <label class="wide">우리 동물병원 소개 <textarea name="introduction" rows="4" placeholder="우리 동물병원의 진료 방향과 보호자에게 전할 소개를 적어 주세요." maxlength="4000"></textarea></label>',
    '    <label class="wide">홈페이지 안내 문구 <textarea name="notice" rows="3" maxlength="4000"></textarea></label>',
    '    <label class="wide">진료분야 · 한 줄에 한 항목 <textarea name="careAreas" rows="3" maxlength="160039"></textarea></label>',
    '    <label class="wide">기존 홈페이지 HTTPS 주소 <input name="website" type="url" placeholder="https://" maxlength="4000"></label>',
    '  </fieldset>',
    '<section data-homepage-photos></section>',
    '  <div class="controls">',
    '    <button class="primary" type="submit">변경 내용 저장</button>',
    '    <button type="button" data-reset>이번 입력 취소</button>',
    '  </div>',
    '  <p class="record-meta" data-save-help aria-live="polite"></p>',
    '</form>',
    '<p class="record-meta" data-receipt hidden></p>',
    '<div class="controls">',
    '  <button type="button" data-load>저장 내용 다시 불러오기</button>',
    '  <button type="button" data-reconcile hidden>저장 결과 확인</button>',
    '</div>',
    publicationEnabled ? homepagePublicationMarkup : '',
  ].join('\n');
  const editorStyle = document.createElement('link');
  editorStyle.rel = 'stylesheet'; editorStyle.href = new URL('./homepage-editor.css?v=20261128-full-preview', import.meta.url).href;
  panel.prepend(editorStyle);

  const preview = document.createElement('details');
  preview.dataset.currentSitePreview = '';
  const previewTitle = document.createElement('summary'); previewTitle.textContent = compact ? '미리 보기' : '현재 입력 미리보기 · 원장 전용'; previewTitle.style.cssText = compact ? 'font-size:.95rem;font-weight:700;padding:.45rem 0;cursor:pointer' : 'font-size:1.5rem;font-weight:700;padding:1rem 0;cursor:pointer';
  if(contract){panel.querySelector('[data-access-info]').textContent='현재 승인된 담당자 권한으로 비공개 초안을 확인합니다. 편집 권한과 공개 권한은 각각 확인합니다.';previewTitle.textContent='현재 입력 미리보기 · 병원 담당자';}
  function previewStage(onClose=()=>{}) {
    const host = document.createElement('div');
    host.dataset.fullPreviewContent = '';
    const dialog = document.createElement('dialog');
    if (typeof dialog.showModal !== 'function') return {view:host,host,open(){},close(){}};
    dialog.className = 'owner-site-preview-dialog';
    dialog.setAttribute('aria-label',compact?'홈페이지 미리 보기':'동물병원 홈페이지 원장 전용 미리보기');
    const closeButton = document.createElement('button');
    closeButton.type='button';closeButton.className='owner-site-preview-close';
    closeButton.setAttribute('aria-label','미리보기 닫기');closeButton.textContent='닫기 ×';
    closeButton.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',onClose);
    dialog.append(host,closeButton);
    return {view:dialog,host,open(){if(!dialog.open&&dialog.isConnected){dialog.showModal();dialog.scrollTop=0;}},close(){if(dialog.open)dialog.close();}};
  }
  // Avoid squeezing the public layout into the narrow sidebar/editor column.
  // The native dialog supplies the same document-width layout as the public page.
  const currentStage = previewStage(()=>{preview.open=false;});
  const previewHost = currentStage.host; preview.append(previewTitle,currentStage.view);panel.append(preview);
  let previewView = null;
  const form = panel.querySelector('form');
  if(!compact)form.before(preview);
  const inputs = form.elements;
  const fieldset = form.querySelector('fieldset');
  const save = form.querySelector('button[type="submit"]');
  const reset = panel.querySelector('[data-reset]');
  const saveHelp = form.querySelector('[data-save-help]');
  const reload = panel.querySelector('[data-load]');
  const reconcile = panel.querySelector('[data-reconcile]');
  let compactPreviewButton;
  if(compact){
    preview.dataset.previewCompact = '';
    previewTitle.hidden = true;
    compactPreviewButton = document.createElement('button');
    compactPreviewButton.type = 'button';
    compactPreviewButton.textContent = '저장 전 미리보기';
    compactPreviewButton.dataset.ownerDraftPreview = '';
    compactPreviewButton.disabled = true;
    compactPreviewButton.setAttribute('aria-expanded','false');
    save.before(compactPreviewButton);
    compactPreviewButton.addEventListener('click',()=>{
      if(!active()||!ready||busy||mediaBusy)return;
      preview.open = !preview.open;
    });
    save.formNoValidate = true; // Validate changed fields explicitly, never block viewing an unchanged public page.
    reload.hidden=true;
    reconcile.textContent='저장 결과 확인';
  }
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
  const currentScope = () => contract ? contract.scopeQuery(scope) : ({ hospitalId: scope.hospitalId, roomId: scope.roomId });
  const canEdit = () => !contract || contract.canEdit(scope);
  const publication = publicationEnabled ? mountHomepagePublication(
    panel.querySelector('[data-publication]'), { client, api, active, run, contract:contract?.publicationContract ?? null,
      requestFirstSave:()=>form.requestSubmit(save), onStatus:()=>controls(), compact, allowOtherClinics:compact&&!isPilot },
  ) : null;

  const photoHost = panel.querySelector('[data-homepage-photos]');
  const photoEditor = !contract ? (compact?mountSingleHomepagePhoto:mountHomepageMediaEditor)(photoHost, {
    client, active, compact,
    onChange(media) { previewMedia = media; clearSavedPreview(); refreshPreview(); },
    onBusy(value) { mediaBusy = value; controls(); },
  }) : null;
  if (!photoEditor) photoHost.hidden = true;

  const savedPreview = document.createElement('section');
  savedPreview.hidden = true;
  const savedButton = document.createElement('button');
  savedButton.type = 'button'; savedButton.textContent = '저장본 미리보기 · 원장 전용';
  const savedNote = document.createElement('p');
  savedNote.textContent = '원장님만 보는 미리보기입니다. 저장하거나 공개하지 않습니다.';
  if(contract){savedButton.textContent='저장본 미리보기 · 병원 담당자';savedNote.textContent='현재 승인된 병원의 저장본입니다. 미리보기만으로 저장하거나 공개하지 않습니다.';}
  const savedStage = previewStage(), savedHost = savedStage.host;
  savedHost.hidden = true;
  savedPreview.append(savedButton, savedNote, savedStage.view);
  if(!compact)preview.before(savedPreview);
  let savedView = null;
  const savedAllowed = () => !compact && (contract?.canPreviewSaved ?? canPreviewSavedOwner)({ scope, draft: current, active: active(), ready, dirty, busy:busy || mediaBusy, pending, journalFailed });
  function clearSavedPreview() {
    savedStage.close();savedView?.clear(); savedView = null; savedHost.replaceChildren(); savedHost.hidden = true;
  }
  savedButton.addEventListener('click', () => {
    if (!savedAllowed()) { clearSavedPreview(); return; }
    clearSavedPreview();
    try {
      savedView = mountApprovedHomepage(savedHost, current.body.content, { mode: 'draft', media:photoEditor?.savedMedia ?? previewMedia, showPublicationPreview:true });
      savedHost.hidden = false;savedStage.open();
    } catch { announce('저장된 내용을 다시 읽은 후 확인해 주세요.'); }
  });

  function refreshPreview() {
    if (!active() || !ready || !preview.open) return;
    const value = {}; for (const key of textFields) value[key] = inputs.namedItem(key).value;
    value.careAreas = inputs.careAreas.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    previewView?.clear();
    if(compact)value.notice=readClinicNotices(value.notice).map(x=>x.title+'\n'+x.body).join('\n\n');
    try { previewView = mountApprovedHomepage(previewHost, value, { mode: 'draft', media:previewMedia, showPublicationPreview:true, hideDraftNotice:compact }); }
    catch { const message = document.createElement('p'); message.textContent = '입력 내용을 확인하면 미리보기가 표시됩니다.'; (previewHost.shadowRoot || previewHost).replaceChildren(message); }
  }
  preview.addEventListener('toggle',()=>{
    compactPreviewButton?.setAttribute('aria-expanded',String(preview.open));
    if(!preview.open){currentStage.close();return;}
    if(!active()||!ready)return;
    refreshPreview();currentStage.open();
  });
  function controls() {
    const allowed = savedAllowed();
    savedPreview.hidden = !allowed;
    if (!allowed) clearSavedPreview();
    if (!active()) return;
    // Empty editor shell is visible while loading; no stored values before verification.
    form.hidden = !ready && !busy;
    form.setAttribute('aria-busy', String(busy));
    preview.hidden = !ready;
    if(compactPreviewButton)compactPreviewButton.disabled = !ready || busy || mediaBusy;
    refreshPreview();
    photoEditor?.setLocked(busy || !ready || !!pending || journalFailed);
    fieldset.disabled = busy || mediaBusy || !ready || !!pending || journalFailed || !canEdit();
    publication?.update({ scope, draft: current, dirty, busy:busy || mediaBusy, blocked: !ready || !!pending || journalFailed });
    const firstSave = publication?.canFirstSave();
    const apply=compact&&publication?.replacementBase()!=null;
    save.disabled = fieldset.disabled || (!dirty && !firstSave && !apply);
    save.textContent = apply ? '저장하고 반영' : compact ? '저장' : firstSave && !dirty ? '확인하고 저장' : '변경 내용 저장';
    const hint = pending ? '저장 결과 확인을 먼저 눌러 주세요.' : busy || mediaBusy ? '처리 중입니다.' : journalFailed || !canEdit() ? '' : firstSave && !dirty ? '기본 정보가 맞으면 그대로 저장할 수 있어요. 아직 홈페이지는 공개되지 않습니다.' : !dirty ? '아직 변경한 내용이 없어요. 내용을 수정하면 저장할 수 있습니다.' : '진료시간과 병원 소개 등 필수 입력을 확인해 주세요.';
    const visibleHint=compact&&!pending&&!busy&&!mediaBusy?'':hint;
    if (saveHelp.textContent !== visibleHint) saveHelp.textContent = visibleHint;
    reset.disabled = busy || mediaBusy || !dirty || !!pending || journalFailed || !canEdit();
    reload.disabled = busy || mediaBusy || (dirty && !pending);
    reconcile.hidden = !pending || journalFailed;
    reconcile.disabled = busy || mediaBusy || !pending || journalFailed;
  }

  function readPending() {
    const raw = sessionStorage.getItem(journalKey);
    if (raw === null) return null;
    const value = contract ? contract.parseWitness(raw,scope) : parseWitness(raw);
    if (value.roomId !== scope.roomId || value.siteId !== scope.siteId) {
      throw new Error('이전 저장 요청과 현재 병원방을 확인해 주세요.');
    }
    return value;
  }

  function showDraft(draft, { preserveInput = false } = {}) {
    current = draft;
    ready = true;
    photoEditor?.setContext(scope, {saved:Boolean(draft)});
    revisionLabel.textContent = draft ? '' : '아직 저장된 내용이 없습니다.';
    revisionLabel.hidden = Boolean(draft);
    if (!preserveInput) {
      for (const key of textFields) {
        inputs.namedItem(key).value = draft?.body.content[key] ?? (key === 'name' ? scope.hospitalName : '');
      }
      if(compact&&scope.roomId===PILOT_OWNER_ROOM){
        inputs.namedItem('hours').value = twentyFiveClinicHours(inputs.namedItem('hours').value);
      }
      if(compact)inputs.namedItem('hours').value=standardClinicHours(inputs.namedItem('hours').value);
      inputs.introduction.value = (compact?(scope.roomId===PILOT_OWNER_ROOM?compactClinicIntro:clinicLandingIntroduction):clinicIntroduction)(inputs.namedItem('name').value,inputs.introduction.value);
      inputs.careAreas.value = (compact?eziOwnerCare(scope,draft):draft?.body.content.careAreas??[]).join('\n');
      dirty = false;
      if(compact)form.dispatchEvent(new Event('dp25-draft-loaded'));
    }
    controls();
  }

  async function read() {
    if (!scope) {
      const hint = contract ? contract.readHint() : ownerHint();
      const query = hint ? '?' + new URLSearchParams(hint).toString() : '';
      const response = await client.request(api + '/context' + query);
      if (!active()) return;
      scope = contract ? contract.checkedContext(response,hint) : checkedContext(response, hint);
      journalKey = contract ? contract.journalKey(scope) : 'doctorpet:homepage:pending:v2:' + scope.personId + ':' + scope.hospitalId;
      panel.querySelector('[data-hospital]').textContent = scope.hospitalName;
      panel.querySelector('[data-editor-title]').textContent = scope.hospitalName + ' 홈페이지 관리';
      try {
        pending = readPending();
      } catch {
        journalFailed = true;
      }
    }

    const response = await client.request(api + '?' + new URLSearchParams(currentScope()).toString());
    if (!active()) return;
    const draft = contract ? contract.scopedDraft(response,scope) : scopedDraft(response, scope);
    if (response.receipt !== null) throw new Error('서버 초안 조회 형식을 확인할 수 없습니다.');
    showDraft(draft, { preserveInput: dirty && !!pending });
    if (journalFailed) {
      announce('이전 저장 요청 기록을 확인할 수 없습니다. 운영 담당자에게 문의해 주세요.');
    } else if (pending) {
      announce('이전 저장 결과를 먼저 확인해 주세요. 서버 초안 조회만으로는 저장을 확정할 수 없습니다.');
    } else {
      announce(draft ? '' : '병원 홈페이지 내용을 입력해 주세요.');
    }
    void publication?.read();
  }

  function openConfirmedHomepage(expectedRevision) {
    const href = publication?.confirmedPublishedHref(expectedRevision);
    if (!active() || !href) return false;
    window.location.assign(href);
    return true;
  }

  async function committed(response, applyBase=null) {
    const draft = contract ? contract.scopedDraft(response,scope) : scopedDraft(response, scope);
    const receipt = response.receipt;
    if(contract){
      if(await contract.verifySave({response,scope,pending,draft})!==true)throw new Error('담당자 저장 영수증을 확인할 수 없습니다.');
    } else {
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
      if (receipt.inputHash !== verifiedHash) throw new Error('저장 영수증을 확인할 수 없습니다.');
    }
    if (!active()) return;
    if (stableJson(readPending()) !== stableJson(pending)) {
      throw new Error('저장 영수증을 확인할 수 없습니다.');
    }
    sessionStorage.removeItem(journalKey);
    if (readPending() !== null) throw new Error('저장 요청 기록을 정리할 수 없습니다.');
    pending = null;
    showDraft(draft);
    receiptLabel.textContent = '저장 완료 · 비공개 버전 ' + receipt.revision + ' · 영수증 ' + receipt.eventId;
    receiptLabel.hidden = compact;
    if(compact&&applyBase!==null){
      const applied=await publication.applySaved(applyBase,draft.revision);
      if(active() && (!applied || !openConfirmedHomepage(draft.revision)))announce(applied?'홈페이지에 반영했어요.':'내용은 저장했지만 홈페이지에 반영되지는 않았어요.');
    }else{
      announce(compact?'저장했어요.':'변경 내용을 저장했습니다. 공개하려면 공개할 내용 확인을 눌러 주세요.');
      void publication?.read();
    }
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
    if (error.status === 403) return contract ? '현재 병원의 담당자 권한을 확인할 수 없습니다.' : '현재 병원의 원장 권한을 확인할 수 없습니다.';
    if (error.status === 400) return '병원방에서 내 병원 홈페이지를 다시 열어 주세요.';
    return '서버 초안을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.';
  }

  form.addEventListener('input', event => {
    if (event.target.closest('[data-homepage-photos]')) return;
    if (!active() || busy || mediaBusy || pending || !ready || !canEdit()) return;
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
        body: contract ? contract.reconcileSave(scope,pending) : { operation: 'RECONCILE', ...currentScope(), requestKey: pending.requestKey },
      });
      if (active()) await committed(response);
    }, () => '같은 요청의 저장 영수증이 아직 확인되지 않았습니다. 운영 담당자에게 문의해 주세요.');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const applyBase=compact?(publication?.replacementBase()??null):null;
    const applyExisting=applyBase!==null&&publication.savedNeedsApply();
    if (!ready || (!dirty && !publication?.canFirstSave() && applyBase===null) || busy || mediaBusy || pending || journalFailed || !canEdit()) return;
    if ((dirty || applyBase===null || (applyBase===0&&!applyExisting)) && !form.reportValidity()) return;
    void run(async () => {
      if(!dirty&&applyBase!==null&&(applyBase!==0||applyExisting)){
        if(applyExisting){
          const applied=await publication.applySaved(applyBase,current.revision);
          if(active() && (!applied || !openConfirmedHomepage(current.revision)))announce(applied?'홈페이지에 반영했어요.':'홈페이지 반영을 완료하지 못했어요.');
        }else{
          // A photo selection is applied independently; do not save an unchanged form.
          await publication.read();
          if(active() && !openConfirmedHomepage(current.revision))announce('홈페이지 상태를 확인하지 못했어요. 다시 눌러 주세요.');
        }
        return;
      }
      const content = { ...(current?.body.content ?? { photos: [], staff: [], facilities: [] }) };
      for (const key of textFields) content[key] = inputs.namedItem(key).value;
      content.introduction = clinicIntroduction(content.name,content.introduction);
      content.careAreas = inputs.careAreas.value.split(/\r?\n/).map(item => item.trim()).filter(Boolean);
      const base = {
        ...currentScope(), requestKey: crypto.randomUUID(), expectedRevision: current?.revision ?? 0, content,
      };
      const command = contract ? contract.normalizeSave(base) : normalizeSiteSave(base);
      const inputHash = await (contract?.requestHash ?? requestHash)(command);
      if (!active()) return;
      try {
        pending = readPending();
        if (pending) {
          announce('이전 요청의 저장 결과를 먼저 확인해 주세요.');
          return;
        }
        const witness = contract ? contract.makeWitness(scope,command,inputHash) : {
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
      announce(compact?'저장하고 있어요.':'초안을 저장하고 영수증을 확인하고 있습니다.');
      const response = await client.request(api, { method: 'POST', body: command });
      if (active()) await committed(response,applyBase);
    }, error => {
      if (journalFailed) return '저장 요청 기록을 확인할 수 없습니다. 운영 담당자에게 문의해 주세요.';
      if (pending) return '저장 결과가 확인되지 않았습니다. 저장 결과 확인을 눌러 주세요.';
      if (error.code === 'SITE_WEBSITE_INVALID') return '기존 홈페이지 주소를 HTTPS로 입력해 주세요.';
      if (error.code === 'SITE_COMMAND_TOO_LARGE') return '입력 내용의 전체 크기를 줄여 주세요.';
      return '필수 입력 항목과 글자 수를 확인해 주세요.';
    });
  });

  announce('홈페이지 편집기 · 저장된 내용을 불러오는 중입니다.');
  await run(read, readError);
  return {dispose(){currentStage.close();photoEditor?.dispose();previewView?.clear();clearSavedPreview();}};
}
