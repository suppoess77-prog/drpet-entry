import {readClinicBaseline} from '../../clinic-baseline-public.mjs?v=20261202-angri';
import {ANGRI_CLINIC_ID} from '../../clinic-public-navigation.mjs?v=20261202-angri';
import {readClinicNotices} from '../../clinic-share/pilot-runtime/25si-notices.mjs?v=20261202';
import {verifyEziGuardianShare} from '../../operating-rooms/direct-owner-share.mjs?v=20261128-care-prepub1';
import {clinicIntroduction,clinicPhoneLabel} from './approved-homepage.mjs?v=20261128-kakao-exact-ezi-25si';
import {mountClinicSharePanel,readDirectoryShareProof} from '../../clinic-share/clinic-link.mjs?v=20261202-clinic-aliases';
import {publicClinicDestination,clinicPilotHref,sharedPublishedClinicHref} from '../../clinic-public-navigation.mjs?v=20261202-clinic-aliases';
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
      <button type="button" data-first-draft-save hidden>확인하고 저장</button>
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
    ['병원명', official.name], ['주소', official.address], ['전화', clinicPhoneLabel(official.phone)],
    ['진료시간', content.hours], ['병원 소개', clinicIntroduction(official.name,content.introduction)],
    ['진료분야', content.careAreas.join('\n')], ['병원 공지사항', readClinicNotices(content.notice).map(x=>x.title+'\n'+x.body).join('\n\n')],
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

