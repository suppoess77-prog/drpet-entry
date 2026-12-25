/**
 * R37 owner-private DEV read-only notice preview.
 * The draft form remains disconnected from consent and intake.
 * No real consent, submission, storage, or external messaging is enabled.
 */
import {createPromotionNoticeConsentR19} from '../doctorpet7_promotion_candidate_R19/src/notice-display-consent-r19.mjs';

export const PROMOTION_NOTICE_VERSION = 'dp-promotion-privacy-20261108-v1';
export const PROMOTION_NOTICE_SHA256 = '1c62fb844d0b08dd32d962f1a94f55d4abe694968bff4fc9231934aadf39031e';
export const PROMOTION_NOTICE_PREVIEW_TEXT = "닥터펫 홍보체험단 개인정보 수집·이용 안내\n\n1. 개인정보처리자: 펫스니즈 주식회사(닥터펫)\n\n2. 수집·이용 목적: 홍보체험단 신청 접수, 신청자와 소속 병원·기업의 권한 확인, 신청 내용 검토, 신청 관련 담당자의 개별 연락, 처리 상태 및 이력 관리, 신청자 본인의 내역 조회.\n\n3. 수집·이용 항목: 신청자 내부 회원 식별번호, 신청 명의의 병원·기업 구분 및 내부 식별번호, 신청서에 작성한 제목·설명·모집 인원·지역·희망 기간·혜택·예산, 신청 고유번호·접수 시간·처리 상태 및 변경 이력. 기존 회원정보의 연락처를 신청 관련 개별 연락에 이용하는 경우 기존 개인정보 처리방침의 목적·범위를 별도로 준수합니다.\n\n4. 보유·이용 기간: 신청일로부터 최대 12개월 보유합니다. 신청이 처리 완료 또는 취소된 경우에는 해당 종료일로부터 90일을 보유기간으로 하되, 신청일로부터 12개월이 되는 날과 비교하여 먼저 도래하는 날까지 보유한 뒤 삭제합니다. 다른 법령에 따른 별도 보존 의무가 확인되는 자료는 그 법적 근거와 보존 기간을 별도로 고지하고 분리 관리합니다.\n\n5. 동의 거부 권리와 영향: 개인정보 수집·이용에 동의하지 않을 수 있습니다. 다만 동의하지 않으면 홍보체험단 신청서 접수와 신청 내역 관리 기능을 이용할 수 없습니다. 다른 닥터펫 회원 서비스 이용을 일괄 제한하지 않습니다.\n\n6. 개인정보 열람·정정·삭제·처리정지 등 문의: 펫스니즈 주식회사 닥터펫 개인정보 문의, suppoess@naver.com. 본인 확인 후 관계 법령에 따라 처리합니다.\n\n신청서 자유입력란에는 주민등록번호·계좌번호·진료기록 등 불필요한 개인정보나 민감정보를 입력하지 마세요.\n\n동의 확인: 위 안내를 읽고 개인정보 수집·이용에 동의합니다.\n";

