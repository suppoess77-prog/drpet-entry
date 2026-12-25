// Reused from healthroom v15 a154c72c395029cc5a7672919e3bda98d9821aaa; operating context adaptation.
import { mountBasicPhotoQuestionnaire } from './basic-photo-questionnaire.mjs';
import { add, button, checkRecord, isPhoto, showQuestionnaire, uuid, errorText } from './view.mjs?v=20261125-session-recovery1';
import {verifyHospitalNotice} from './contract.mjs';

export function mountGuardianForm(panel, api, scope, { signal, onExpired, onSubmitted }) {
  const holder = panel.querySelector('#questionnaireHolder');
  const photoHolder = panel.querySelector('#photoHolder');
  const photoNext = photoHolder.nextSibling;
  const fileInput = panel.querySelector('#guardianInquiryFiles');
  const fileNote = photoHolder.querySelector('[data-dp04-caption]');
  const oldFileNote = fileNote.textContent;
  const form = add(panel, 'form');
  form.className = 'intake-flow';
  const status = add(form, 'p');
  status.setAttribute('role', 'status');
  const fields = add(form, 'fieldset');
  fields.className = 'intake-fields';
  const pet = add(add(fields, 'label', '반려동물'), 'select');
  add(pet, 'option', '선택해 주세요').value = '';
  for(const row of scope.pets)add(pet,'option',row.name).value=row.id;
  add(fields, 'p', '접수 대상 병원 · ' + scope.hospitalName);
  const questionnaireSlot = add(fields, 'div');
  const photoSlot = add(fields, 'div');
  const previewButton = add(fields, 'button', '제공 내용과 동의 안내 확인');
  previewButton.type = 'submit';
  const review = add(form, 'section');
  review.className = 'intake-flow';
  review.hidden = true;
  const summary = add(review, 'div');
  const notice = add(review, 'p');
  notice.className = 'intake-notice';
  const allow = check('문진과 사진을 표시된 병원에 제공하는 데 동의합니다.');
  const disclose = check('병원 답변을 내 접수 내역에서 확인하는 데 동의합니다.');
  const send = button(review, '동의하고 접수', () => { void submit(); });
  const questionnaire = mountBasicPhotoQuestionnaire({
    enabled: true, separateConsent: true, holder: questionnaireSlot, documentTarget: panel.ownerDocument
  });

  photoSlot.append(photoHolder);
  holder.hidden = true;
  fileInput.value = '';
  fileNote.textContent = 'JPEG 또는 PNG 사진 한 장, 최대 1MB';
  let busy = false;
  let confirmed = null;
  let attempt = null;
  let admission=null,admissionAttempt=null;
  let photoUrl = null;
  let submitted = scope.intakeState === 'SUBMITTED';
  status.textContent = submitted ? '접수 기록에서 접수 상태와 병원 답변을 확인할 수 있습니다.' :
    '반려동물을 선택하고 직접 관찰한 내용과 사진을 입력해 주세요.';

  function check(label) {
    const wrapper = add(review, 'label', label);
    const input = add(wrapper, 'input');
    input.type = 'checkbox';
    wrapper.className = 'intake-check';
    input.addEventListener('change', syncControls);
    return input;
  }

  function syncControls() {
    fields.hidden = submitted;
    fields.disabled = busy || attempt !== null || submitted;
    review.hidden = !confirmed || submitted;
    allow.disabled = disclose.disabled = busy || attempt !== null;
    send.disabled = busy || !confirmed || !allow.checked || !disclose.checked;
    send.textContent = attempt ? '같은 접수 다시 확인' : '동의하고 접수';
  }

  function clearPreview() {
    confirmed = null;
    allow.checked = disclose.checked = false;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = null;
    summary.replaceChildren();
    notice.textContent = '';
  }

  function resetPreview() {
    if (attempt) return;
    clearPreview();
    syncControls();
  }

  function showError(error) {
    if (signal.aborted) return;
    if ((error?.status === 401 && error.authRequired !== false)) onExpired();
    else status.textContent = errorText(error);
  }

  async function preview(event) {
    event.preventDefault();
    if (busy || attempt || submitted || signal.aborted) return;
    resetPreview();
    if (!scope.pets.some(row=>row.id===pet.value)) {
      status.textContent = '접수할 반려동물을 선택해 주세요.';
      return;
    }
    const file = fileInput.files?.[0];
    busy = true;
    syncControls();
    status.textContent = '선택한 내용과 시행 동의 안내를 확인하고 있습니다.';
    try {
      const answers = questionnaire.readQuestionnaire();
      const petId=pet.value;
      if(admissionAttempt?.petId!==petId){admission=null;admissionAttempt={hospitalId:scope.hospitalId,petId,requestKey:crypto.randomUUID()};}
      if(!admission){
        const value=await api.admit({...admissionAttempt,signal});signal.throwIfAborted();
        if(!uuid(value?.admissionId)||!uuid(value.intakeId)||!uuid(value.photoReservationId)||value.hospitalId!==scope.hospitalId||value.petId!==petId||!(Date.parse(value.expiresAt)>Date.now()))throw Error('HEALTH02_RESPONSE_INVALID');
        admission=value;
      }
      const shown = await api.preview({
        admissionId:admission.admissionId,petId, hospitalId: scope.hospitalId, questionnaire: answers, file, signal
      });
      signal.throwIfAborted();
      if (shown?.hospitalId !== scope.hospitalId || shown.petId !== petId || shown.intakeId!==admission.intakeId ||
          !isPhoto(shown.photo) || shown.photo.mimeType !== file.type || shown.photo.byteSize !== file.size ||
          !/^[a-f0-9]{64}$/.test(shown.manifestSha256) || !/^[a-f0-9]{64}$/.test(shown.noticeSha256) ||
          !Number.isInteger(shown.noticeVersion) || typeof shown.noticeText !== 'string' || !shown.noticeText.trim() ||
          shown.questionnaire?.notes !== answers.notes ||
          shown.questionnaire?.category !== answers.category || shown.questionnaire.duration !== answers.duration ||
          JSON.stringify(shown.questionnaire.observations) !== JSON.stringify(answers.observations)) {
        throw Error('HEALTH02_RESPONSE_INVALID');
      }
      await verifyHospitalNotice(shown);signal.throwIfAborted();
      confirmed = { shown, file,admissionId:admission.admissionId };
      const heading = add(summary, 'h3', scope.hospitalName + '에 제공할 내용');
      heading.tabIndex = -1;
      showQuestionnaire(summary, shown.questionnaire);
      add(summary, 'p', '사진 1장 · ' + Math.ceil(file.size / 1024) + 'KB');
      photoUrl = URL.createObjectURL(file);
      const photo = add(summary, 'img');
      photo.alt = '선택한 접수 사진';
      photo.src = photoUrl;
      notice.textContent = shown.noticeText;
      status.textContent = '제공할 내용과 동의 안내를 읽고 선택해 주세요.';
      review.hidden = false;
      heading.focus();
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      if (!signal.aborted) syncControls();
    }
  }

  async function submit() {
    if (busy || submitted || !confirmed || send.disabled || signal.aborted) return;
    attempt ??= { ...confirmed, key: crypto.randomUUID(), slot: null, verified: false };
    busy = true;
    syncControls();
    const { shown, file, key,admissionId } = attempt;
    try {
      if (!attempt.slot) {
        status.textContent = '이 접수에 대한 동의와 사진 예약을 확인하고 있습니다.';
        const slot = await api.prepare({ admissionId,shown, accepted: allow.checked, replyDisclosure: disclose.checked, signal });
        signal.throwIfAborted();
        if (slot?.intakeId !== shown.intakeId || !uuid(slot.photoReservationId) || !uuid(slot.consentReceiptId)) {
          throw Error('HEALTH02_RESPONSE_INVALID');
        }
        attempt.slot = slot;
      }
      if (!attempt.verified) {
        status.textContent = '사진을 전송하고 원본 검증 결과를 확인하고 있습니다.';
        const receipt = await api.upload({ admissionId,slot: attempt.slot, file, signal });
        signal.throwIfAborted();
        if (receipt?.verified !== true || receipt.intakeId !== shown.intakeId ||
            receipt.receiptId !== attempt.slot.photoReservationId) throw Error('HEALTH02_RESPONSE_INVALID');
        attempt.verified = true;
      }
      status.textContent = '병원 접수 결과를 확인하고 있습니다.';
      const result = checkRecord(await api.submit({ admissionId,intakeId: shown.intakeId, key, signal }), {...scope,petId:shown.petId});
      signal.throwIfAborted();
      if (result.intakeId !== shown.intakeId) throw Error('HEALTH02_RESPONSE_INVALID');
      submitted = true;
      attempt = null;
      clearPreview();
      fileInput.value = '';
      questionnaire.dispose();
      status.textContent = scope.hospitalName + '에 접수했습니다.';
      onSubmitted(result.caseId);
    } catch (error) {
      showError(error);
    } finally {
      busy = false;
      if (!signal.aborted) syncControls();
    }
  }

  fields.addEventListener('input', resetPreview);
  fields.addEventListener('change', resetPreview);
  form.addEventListener('submit', preview);
  syncControls();
  return () => {
    attempt = null;
    admission=null;admissionAttempt=null;
    clearPreview();
    questionnaire.dispose();
    fileInput.value = '';
    fileNote.textContent = oldFileNote;
    panel.insertBefore(photoHolder, photoNext);
    form.remove();
    holder.hidden = false;
  };
}