export function checkedReplacementBase(remote, {scopeMatches, pending, blocked, allowOtherClinics=false}={}){
  if(!scopeMatches||pending||blocked||(!allowOtherClinics&&remote?.managementId!=='310000001019980001')||!MANAGEMENT_ID.test(remote?.managementId||'')||remote.state!=='PUBLISHED'||!isRevision(remote.revision))return null;
  return remote.revision;
}
export function mountHomepagePublication(section, { client, api, active, run, storage = sessionStorage, contract = null, requestFirstSave, onStatus, compact=false, allowOtherClinics=false }) {
  const find = key => section.querySelector(`[data-${key}]`);
  const status = find('publication-status');
  const form = find('publication-confirm');
  const question = find('publication-question');
  const fields = find('publication-fields');
  const ack = find('publication-ack');
  const ackText = find('publication-ack-text');
  const submit = find('publication-submit');
  const publish = find('publish-review');
  const firstSave = find('first-draft-save');
  const withdraw = find('withdraw-review');
  const cancel = find('publication-cancel');
  const retry = find('publication-retry');
  const memberHomepage = find('open-member-homepage');
  const sharePanel=mountClinicSharePanel(section,{active:()=>active()&&section.isConnected,readPublicProof:readDirectoryShareProof,readLiveCare:clinic=>verifyEziGuardianShare(fetch,{clinic,signal:AbortSignal.timeout(5000)})});
  let view = {};
  let remote = null;
  let baseline = null;
  let publicationScope = null;
  let review = null;
  let pending = null;
  let storageFailed = false;
  let message = '';
  let statusGeneration = 0;

  const hasBaseline=()=>baseline!==null&&remote?.state==='NONE'&&remote.managementId===baseline.managementId&&publicationScope===view.scope;

  // Enrollment creates revision 1 without a save receipt. Require one explicit
  // owner confirmation instead of forcing an unrelated text change.
  function needsFirstSave() {
    return !contract && typeof requestFirstSave==='function' && remote?.state==='NONE' && !hasBaseline() &&
      publicationScope===view.scope && view.draft?.revision===1;
  }
  function canFirstSave() {
    return needsFirstSave() && !view.dirty && !view.blocked && !pending && !storageFailed && active();
  }

  function available(operation) {
    if (!remote || !view.scope || view.blocked || pending || storageFailed) return false;
    if (contract && !contract.canPublish(view.scope)) return false;
    if (operation === 'WITHDRAW') return remote.state === 'PUBLISHED';
    return Boolean(view.draft && !view.dirty && !needsFirstSave() && (remote.state !== 'PUBLISHED' ||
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
    if (!publicHref) {
      memberHomepage.hidden = true;
      memberHomepage.removeAttribute('href');
      return;
    }
    memberHomepage.href = publicHref;
    memberHomepage.textContent = '공개 홈페이지 보기';
  }

  function refreshControls() {
    const quietCompact=compact&&(!allowOtherClinics||remote?.state==='PUBLISHED'||hasBaseline());
    section.hidden = quietCompact ? !pending&&!storageFailed&&!message : !remote&&!pending&&!storageFailed&&!message;
    if(quietCompact){section.dataset.compactPublication='';}else delete section.dataset.compactPublication;

    const canPublish = available('PUBLISH');
    const canWithdraw = available('WITHDRAW');
    firstSave.hidden = !canFirstSave();
    firstSave.disabled = !canFirstSave() || Boolean(view.busy);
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
        ? '공개 중'
        : remote?.state === 'WITHDRAWN' ? '공개 내림' : needsFirstSave()
          ? (view.dirty ? '편집 화면에서 변경 내용을 먼저 저장해 주세요.' : '기본 정보가 맞으면 그대로 저장할 수 있어요. 저장만으로는 공개되지 않습니다.') : '공개 전');
  }

  function update(nextView) {
    if (nextView.scope !== view.scope) { publicationScope = null; sharePanel.clear(); }
    view = nextView;
    refreshControls();
  }

  function storageKey(scope) {
    if (contract) return contract.storageKey(scope);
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
    baseline = null;
    sharePanel.clear();
    refreshMemberHomepage();
    const query = new URLSearchParams(contract ? contract.publicationQuery(scope) : { hospitalId: scope.hospitalId, roomId: scope.roomId, publication: '1' });
    let next;
    try {
      next = checkedStatus(await client.request(api + '?' + query));
      if(compact&&allowOtherClinics&&!contract&&next.state==='NONE'&&next.managementId===ANGRI_CLINIC_ID){
        const proof=await readClinicBaseline(next.managementId).catch(()=>null);
        if(active()&&view.scope===scope&&generation===statusGeneration)baseline=proof;
      }
    } catch (error) {
      if (!active() || view.scope !== scope || generation !== statusGeneration) return;
      remote = null;
      sharePanel.clear();
      message = pending ? '공개 상태를 확인하지 못했습니다. 다시 조회해 주세요.' : '';
      refreshControls();
      onStatus?.();
      return;
    }
    if (!active() || view.scope !== scope || generation !== statusGeneration) return;
    remote = next;
    publicationScope = scope;
    try {
      const raw = storage.getItem(storageKey(scope));
      pending = raw === null ? null : (contract?.checkedWitness??checkedWitness)(JSON.parse(raw), scope, next.managementId);
      storageFailed = false;
      message = '';
      // Read-only operating check proved Hanbit's rev 1 is an initializer only,
      // with no valid save receipt or publication event. Never replay that request.
      if(!contract && next.managementId==='303000001020040004' && next.state==='NONE' &&
         view.draft?.id===scope.siteId && view.draft.revision===1 &&
         pending?.operation==='PUBLISH' && pending.expectedRevision===1){
        const key=storageKey(scope), archive=key+':obsolete:'+pending.requestKey;
        if(storage.getItem(key)!==raw)throw new Error('공개 요청 기록이 바뀌었습니다.');
        storage.setItem(archive,raw);
        if(storage.getItem(archive)!==raw)throw new Error('이전 공개 요청 기록을 보존하지 못했습니다.');
        clearPending(scope);
        message='예전 초기본의 공개 요청은 실행되지 않았어요. 확인하고 저장한 뒤 공개할 수 있습니다.';
      }
    } catch {
      storageFailed = true;
      message = '이전 공개 요청 기록을 확인할 수 없습니다. 운영 담당자에게 문의해 주세요.';
    }
    refreshControls();
    onStatus?.();
    if (!pending && !storageFailed) void sharePanel.update(next);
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

  async function send(witness, {reconcile=false}={}) {
    const scope = view.scope;
    const payload = contract ? contract.command(scope,witness,{reconcile}) : {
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
        const stored = (contract?.checkedWitness??checkedWitness)(JSON.parse(storage.getItem(storageKey(scope))), scope, witness.managementId);
        if (JSON.stringify(stored) !== JSON.stringify(witness)) throw new Error('공개 요청 기록 불일치');
        pending = stored;
      }
      sharePanel.clear();
      closeReview();
      const response = await client.request(api, { method: 'POST', body: payload });
      if (!active() || view.scope !== scope) return;
      if(contract)await contract.checkedReceipt(response,witness,scope);
      else checkedReceipt(response, witness);
      if (!active() || view.scope !== scope) return;
      if(contract)contract.verifyStoredWitness(storage.getItem(storageKey(scope)),witness,scope);
      clearPending(scope);
      await read();
      if (active() && !remote) message = '공개 요청은 확인했습니다. 서버 상태를 다시 조회해 주세요.';
    } catch (error) {
      if (!active() || view.scope !== scope) return;
      if (!contract?.retainPendingOnError && [400, 403, 405, 409].includes(error.status) && pending) {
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

  firstSave.addEventListener('click', () => { if (!firstSave.disabled && canFirstSave()) requestFirstSave(); });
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
    void run(() => send(witness,{reconcile:Boolean(contract)}));
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!active() || !review || !ack.checked || view.busy || !available(review.operation) ||
        review.remote !== remote || (review.operation === 'PUBLISH' && review.draft !== view.draft)) return;
    const scope=view.scope;
    const base = Object.freeze({
      operation: review.operation, requestKey: crypto.randomUUID(), expectedRevision: review.expectedRevision,
      managementId: remote.managementId, siteId: view.scope.siteId,
    });
    void run(async()=>{
      try{
        const witness=contract?await contract.makeWitness(scope,base):base;
        if(active()&&view.scope===scope)await send(witness);
      }catch{
        if(active()&&view.scope===scope){storageFailed=true;message='공개 요청 기록을 준비할 수 없습니다.';refreshControls();}
      }
    });
  });

  function replacementBase(){
    if(!compact||contract||!active()||!view.draft)return null;
    if(hasBaseline()&&!pending&&!view.blocked&&!storageFailed)return 0;
    return checkedReplacementBase(remote,{scopeMatches:Boolean(view.scope&&publicationScope===view.scope),pending,blocked:view.blocked||storageFailed,allowOtherClinics});
  }
  function savedNeedsApply(){
    const base=replacementBase();
    return base!==null&&Boolean(view.draft?.revision>Math.max(base,1));
  }
  async function applySaved(base,expectedRevision){
    if(base===null||replacementBase()!==base||view.draft?.revision!==expectedRevision||expectedRevision<=Math.max(base,1))return false;
    const scope=view.scope;
    await read();
    if(!active()||view.scope!==scope||replacementBase()!==base||view.draft?.revision!==expectedRevision||!available('PUBLISH'))return false;
    const witness=Object.freeze({operation:'PUBLISH',requestKey:crypto.randomUUID(),expectedRevision,managementId:remote.managementId,siteId:scope.siteId});
    await send(witness);
    return active()&&view.scope===scope&&!pending&&!storageFailed&&remote?.state==='PUBLISHED'&&remote.revision===expectedRevision;
  }
  function confirmedPublishedHref(expectedRevision){
    if(!isRevision(expectedRevision)||replacementBase()!==expectedRevision||view.draft?.revision!==expectedRevision)return null;
    return sharedPublishedClinicHref(remote.managementId)||null;
  }
  return { update, read, canFirstSave, replacementBase, savedNeedsApply, applySaved, confirmedPublishedHref };
}
