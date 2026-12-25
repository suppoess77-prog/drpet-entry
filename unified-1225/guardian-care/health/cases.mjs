// Reused from healthroom v15 a154c72c395029cc5a7672919e3bda98d9821aaa; operating context adaptation.
import { add, button, checkRecord, checkSummary, summaryLabel, uuid, isPhoto, recordLabel, showQuestionnaire, errorText } from './view.mjs?v=20261125-session-recovery1';

export function mountCasePanel(holder, api, scope, { signal, onExpired }) {
  const owner = scope.role === 'owner';
  const root = add(holder, 'div');
  root.className = 'intake-flow';
  const status = add(root, 'p', '접수 기록을 불러오고 있습니다.');
  status.setAttribute('role', 'status');
  const refreshButton = button(root, '새로고침', () => { void refresh(selectedId); });
  const list = add(root, 'ul');
  list.className = 'intake-list';
  const more = button(root,'다음 접수 더 보기',()=>{void refresh(null,nextCursor);});more.hidden=true;
  const detail = add(root, 'section');
  detail.className = 'intake-flow intake-detail';
  detail.hidden = true;
  let rows = [];
  let currentList = null;
  let writing = false;
  let selectedId = null;
  let currentDetail = null;
  let photoUrl = null;
  let retry = null;
  let nextCursor=null;

  function clearDetail() {
    currentDetail?.abort();
    currentDetail = null;
    selectedId = null;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = null;
    detail.replaceChildren();
    detail.hidden = true;
  }

  function showError(error) {
    if (signal.aborted) return;
    if ((error?.status === 401 && error.authRequired !== false)) onExpired();
    else status.textContent = errorText(error);
  }

  function renderRows() {
    list.replaceChildren();
    for (const record of rows) {
      button(add(list, 'li'), summaryLabel(record), () => {
        if (!writing && !currentList) void openRecord(record.caseId, true);
      });
    }
  }

  async function refresh(caseId = null,beforeId=null) {
    if (signal.aborted || writing) return;
    currentList?.abort();
    const controller = new AbortController();
    currentList = controller;
    const active = AbortSignal.any([signal, controller.signal]);
    refreshButton.disabled = true;
    clearDetail();
    if(!beforeId){list.replaceChildren();rows=[];}
    more.disabled=true;
    status.textContent = '접수 기록을 불러오고 있습니다.';
    try {
      const options={signal:active,...(beforeId?{beforeId}:{})};
      const result = await (owner ? api.inbox({ ...options,hospitalId:scope.hospitalId,roomId:scope.roomId }) : api.own(options));
      active.throwIfAborted();
      if (!Array.isArray(result?.items)||result.items.length>50||result.nextCursor!==null&&!uuid(result.nextCursor)) throw Error('HEALTH02_RESPONSE_INVALID');
      const scopedItems=owner?result.items:result.items.filter(item=>{
        if(!uuid(item?.hospitalId))throw Error('HEALTH02_RESPONSE_INVALID');return item.hospitalId===scope.hospitalId;
      });
      rows = rows.concat(scopedItems.map(item => checkSummary(item, scope)));
      nextCursor=result.nextCursor;more.hidden=!nextCursor;
      renderRows();
      status.textContent = rows.length ? '조회한 접수 ' + rows.length + '건'+(nextCursor?' · 다음 목록이 있습니다.':'') : '조회할 수 있는 접수가 없습니다.';
      if (caseId && rows.some(row => row.caseId === caseId)) await openRecord(caseId);
      return true;
    } catch (error) {
      if (!active.aborted) showError(error);
      return false;
    } finally {
      if (currentList === controller) {
        currentList = null;
        refreshButton.disabled = writing;
        more.disabled=writing;
      }
    }
  }

  async function openRecord(caseId, focus = false) {
    clearDetail();
    selectedId = caseId;
    const controller = new AbortController();
    currentDetail = controller;
    const active = AbortSignal.any([signal, controller.signal]);
    status.textContent = '접수 상세를 불러오고 있습니다.';
    try {
      const record = checkRecord(await api.record(caseId, { signal: active }), scope, caseId);
      active.throwIfAborted();
      status.textContent = '접수 ' + rows.length + '건';
      renderDetail(record, active, focus);
    } catch (error) {
      if (!active.aborted) {
        clearDetail();
        showError(error);
      }
    }
  }

  function renderDetail(record, active, focus) {
    detail.replaceChildren();
    detail.hidden = false;
    const heading = add(detail, 'h3', '접수 상세');
    heading.tabIndex = -1;
    add(detail, 'p', recordLabel(record));
    showQuestionnaire(detail, record.questionnaire);
    const photoHolder = add(detail, 'div');
    const photoButton = button(detail, '접수 사진 열기', () => { void openPhoto(); });
    const replies = record.replies.filter(reply => reply.state === 'PUBLISHED');
    if (replies.length) {
      add(detail, 'h4', '보호자에게 공개된 병원 답변');
      for (const reply of replies) add(detail, 'p', reply.text).className = 'intake-text';
    } else {
      add(detail, 'p', '공개된 병원 답변이 없습니다.');
    }
    if (owner && record.status !== 'REPLIED') renderOwnerActions(record, active);
    if (!owner) {
      const summary=rows.find(r=>r.caseId===record.caseId);
      if(uuid(summary?.admissionId)) {
        const controls=add(detail,'fieldset'),label=add(controls,'label','이 접수의 병원 공유 동의를 철회합니다. 철회 후 접수와 답변을 다시 열 수 없습니다.'),check=add(label,'input');check.type='checkbox';
        const withdraw=button(controls,'이 접수 공유 동의 철회',()=>{void withdrawConsent(summary.admissionId,active,controls);});withdraw.disabled=true;
        check.addEventListener('change',()=>{withdraw.disabled=!check.checked;});
      }
    }
    if (focus) heading.focus();

    async function openPhoto() {
      if (active.aborted || photoButton.disabled) return;
      photoButton.disabled = true;
      try {
        const blob = await api.attachment(record.caseId, { signal: active });
        active.throwIfAborted();
        if (!(blob instanceof Blob) || !isPhoto({ mimeType: blob.type, byteSize: blob.size }) ||
            blob.type !== record.photo.mimeType || blob.size !== record.photo.byteSize) {
          throw Error('HEALTH02_RESPONSE_INVALID');
        }
        photoUrl = URL.createObjectURL(blob);
        const photo = add(photoHolder, 'img');
        photo.alt = '이 접수에 첨부된 사진';
        photo.src = photoUrl;
        photoButton.hidden = true;
      } catch (error) {
        if (!active.aborted) {
          if ([403, 404].includes(error?.status)) clearDetail();
          showError(error);
        }
      } finally {
        photoButton.disabled = false;
      }
    }
  }

  async function withdrawConsent(admissionId,active,controls) {
    if(writing||active.aborted)return;
    writing=controls.disabled=refreshButton.disabled=true;let removed=false;
    try {
      const result=await api.withdraw({admissionId,signal:active});active.throwIfAborted();
      if(!uuid(result?.receiptId)||result.status!=='WITHDRAWN'||!Number.isFinite(Date.parse(result.withdrawnAt)))throw Error('HEALTH02_RESPONSE_INVALID');
      removed=true;
    }catch(error){if(!active.aborted)showError(error);}
    finally{writing=controls.disabled=refreshButton.disabled=false;}
    if(removed&&!active.aborted){clearDetail();await refresh();if(!signal.aborted)status.textContent='이 접수의 병원 공유 동의를 철회했습니다.';}
  }

  function renderOwnerActions(record, active) {
    const controls = add(detail, 'fieldset');
    controls.className = 'intake-fields';
    const send = (type, data, message) => {
      void command({ type, caseId: record.caseId, revision: record.revision, ...data }, message, active, controls);
    };
    if (record.status === 'RECEIVED') {
      button(controls, '접수 확인', () => send('ACKNOWLEDGE', {}, '병원 접수를 확인했습니다.'));
      return;
    }
    const latest = record.replies.at(-1);
    if (latest?.state === 'APPROVED') {
      add(controls, 'h4', '승인된 답변');
      add(controls, 'p', latest.text).className = 'intake-text';
      button(controls, '보호자에게 답변 공개', () => send(
        'REPLY_PUBLISH', { replyId: latest.id, confirmed: true }, '보호자에게 답변을 공개했습니다.'
      ));
      return;
    }
    const form = add(controls, 'form');
    const reply = add(add(form, 'label', '답변 초안'), 'textarea');
    reply.rows = 4;
    reply.required = true;
    reply.maxLength = 4000;
    reply.value = latest?.text ?? '';
    const save = add(form, 'button', '답변 초안 저장');
    save.type = 'submit';
    const approve = latest?.state === 'DRAFT' ? button(controls, '저장한 답변 승인', () => send(
      'REPLY_APPROVE', { replyId: latest.id, reviewedText: latest.text, confirmed: true }, '저장한 답변을 승인했습니다.'
    )) : null;
    const change = () => {
      const text = reply.value.trim();
      save.disabled = !text || text === latest?.text;
      if (approve) approve.disabled = text !== latest.text;
    };
    reply.addEventListener('input', change);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!save.disabled) send('REPLY_DRAFT', { text: reply.value.trim() }, '답변 초안을 저장했습니다.');
    });
    change();
  }

  async function command(value, message, active, controls) {
    if (writing || active.aborted) return;
    const request = JSON.stringify(value);
    if (retry && retry.request !== request && retry.revision === value.revision && retry.caseId === value.caseId) {
      status.textContent = '이전 동작의 결과를 확인해 주세요. 같은 동작을 다시 시도하거나 새로고침해 주세요.';
      return;
    }
    if (retry?.request !== request) retry = { request, key: crypto.randomUUID(), caseId: value.caseId, revision: value.revision };
    writing = controls.disabled = refreshButton.disabled = true;
    status.textContent = '병원 처리 결과를 확인하고 있습니다.';
    let restored = null;
    try {
      const result = checkRecord(await api.command({ value, key: retry.key, signal: active }), scope, value.caseId);
      active.throwIfAborted();
      if (result.revision <= value.revision || !commandApplied(result, value)) throw Error('HEALTH02_RESPONSE_INVALID');
      restored = result;
      retry = null;
    } catch (error) {
      if (!active.aborted) {
        if ([403, 404].includes(error?.status)) clearDetail();
        showError(error);
      }
    } finally {
      writing = controls.disabled = refreshButton.disabled = false;
    }
    if (!active.aborted && restored) {
      rows = rows.map(row => row.caseId === restored.caseId ? {...row,status:restored.status,revision:restored.revision} : row);
      renderRows();
      clearDetail();
      selectedId = restored.caseId;
      currentDetail = new AbortController();
      renderDetail(restored, AbortSignal.any([signal, currentDetail.signal]), true);
      status.textContent = message;
    }
  }

  return {
    refresh,
    dispose() {
      currentList?.abort();
      clearDetail();
      rows = [];
      retry = null;
      root.remove();
    }
  };
}

function commandApplied(record, value) {
  if (value.type === 'ACKNOWLEDGE') return ['REVIEWING', 'REPLIED'].includes(record.status);
  if (value.type === 'REPLY_DRAFT') return record.replies.some(reply => reply.text === value.text);
  const reply = record.replies.find(item => item.id === value.replyId);
  if (value.type === 'REPLY_APPROVE') return ['APPROVED', 'PUBLISHED'].includes(reply?.state);
  return record.status === 'REPLIED' && reply?.state === 'PUBLISHED';
}
