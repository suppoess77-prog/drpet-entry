// Reused from healthroom v15 a154c72c395029cc5a7672919e3bda98d9821aaa; operating context adaptation.
import { CATEGORIES, questionnaire } from './photo-contract-r2.mjs';
import { formatPhotoSubmittedAtKst } from './photo-submitted-at-kst.mjs';

export const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
export const isPhoto = photo => ['image/jpeg', 'image/png'].includes(photo?.mimeType) &&
  Number.isSafeInteger(photo.byteSize) && photo.byteSize > 0 && photo.byteSize <= 1024 * 1024;
const states = Object.freeze({ RECEIVED: '접수됨', REVIEWING: '병원 검토 중', REPLIED: '답변 등록됨' });
const durations = Object.freeze({ today: '오늘', days: '며칠', weeks: '몇 주 이상', unknown: '잘 모르겠음' });

export function add(parent, tag, text) {
  const element = parent.ownerDocument.createElement(tag);
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}

export function button(parent, label, action) {
  const element = add(parent, 'button', label);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function invalid() {
  throw Error('HEALTH02_RESPONSE_INVALID');
}

export function checkContext(value, role) {
  if (value?.role !== role || typeof value.ready!=='boolean' || !Array.isArray(value.hospitals) ||
      !Array.isArray(value.pets) || value.hospitals.some(h=>!uuid(h?.id)||typeof h.name!=='string') ||
      value.pets.some(p=>!uuid(p?.id)||typeof p.name!=='string') || value.capabilities?.appointment!==false) invalid();
  return value;
}

function inScope(record,scope) {
  return (!scope.hospitalId || record.hospitalId===scope.hospitalId) &&
    (!Array.isArray(scope.hospitalIds) || scope.hospitalIds.includes(record.hospitalId)) &&
    (scope.role!=='guardian' || (scope.petId ? record.petId===scope.petId : Array.isArray(scope.petIds)&&scope.petIds.includes(record.petId)));
}

export function checkSummary(record,scope) {
  if(!uuid(record?.caseId)||!uuid(record.admissionId)||!uuid(record.intakeId)||!uuid(record.hospitalId)||!uuid(record.petId)||
    !inScope(record,scope)||!Object.hasOwn(states,record.status)||!Number.isSafeInteger(record.revision)||record.revision<1)invalid();
  return record;
}

export function summaryLabel(record) {
  return '건강관리 접수 · '+states[record.status]+' · '+formatPhotoSubmittedAtKst(record.submittedAt);
}

export function checkRecord(record, scope, expectedCaseId) {
  if (!uuid(record?.caseId) || !uuid(record.intakeId) || !uuid(record.petId) ||
      !uuid(record.hospitalId) || !inScope(record,scope) ||
      (expectedCaseId && record.caseId !== expectedCaseId) ||
      !Object.hasOwn(states, record.status) || !Number.isSafeInteger(record.revision) || record.revision < 1 ||
      !isPhoto(record.photo) || !Array.isArray(record.replies) ||
      record.replies.some(reply => !uuid(reply?.id) || typeof reply.text !== 'string' || !reply.text ||
        reply.text.length > 4000 || (scope.role === 'guardian'
          ? reply.state !== 'PUBLISHED' : !['PUBLISHED', 'DRAFT', 'APPROVED'].includes(reply.state)))) invalid();
  return { ...record, questionnaire: questionnaire(record.questionnaire) };
}

export function recordLabel(record) {
  return CATEGORIES[record.questionnaire.category] + ' · ' + states[record.status] + ' · ' +
    formatPhotoSubmittedAtKst(record.submittedAt);
}

export function showQuestionnaire(parent, answers) {
  add(parent, 'p', '관찰 부위 ' + CATEGORIES[answers.category] + ' · ' + durations[answers.duration]);
  add(parent, 'p', answers.observations.join(' · '));
  if (answers.notes) add(parent, 'p', answers.notes).className = 'intake-text';
}

export function errorText(error) {
  if ((error?.status === 401 && error.authRequired !== false)) return '로그인 세션이 만료됐습니다. 다시 로그인해 주세요.';
  if (error?.status === 403 || error?.status === 404) return '이 계정에서 해당 접수를 이용할 수 없습니다.';
  if (error?.code === 'INTAKE_RETRY_SAME_KEY') return '요청이 중단되었습니다. 같은 내용으로 다시 시도해 주세요.';
  if (error?.status === 409) return '이 요청의 현재 상태를 확인해 주세요. 접수 내역을 새로 읽을 수 있습니다.';
  if (error?.status === 503) return '병원 접수 연결을 사용할 수 없습니다. 잠시 뒤 다시 확인해 주세요.';
  if (error?.message === 'HEALTH02_PHOTO_FORMAT_OR_SIZE') return 'JPEG 또는 PNG 사진 한 장을 1MB 이하로 선택해 주세요.';
  if (['CATEGORY_REQUIRED', 'DURATION_REQUIRED', 'OBSERVATIONS_REQUIRED'].includes(error?.message)) {
    return '관찰 부위, 기간과 관찰한 내용을 선택해 주세요.';
  }
  return '연결 결과를 확인하지 못했습니다. 다시 시도해 주세요.';
}
