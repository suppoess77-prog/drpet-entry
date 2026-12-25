'use strict';
(() => {
  const params = new URLSearchParams(window.location.search);
  const values = params.getAll('ref');
  const ref = values.length === 1 && ['P01', 'P02', 'P03', 'VM01'].includes(values[0]) ? values[0] : null;
  const roleOptions = new Map([
    ['owner', '동물병원 원장'],
    ['vet', '수의사(봉직·개원 준비 포함)'],
    ['enterprise', '기업(제품·서비스 제안)'],
  ]);
  const picker = document.getElementById('role-picker');
  const apply = document.getElementById('apply-link');
  const note = document.getElementById('apply-note');
  const defaultLink = apply.href;
  const syncRole = () => {
    const selected = picker.querySelector('input[name="join-role"]:checked');
    const role = roleOptions.get(selected?.value);
    if (!ref && !role) {
      apply.href = defaultLink;
    } else {
      const form = new URL('https://docs.google.com/forms/d/e/1FAIpQLSd3mqxoeUXQp2KZ2CjWIrjN3627whbbHHnZqUrRA583nv8l7w/viewform');
      form.searchParams.set('usp', 'pp_url');
      if (ref) form.searchParams.set('entry.1072737336', ref);
      if (role) form.searchParams.set('entry.1839937509', role);
      apply.href = form.href;
    }
    note.textContent = role ? '선택한 역할이 입력된 구글 신청서가 새 탭에서 열립니다.' : '기존 구글 신청서가 새 탭에서 열립니다.';
  };
  picker.addEventListener('change', syncRole);
  window.addEventListener('pageshow', syncRole);
  const incomingRoles = params.getAll('role');
  if (incomingRoles.length === 1 && roleOptions.has(incomingRoles[0])) {
    for (const input of picker.querySelectorAll('input[name="join-role"]')) {
      input.checked = input.value === incomingRoles[0];
    }
  }
  syncRole();
  picker.hidden = false;
  const invite = new URL('https://drpet.kr/join/');
  if (ref) invite.searchParams.set('ref', ref);
  const by = (id) => document.getElementById(id);
  const urlLink = by('invite-url');
  const status = by('share-status');
  const copy = by('copy-invite');
  const share = by('share-invite');
  const heroShare = by('hero-share');
  const sms = by('sms-invite');
  const shareTitle = '닥터펫 사전 참여';
  const shareText = '동물병원·수의사를 위한 닥터펫 무료 서비스 안내입니다.';
  urlLink.href = invite.href;
  urlLink.textContent = invite.href;
  for (const link of document.querySelectorAll('[data-room-demo]')) {
    if (ref) {
      const target = new URL(link.href);
      target.searchParams.set('ref', ref);
      link.href = target.href;
    }
  }
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  sms.href = 'sms:' + (isAppleMobile ? '&' : '?') + 'body=' + encodeURIComponent(shareText + '\n' + invite.href);
  by('invite-channel').hidden = !ref;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(invite.href);
      status.textContent = '초대 링크를 복사했습니다.';
    } catch {
      status.textContent = '위 주소를 길게 눌러 복사할 수 있습니다.';
    }
  });
  if (typeof navigator.share === 'function') {
    share.hidden = false;
    const openShare = async (event) => {
      event.preventDefault();
      status.textContent = '';
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: invite.href });
      } catch (error) {
        if (error?.name === 'AbortError') return;
        window.location.hash = 'invite';
        status.textContent = '공유창을 열 수 없습니다. 문자로 보내거나 아래 링크를 복사해 주세요.';
        sms.focus();
      }
    };
    share.addEventListener('click', openShare);
    heroShare.addEventListener('click', openShare);
  }
})();