export async function mountPromotionApprovedNoticeReview(guide, getAccess, loadNoticeReview) {
  if (!guide || typeof loadNoticeReview !== 'function' || guide.dataset.noticeReview) return;
  const initial = getAccess();
  if (initial?.kind !== 'hospital' || !initial.canRequest || !initial.subjectId) return;
  guide.dataset.noticeReview = 'pending';
  const gate = createPromotionNoticeConsentR19({
    getApprovedNotice: async () => {
      const approved = await loadNoticeReview(initial.subjectId);
      if (approved?.version !== PROMOTION_NOTICE_VERSION || approved.sha256 !== PROMOTION_NOTICE_SHA256) return null;
      return {...approved, text: PROMOTION_NOTICE_PREVIEW_TEXT};
    },
    getScope: () => {
      const current = getAccess();
      if (current?.kind !== 'hospital' || !current.canRequest) return null;
      return {active: true, key: current.key, subjectType: 'HOSPITAL', subjectId: current.subjectId};
    },
  });
  try {
    await gate.prepare();
    if (!guide.isConnected) return;
    gate.assertCurrentScope();
    const doc = guide.ownerDocument;
    const section = doc.createElement('section');
    section.className = 'if-privacy-review';
    const details = doc.createElement('details');
    const summary = doc.createElement('summary');
    summary.textContent = '개인정보 수집·이용 안내 보기';
    const status = doc.createElement('p');
    status.textContent = '서버에서 승인한 문안입니다. 이 검수 화면에서는 안내만 볼 수 있습니다.';
    const notice = doc.createElement('pre');
    notice.className = 'if-privacy-review-notice';
    notice.textContent = PROMOTION_NOTICE_PREVIEW_TEXT;
    details.append(summary, status, notice);
    section.append(details);
    guide.querySelector('.if-section-title')?.after(section);
  } catch {
    // Approval or scope could not be verified. Keep the existing guide only.
    delete guide.dataset.noticeReview;
  }
}

export function mountPromotionConsentR37Preview(form, getAccess) {
  if (!form || typeof getAccess !== 'function' ||
      form.querySelector('[data-promotion-r37-preview]')) return;
  const initial = getAccess();
  if (!initial?.canRequest || !initial?.key) return;
  const doc = form.ownerDocument;
  const section = doc.createElement('section');
  section.className = 'if-privacy-review if-wide';
  section.dataset.promotionR37Preview = 'true';
  section.dataset.noticeVersion = PROMOTION_NOTICE_VERSION;
  section.dataset.noticeSha256 = PROMOTION_NOTICE_SHA256;

  const details = doc.createElement('details');
  const summary = doc.createElement('summary');
  summary.textContent = '개인정보 수집·이용 안내 · 동의 화면 미리보기';
  const state = doc.createElement('p');
  state.className = 'if-privacy-review-state';
  state.setAttribute('role', 'status');
  state.textContent = '문구 확정 · 정식 서버 동의 연결 전 · 신청 접수 불가';
  const notice = doc.createElement('pre');
  notice.className = 'if-privacy-review-notice';
  notice.textContent = PROMOTION_NOTICE_PREVIEW_TEXT;
  const version = doc.createElement('p');
  version.className = 'if-privacy-review-version';
  version.textContent = '문안 버전: ' + PROMOTION_NOTICE_VERSION + ' · SHA-256: ' + PROMOTION_NOTICE_SHA256;
  const label = doc.createElement('label');
  label.className = 'if-privacy-review-checkbox';
  const checkbox = doc.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.disabled = true;
  checkbox.checked = false;
  checkbox.dataset.promotionPrivacyPreviewOnly = 'true';
  label.append(checkbox, doc.createTextNode(' 위 개인정보 수집·이용에 동의합니다 (서버 승인 전 선택 불가)'));
  details.append(summary, state, notice, version, label);
  section.append(details);

  const actions = form.querySelector('.if-actions');
  if (!actions) return;
  actions.before(section);

  // Exercise R37's actual fail-closed approval gate; never forge
  // SERVER_APPROVED_NOTICE from this text-approved preview.
  const gate = createPromotionNoticeConsentR19({
    getApprovedNotice: async () => ({approved: false, source: 'REVIEW_PENDING'}),
    getScope: () => {
      const current = getAccess();
      return {active: Boolean(current?.canRequest), key: current?.key || ''};
    },
  });
  void gate.prepare().then(
    () => { if (section.isConnected) state.textContent = '정식 서버 승인값을 다시 확인해 주세요.'; },
    error => {
      if (!section.isConnected || getAccess()?.key !== initial.key) return;
      state.textContent = error?.code === 'PROMOTION_NOTICE_NOT_APPROVED'
        ? '문구 확정 · 서버 동의 개통 미승인 · 현재 읽기 전용 미리보기입니다.'
        : '회원방·승인 상태 확인 중 · 동의 기능 비활성';
    },
  );
}
