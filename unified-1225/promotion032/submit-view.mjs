import { attemptFor, claimAttempt, releaseRejectedAttempt, settleAttempt, verifyNotice } from './submit-state.mjs';

// The operating endpoint rejects these requests before saving. Treat other errors as unresolved.
const rejectionGuidance = {
  400: '신청 내용을 확인한 뒤 다시 신청해 주세요.',
  401: '다시 로그인한 뒤 신청해 주세요.',
  403: '현재 병원방과 원장 권한을 확인해 주세요.',
  413: '신청 내용을 줄인 뒤 다시 신청해 주세요.',
  415: '신청 화면을 다시 열어 주세요.',
};

export function createOperatingSubmitView({
  client, reader, subjectId, isCurrent, submitVerified, refreshApplications, onOpenApplications,
}) {
  return {
    async mount(form, readDraft) {
      if (!form?.isConnected) return;
      form.dataset.promotionPilotReady = 'true';
      form.addEventListener('submit', event => event.preventDefault());

      const doc = form.ownerDocument;
      const panel = doc.createElement('section');
      panel.className = 'if-wide if-privacy-review if-submit-panel';
      const status = doc.createElement('div');
      status.className = 'if-submit-status';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-atomic', 'true');
      status.tabIndex = -1;
      const message = doc.createElement('strong');
      const detail = doc.createElement('p');
      status.append(message, detail);
      panel.append(status);
      form.append(panel);

      const current = () => form.isConnected && isCurrent() && client.signedIn;
      const showStatus = (state, heading, guidance = '') => {
        status.dataset.state = state;
        message.textContent = heading;
        detail.textContent = guidance;
        detail.hidden = !guidance;
      };
      const actions = doc.createElement('div');
      actions.className = 'if-actions';
      const openApplications = doc.createElement('button');
      openApplications.type = 'button';
      openApplications.textContent = '내 신청·업무에서 보기';
      openApplications.hidden = true;
      openApplications.addEventListener('click', () => {
        if (current()) onOpenApplications(attempt.receiptId);
      });

      showStatus('loading', '신청 권한과 개인정보 안내를 확인하고 있습니다.');
      let notice;
      try {
        notice = await verifyNotice(await reader.read('notice'));
      } catch {
        if (current()) showStatus('error', '신청 양식을 열지 못했습니다.', '현재 병원방과 로그인 상태를 확인한 뒤 양식을 다시 열어 주세요.');
        return;
      }
      if (!current()) return;

      const scope = form.closest('[data-if-workspace]') ?? form;
      scope.querySelectorAll('[data-if-pilot-off-copy]').forEach(element => { element.hidden = true; });
      form.querySelector('[data-read-only-notice]')?.remove();
      const heading = scope.querySelector('[data-if-pilot-heading]');
      if (heading) heading.textContent = '체험단 홍보 신청';
      const badge = scope.querySelector('[data-if-pilot-badge]');
      if (badge) badge.textContent = '병원 명의 신청';

      const attempt = attemptFor(client, subjectId);
      const showAttempt = () => {
        if (attempt.state === 'CONFIRMED') {
          showStatus('success', '신청이 완료되었습니다', '내 신청·업무에서 접수된 내역을 확인할 수 있습니다.');
        } else if (attempt.state === 'SENDING') {
          showStatus('loading', '신청을 처리 중입니다.', '잠시 후 내 신청·업무에서 접수 내역을 확인해 주세요.');
        } else {
          showStatus('warning', '접수 결과를 확인할 수 없습니다.', '다시 신청하기 전에 내 신청·업무에서 접수 내역을 확인해 주세요.');
        }
        openApplications.hidden = false;
      };
      panel.append(actions);
      if (attempt.state !== 'READY') {
        actions.append(openApplications);
        showAttempt();
        return;
      }

      const details = doc.createElement('details');
      const summary = doc.createElement('summary');
      const noticeText = doc.createElement('pre');
      summary.textContent = '개인정보 수집·이용 안내';
      noticeText.className = 'if-privacy-review-notice';
      noticeText.textContent = notice.text;
      details.append(summary, noticeText);
      const label = doc.createElement('label');
      label.className = 'if-privacy-review-checkbox';
      const check = doc.createElement('input');
      check.type = 'checkbox';
      label.append(check, doc.createTextNode('개인정보 수집·이용 안내를 확인하고 동의합니다.'));
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'if-primary';
      button.textContent = '홍보체험단 신청하기';
      button.disabled = true;
      actions.before(details, label);
      actions.append(button, openApplications);
      const restoreControls = () => {
        button.textContent = '홍보체험단 신청하기';
        check.disabled = false;
        button.disabled = !check.checked || attempt.state !== 'READY';
      };
      check.addEventListener('change', () => { button.disabled = !check.checked || attempt.state !== 'READY'; });

      button.addEventListener('click', async () => {
        if (!current() || button.disabled || !check.checked || attempt.state !== 'READY') return;
        let draft;
        try {
          if (!form.reportValidity()) {
            showStatus('error', '필수 항목을 확인해 주세요.', '표시된 항목을 고친 뒤 신청해 주세요.');
            return;
          }
          draft = readDraft();
          if (draft.subjectId !== subjectId || draft.subjectType !== 'HOSPITAL') throw Error('SCOPE_CHANGED');
        } catch {
          showStatus('error', '신청 내용을 확인해 주세요.', '필수 항목과 신청 명의를 확인한 뒤 다시 신청해 주세요.');
          return;
        }

        button.disabled = true;
        check.disabled = true;
        button.textContent = '처리 중…';
        button.setAttribute('aria-busy', 'true');
        openApplications.hidden = true;
        showStatus('loading', '신청을 처리 중입니다.', '접수 결과를 확인할 때까지 잠시 기다려 주세요.');

        let requestKey, receipt;
        try {
          await verifyNotice(await reader.read('notice'));
          const list = await reader.read('list');
          if (!Array.isArray(list?.data)) throw Error('LIST_UNCONFIRMED');
          if (!current()) return;
          if (list.data.some(row => row?.subjectId === subjectId && row?.title === draft.body.title)) {
            showStatus('warning', '같은 제목의 신청이 이미 있습니다.', '내 신청·업무에서 기존 신청을 먼저 확인해 주세요.');
            openApplications.hidden = false;
            restoreControls();
            return;
          }
          receipt = await submitVerified(draft, () => {
            if (!current()) throw Error('SCOPE_CHANGED');
            requestKey = claimAttempt(attempt);
            return requestKey;
          });
        } catch (error) {
          const rejected = requestKey ? rejectionGuidance[error?.status] : undefined;
          if (requestKey) {
            if (rejected) releaseRejectedAttempt(attempt);
            else settleAttempt(attempt, null);
          }
          if (!current()) return;
          if (rejected) {
            showStatus('error', '신청이 접수되지 않았습니다.', rejected);
          } else if (!requestKey && attempt.state === 'READY') {
            const guidance = error?.message === 'PROMOTION_LOCK_UNAVAILABLE'
              ? '브라우저에서 중복 접수 방지를 설정할 수 없습니다. 화면을 다시 열어 주세요.'
              : '원장 권한과 개인정보 안내를 확인한 뒤 다시 신청해 주세요.';
            showStatus('error', '신청을 전송하지 못했습니다.', guidance);
          } else {
            showAttempt();
          }
          if (attempt.state === 'READY') restoreControls();
          else {
            button.hidden = true;
            openApplications.hidden = false;
          }
          return;
        } finally {
          button.removeAttribute('aria-busy');
        }

        settleAttempt(attempt, receipt);
        if (!isCurrent() || !client.signedIn) return;
        if (current()) {
          details.remove();
          label.remove();
          button.remove();
          form.querySelectorAll('input, textarea, select').forEach(element => { element.disabled = true; });
          showAttempt();
          status.focus();
        }
        await refreshApplications(receipt.id);
      });
      showStatus('ready', '개인정보 수집·이용 안내를 확인하고 동의한 뒤 신청해 주세요.');
    },
  };
}
