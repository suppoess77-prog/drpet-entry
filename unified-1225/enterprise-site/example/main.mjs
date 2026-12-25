/* 닥터펫 기업 홈페이지 예시 (/unified-1225/enterprise-site/example/) — 정적 예시 페이지 스크립트 (2026-12-26)
   - 네트워크 요청 없음: 모든 동작은 화면 안 미리보기(모의)로만 처리한다.
   - __preview-guard.js(v2)와 함께 동작: POST·fetch·sendBeacon 없음, 폼은 JS에서 preventDefault.
   - 제품 버튼 → 문의 폼 자동 입력 / 복사 버튼 → 토스트 / 문의 폼 → 접수 완료 미리보기. */
const PRODUCTS = {
  consult: '상담 후 추천받기',
  vetview: '온뷰(VetView) 영상진단 AI 보조',
  renalcare: '리날케어(RenalCare) 신장케어 처방식',
  viton: '온바이탈(VitOn) 무선 활력징후 모니터',
  onclub: '온클럽(OnClub) 진료실 소모품 정기구독',
};

const toastEl = document.getElementById('es-toast');
let toastTimer = 0;
function toast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 3200);
}

const form = document.getElementById('inq-form');
const receipt = document.getElementById('inq-receipt');
const productSelect = document.getElementById('inq-product');
const messageField = document.getElementById('inq-message');
const clinicField = document.getElementById('inq-clinic');
const agreeLabel = document.querySelector('.check-row');
const agree = document.getElementById('inq-agree');

/* ── 원클릭 문의: 제품 버튼 → 문의 폼 자동 입력 + 이동 ───────── */
function askAbout(trigger) {
  const value = trigger.dataset.askProduct || 'consult';
  const kind = trigger.dataset.askKind || '문의';
  if (productSelect && Object.prototype.hasOwnProperty.call(PRODUCTS, value)) productSelect.value = value;
  const productName = PRODUCTS[value] || PRODUCTS.consult;

  // 문의 내용이 비어 있거나 이전 자동 문구면 새 요청으로 채운다.
  const autoText = `${kind} 요청드립니다. (${productName})`;
  if (messageField && (!messageField.value.trim() || messageField.dataset.auto === '1')) {
    messageField.value = autoText;
    messageField.dataset.auto = '1';
  }
  // 접수 완료 화면이 떠 있으면 다시 폼으로 되돌린다.
  showForm(false);
  const target = document.getElementById('contact');
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  window.setTimeout(() => { if (clinicField) clinicField.focus({ preventScroll: true }); }, 360);
  toast(`예시 화면입니다 — 실제 전송 대신 문의 폼에 "${kind} · ${productName}"을 채워 두었어요.`);
}
for (const trigger of document.querySelectorAll('[data-ask-product]')) {
  trigger.addEventListener('click', (event) => {
    if (trigger.tagName === 'A') event.preventDefault();
    askAbout(trigger);
  });
}

/* ── 복사 버튼 (카카오톡 채널 등) ─────────────────────────── */
for (const trigger of document.querySelectorAll('[data-copy]')) {
  trigger.addEventListener('click', async () => {
    const text = trigger.dataset.copy || '';
    const label = trigger.dataset.copyLabel || '내용';
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        toast(`예시 ${label}(${text})를 복사했어요.`);
      } else {
        toast(`예시 ${label}: ${text} (복사는 실제 서비스에서 동작합니다)`);
      }
    } catch {
      toast(`예시 ${label}: ${text} (복사는 실제 서비스에서 동작합니다)`);
    }
  });
}

/* 문의 폼: 모의 검증 → 접수 완료 미리보기 */
function clearErrors() {
  for (const label of form.querySelectorAll('label.is-invalid')) label.classList.remove('is-invalid');
  if (agreeLabel) agreeLabel.classList.remove('is-invalid');
}
function markInvalid(input) {
  const label = input.closest('label');
  if (label) label.classList.add('is-invalid');
}
function validate() {
  clearErrors();
  const problems = [];
  const clinic = form.elements.clinic;
  const name = form.elements.name;
  const phone = form.elements.phone;
  if (!clinic.value.trim()) { markInvalid(clinic); problems.push(clinic); }
  if (!name.value.trim()) { markInvalid(name); problems.push(name); }
  const digits = phone.value.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15 || !/^[0-9() -]+$/.test(phone.value.trim())) { markInvalid(phone); problems.push(phone); }
  if (!agree.checked) { if (agreeLabel) agreeLabel.classList.add('is-invalid'); problems.push(agree); }
  if (problems.length) {
    problems[0].focus({ preventScroll: false });
    toast('입력이 빠진 항목을 확인해 주세요.');
    return false;
  }
  return true;
}
function showForm(reset) {
  if (!form || !receipt) return;
  if (reset) {
    form.reset();
    clearErrors();
    if (messageField) { messageField.dataset.auto = ''; }
  }
  receipt.hidden = true;
  form.hidden = false;
  if (reset) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function showReceipt(values) {
  const set = (id, text) => { const node = document.getElementById(id); if (node) node.textContent = text; };
  set('rc-clinic', values.clinic);
  set('rc-product', PRODUCTS[values.product] || PRODUCTS.consult);
  set('rc-name', values.name);
  set('rc-phone', values.phone);
  set('rc-msg', values.message || '(작성한 문의 내용 없음)');
  form.hidden = true;
  receipt.hidden = false;
  receipt.focus({ preventScroll: true });
  receipt.scrollIntoView({ behavior: 'smooth', block: 'center' });
  toast('접수 완료 미리보기 — 예시 화면이라 실제로는 전송되지 않았습니다.');
}

if (form) {
  for (const control of form.querySelectorAll('input, select, textarea')) {
    control.addEventListener('input', () => {
      const label = control.closest('label');
      if (label) label.classList.remove('is-invalid');
      if (control === messageField) messageField.dataset.auto = '';
    });
  }
  if (agree) agree.addEventListener('change', () => { if (agreeLabel) agreeLabel.classList.remove('is-invalid'); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validate()) return;
    showReceipt({
      clinic: form.elements.clinic.value.trim(),
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      product: form.elements.product.value,
      message: form.elements.message.value.trim(),
    });
  });
  const resetBtn = document.getElementById('inq-reset');
  if (resetBtn) resetBtn.addEventListener('click', () => showForm(true));
  const again = document.getElementById('receipt-again');
  if (again) again.addEventListener('click', () => showForm(true));
}
