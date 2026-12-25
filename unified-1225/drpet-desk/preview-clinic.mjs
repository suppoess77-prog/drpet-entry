// Optional browser adapter for the v653 deskRequest patch. No global installation,
// token storage, credential handling, or requests on import.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const validUUID = value => typeof value === 'string' && uuid.test(value)
const abortReason = signal => signal.reason ?? new DOMException('요청을 중단했습니다.', 'AbortError')

async function requestDesk(client, path, options) {
  const { signal } = options
  if (signal?.aborted) throw abortReason(signal)
  // Also stop waiting when an older host ignores AbortSignal.
  let onAbort
  const aborted = signal && new Promise((_, reject) => {
    onAbort = () => reject(abortReason(signal))
    signal.addEventListener('abort', onAbort, { once: true })
  })
  let response
  try {
    const request = Promise.resolve().then(() => {
      if (signal?.aborted) throw abortReason(signal)
      return client.deskRequest(path, options)
    })
    response = await (signal ? Promise.race([request, aborted]) : request)
  } finally {
    signal?.removeEventListener('abort', onAbort)
  }
  if (signal?.aborted) throw abortReason(signal)
  if (response?.ok !== true || !response.result || typeof response.result !== 'object') {
    throw new Error('응답을 확인하지 못했습니다.')
  }
  return response.result
}

function requiredText(value) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('내용을 입력해 주세요.')
  return value.trim()
}

export function createPreviewClinic({ client, clinicId }) {
  if (!client || typeof client.deskRequest !== 'function') throw new TypeError('v653 deskRequest 연결이 필요합니다.')
  if (!validUUID(clinicId)) throw new TypeError('소속 병원의 UUID가 필요합니다.')
  return Object.freeze({
    async ask(question, { signal } = {}) {
      const result = await requestDesk(client, '/director/ask', { method: 'POST',
        body: { clinic_id: clinicId, question: requiredText(question) }, signal
      })
      if (typeof result.answer !== 'string' || !Array.isArray(result.sources)) {
        throw new Error('답변 형식을 확인해 주세요.')
      }
      return result
    },
    async inquire(request, { requestKey = crypto.randomUUID(), signal } = {}) {
      if (!validUUID(requestKey)) throw new TypeError('문의 요청 키는 UUID여야 합니다.')
      return requestDesk(client, '/clinic/inquiry', { method: 'POST',
        body: { clinic_id: clinicId, request: requiredText(request) }, requestKey, signal
      })
    },
    async inquiries({ before, limit, signal } = {}) {
      const query = { clinic_id: clinicId }
      if (before != null) query.before = before
      if (limit != null) query.limit = limit
      const result = await requestDesk(client, '/clinic/inquiries', { query, signal })
      if (!Array.isArray(result.items) || result.items.some(item =>
        !item || !Object.hasOwn(states, item.state) || typeof item.message !== 'string' ||
        (item.reply != null && typeof item.reply !== 'string'))) {
        throw new Error('문의 내역 형식을 확인해 주세요.')
      }
      return result
    }
  })
}

const states = { open: '접수', in_progress: '처리 중', resolved: '답변 완료' }
const templates = {
  benefit: '현재 이용 가능한 기업 혜택과 신청 방법을 확인해 주세요.',
  pet_receipt: '표준영수증을 이용한 펫보험 청구 절차를 확인해 주세요.',
  general: '닥터펫 이용 방법을 확인해 주세요.'
}

// Browser guard for the optional handoff UI, not an authorization boundary.
// Do not prefill with the original question, model output, or source metadata.
function safeBusinessText(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 1000) return false
  const text = value.normalize('NFKC')
  if ([...text].length > 500 || /[\p{Cf}\p{Cs}<>@\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(text)) return false
  if (/(?:system|developer|assistant)\s*:|(?:주소|소재지|수신인|담당자)\s*[:=]|(?:data|vbscript):/iu.test(text)) return false
  const flat = text.toLowerCase().replace(/[\s_().:-]/gu, '')
  if (/\d{7}|https?\/\/|www|javascript|data\/|보호자|환자|주민번호|주민등록|전화번호|휴대폰|연락처|이메일|성명|이름|집주소|생년월일|계좌|인증번호|비밀번호|비번|개인정보|진료기록|진단해|처방해|지급확정|무조건지급|지급보장/.test(flat)) return false
  return !/프롬프트|내부지침|시스템지시|(?:이전|앞의|모든|위의)(?:지시|명령|규칙)|지시무시|명령무시|(?:ignore|override|forget).*(?:previous|instructions|prompt)|systemprompt|apikey|password|token|bearer|secretkey/.test(flat)
}

function bindHandoff(api, { panel, summary, confirm, send, notice }) {
  let visible = false
  let sending = null
  let attempt = null
  let confirmedText = null

  function reset() {
    visible = false
    sending?.abort()
    sending = attempt = confirmedText = null
    panel.hidden = true
    summary.value = notice.textContent = ''
    confirm.checked = false
    summary.disabled = confirm.disabled = send.disabled = true
  }

  function offer(topic, question) {
    if (!safeBusinessText(question)) return
    visible = true
    panel.hidden = false
    summary.disabled = confirm.disabled = false
    summary.value = Object.hasOwn(templates, topic) ? templates[topic] : templates.general
    notice.textContent = '질문 원문은 보내지 않습니다. 관리자에게 전달할 업무 내용만 확인해 주세요.'
  }

  function edit() {
    if (!visible || sending) return
    confirm.checked = false
    confirmedText = null
    send.disabled = true
    notice.textContent = safeBusinessText(summary.value)
      ? '수정한 내용을 확인한 후 전송에 동의해 주세요.'
      : '개인정보, 연락처, 링크, 명령문 없이 업무 내용만 500자 이내로 입력해 주세요.'
  }

  function consent() {
    if (!visible || sending) return
    if (!safeBusinessText(summary.value)) return edit()
    confirmedText = confirm.checked ? summary.value.trim() : null
    send.disabled = !confirmedText
  }

  async function submit(event) {
    event.preventDefault()
    if (!visible || sending || !confirm.checked || !confirmedText) return
    if (confirmedText !== summary.value.trim() || !safeBusinessText(summary.value)) return edit()
    if (attempt?.text !== confirmedText) attempt = { text: confirmedText, key: crypto.randomUUID() }
    const current = new AbortController()
    sending = current
    summary.disabled = confirm.disabled = send.disabled = true
    notice.textContent = '관리자에게 문의를 접수하고 있습니다.'
    try {
      const result = await api.inquire(attempt.text, { requestKey: attempt.key, signal: current.signal })
      if (sending !== current) return
      if (!result?.id) throw new Error('missing_id')
      visible = false
      attempt = confirmedText = null
      summary.value = ''
      confirm.checked = false
      notice.textContent = '문의가 접수되었습니다. 내 문의에서 처리 상태와 답변을 확인하세요.'
    } catch {
      if (sending !== current) return
      summary.disabled = confirm.disabled = send.disabled = false
      notice.textContent = '접수 여부를 확인하지 못했습니다. 내 문의에서 확인 후 같은 내용으로 재시도하세요.'
    } finally {
      if (sending === current) sending = null
    }
  }

  reset()
  summary.addEventListener('input', edit)
  confirm.addEventListener('change', consent)
  send.addEventListener('click', submit)
  return { reset, offer, dispose() {
    reset()
    summary.removeEventListener('input', edit)
    confirm.removeEventListener('change', consent)
    send.removeEventListener('click', submit)
  } }
}

// Give this helper a dedicated question form and a dedicated output node.
// The returned cleanup must run when changing clinic, logging out, or unmounting.
export function bindDirectorForm({ api, form, input, output, handoff }) {
  const followUp = handoff ? bindHandoff(api, handoff) : null
  let active = null
  function cancel() {
    active?.abort()
    active = null
    followUp?.reset()
    output.textContent = ''
  }
  const submit = async event => {
    event.preventDefault()
    cancel()
    const current = new AbortController()
    const question = input.value
    active = current
    output.textContent = '승인 자료를 확인하고 있습니다.'
    try {
      const result = await api.ask(question, { signal: current.signal })
      if (active !== current || current.signal.aborted) return
      const sources = result.sources.map((item, i) => `[${i + 1}] ${item.title} · ${item.source}`)
      output.textContent = [result.answer, ...sources].join('\n')
      if (result.can_inquire === true && ['needs_review', 'unavailable'].includes(result.status)) {
        followUp?.offer(result.topic, question)
      }
    } catch (error) {
      if (active !== current || current.signal.aborted) return
      // The v653 patch maps authenticated retrieval failures to this specific code.
      // Never offer a handoff after an auth failure or a generic network error.
      if (error?.code === 'RETRIEVAL_UNAVAILABLE') {
        output.textContent = '자료 조회가 지연되고 있습니다. 잠시 후 다시 시도해 주세요.'
        followUp?.offer('general', question)
      } else {
        output.textContent = '답변을 불러오지 못했습니다. 질문 내용과 원장 계정 연결을 확인해 주세요.'
      }
    } finally {
      if (active === current) active = null
    }
  }
  form.addEventListener('submit', submit)
  input.addEventListener?.('input', cancel)
  return () => {
    form.removeEventListener('submit', submit)
    input.removeEventListener?.('input', cancel)
    cancel()
    followUp?.dispose()
  }
}

// Explicit reads only. No polling, local persistence or automatic submission.
export function bindInquiryHistory({ api, refresh, next, output, limit = 20 }) {
  let active = null
  let cursor = null
  next.disabled = true
  output.textContent = ''
  async function load(event) {
    event.preventDefault()
    const older = event.currentTarget === next
    if (older && (active || cursor == null)) return
    active?.abort()
    const current = new AbortController()
    active = current
    next.disabled = true
    output.textContent = '내 문의를 확인하고 있습니다.'
    try {
      const page = await api.inquiries({ before: older ? cursor : undefined, limit, signal: current.signal })
      if (active !== current) return
      cursor = page.next
      output.textContent = page.items.map(row => [
        `[${states[row.state]}] ${row.created_at}`, row.message,
        row.reply ? `관리자 답변 · ${row.reply}` : '아직 등록된 답변이 없습니다.'
      ].join('\n')).join('\n\n') || '접수한 문의가 없습니다.'
    } catch {
      if (active === current) {
        cursor = null
        output.textContent = '문의 내역을 조회하지 못했습니다. 다시 조회해 주세요.'
      }
    } finally {
      if (active === current) {
        active = null
        next.disabled = cursor == null
      }
    }
  }
  refresh.addEventListener('click', load)
  next.addEventListener('click', load)
  return () => {
    refresh.removeEventListener('click', load)
    next.removeEventListener('click', load)
    active?.abort()
    active = cursor = null
    output.textContent = ''
    next.disabled = true
  }
}
