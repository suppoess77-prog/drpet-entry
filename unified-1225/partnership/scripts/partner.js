/* Existing inquiry flow; availability follows DP_INTAKE.config. */
(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const form = $('#enterprise-guest-form');
  const dialog = $('#dp-preview-dialog');
  const TYPE_COPY = Object.freeze({
    CAMPAIGN: {label: '캠페인', hint: '소개할 제품·서비스와 희망하는 캠페인 방향을 알려 주세요.'},
    PARTNERSHIP: {label: '제휴', hint: '함께하고 싶은 제품·서비스와 협력 방향을 알려 주세요.'},
    ADVERTISING: {label: '광고', hint: '알리고 싶은 내용과 희망하는 광고 방향을 알려 주세요.'},
    SPONSORSHIP: {label: '스폰서십', hint: '협찬 가능한 내용과 함께할 활동의 방향을 알려 주세요.'}
  });
  const allowedAnchors = new Set(['detail','options','process','faq','inquiry']);
  const status = $('#dp-form-status');
  let lastPreviewFocus = null;
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showRoute(raw, moveFocus = false) {
    const key = allowedAnchors.has(raw) ? raw : 'detail';
    const home = key === 'home' || key === 'home-partnership';
    // home lives at /home/; no demonstration home view
    $('#dp-detail-view').hidden = home;
    
    $('#dp-detail-nav').hidden = home;
    const headerAction = $('#dp-header-action');
    headerAction.setAttribute('href', home ? '#home-partnership' : '#inquiry');
    headerAction.firstChild.textContent = home ? '기업 제휴 ' : '문의 화면 보기 ';
    document.querySelectorAll('[data-view-tab]').forEach((tab) => {
      const active = tab.dataset.viewTab === (home ? 'home' : 'detail');
      if (active) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    document.title = '기업 제휴·광고 | 닥터펫';
    const target = key === 'home' || key === 'detail' ? $('#dp-main') : document.getElementById(key);
    requestAnimationFrame(() => {
      if (key === 'home' || key === 'detail') window.scrollTo({top: 0, behavior: 'instant'});
      else target?.scrollIntoView({behavior: reducedMotion() ? 'instant' : 'smooth', block: 'start'});
      if (moveFocus && target) {
        target.setAttribute('tabindex','-1');
        target.focus({preventScroll: true});
      }
    });
  }
  function route(key, moveFocus = true) {
    const safe = allowedAnchors.has(key) ? key : 'detail';
    if (window.location.hash === '#' + safe) showRoute(safe, moveFocus);
    else window.location.hash = safe;
  }
  document.querySelectorAll('[data-dp-route]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      // Respect modified clicks; these remain same-document links, not live endpoints.
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      route(anchor.getAttribute('href').slice(1));
    });
  });
  window.addEventListener('hashchange', () => showRoute(window.location.hash.slice(1), true));
  showRoute(window.location.hash.slice(1), false);

  function reflectType() {
    const key = form.elements.category.value;
    const copy = TYPE_COPY[key];
    $('#dp-selected-label').textContent = copy?.label || '아직 선택 전이에요';
    $('#dp-selected-help').textContent = copy?.hint || '네 가지 문의 유형 중 가장 가까운 방향을 골라 주세요.';
    document.querySelectorAll('[data-type-card]').forEach((card) => {
      card.dataset.chosen = String(card.dataset.typeCard === key);
    });
  }
  document.querySelectorAll('[data-select-type]').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.selectType;
      if (!Object.prototype.hasOwnProperty.call(TYPE_COPY, key)) return;
      form.elements.category.value = key;
      reflectType();
      route('inquiry');
      status.dataset.state = 'info';
      status.textContent = `${TYPE_COPY[key].label} 유형이 선택됐습니다. 문의 내용을 확인한 뒤 개인정보 수집·이용에 동의하고 접수해 주세요.`;
    });
  });
  form.elements.category.addEventListener('change', reflectType);
  function updateCounter() { $('#dp-description-count').textContent = form.elements.description.value.length.toLocaleString('ko-KR'); }
  form.elements.description.addEventListener('input', updateCounter);
  function clearValidation() {
    Array.from(form.elements).forEach((el) => { if (typeof el.setCustomValidity === 'function') el.setCustomValidity(''); });
    status.dataset.state = 'info';
  }
  form.addEventListener('input', (event) => {
    if (typeof event.target.setCustomValidity === 'function') event.target.setCustomValidity('');
    if (status.dataset.state === 'error') { status.dataset.state = 'info'; status.textContent = window.DP_INTAKE.config.intakeEnabled ? '수정한 내용을 다시 확인해 주세요. 문의 접수 후 접수번호가 표시되면 접수가 확인된 것입니다.' : '수정한 내용을 미리보기로 확인해 주세요. 현재 신규 문의 접수는 준비 중입니다.'; }
  });
  $('#dp-fill-example')?.addEventListener('click', () => {
    clearValidation();
    const chosen = TYPE_COPY[form.elements.category.value] ? form.elements.category.value : 'PARTNERSHIP';
    const sample = {companyName:'예시펫컴퍼니 (가상 기업)', contactName:'예시 담당자', email:'partner@example.invalid',phone:'',category:chosen,title:`[가상 예시] ${TYPE_COPY[chosen].label} 제안을 검토하고 싶습니다.`,description:'이 내용은 화면 확인을 위한 가상 예시입니다.\n\n제품·서비스 소개와 함께하고 싶은 협력 방향을 이곳에 작성하는 구성입니다.\n실제 접수나 상담 요청은 전송되지 않습니다.'};
    Object.entries(sample).forEach(([key,value]) => { form.elements[key].value = value; });
    form.elements.privacyConsent.checked = false;
    form.elements.website.value = '';
    reflectType(); updateCounter();
    status.textContent = '가상 예시만 채웠습니다. 시연용 필수 동의를 직접 체크한 뒤 미리보기를 눌러 주세요.';
  });
  $('#dp-clear-form').addEventListener('click', () => {
    form.reset(); clearValidation(); reflectType(); updateCounter();
    $('#dp-preview-data').replaceChildren();
    client.clear(); status.textContent = '화면의 입력 내용을 비웠습니다. 이미 접수된 문의가 있다면 서버 기록은 유지됩니다.';
  });
  form.addEventListener('reset', () => {
    queueMicrotask(() => { reflectType(); updateCounter(); });
  });
  function validate() {
    clearValidation();
    const labels={companyName:'기업명',contactName:'담당자명',email:'이메일',title:'제목',description:'문의내용'};
    for (const [name,label] of Object.entries(labels)) {
      const element=form.elements[name];
      if (!element.value.trim()) element.setCustomValidity(`${label} 항목을 입력해 주세요.`);
    }
    if (!TYPE_COPY[form.elements.category.value]) form.elements.category.setCustomValidity('문의유형을 선택해 주세요.');
    if (form.elements.website.value.trim()) {
      status.dataset.state='error'; status.textContent='자동 입력 방지 항목에 값이 있어 미리보기를 중단했습니다. 입력 비우기 후 다시 확인해 주세요.'; return false;
    }
    if (!form.checkValidity()) {
      status.dataset.state='error';
      status.textContent='필수 항목·이메일 형식·개인정보 수집·이용 동의 상태를 확인해 주세요. 전송은 하지 않았습니다.';
      form.reportValidity(); return false;
    }
    return true;
  }
  function openPreview() {
    if (!validate()) return;
    const fields = [
      ['기업명',form.elements.companyName.value.trim()],
      ['담당자명',form.elements.contactName.value.trim()],
      ['이메일',form.elements.email.value.trim()],
      ['연락처',form.elements.phone.value.trim() || '입력하지 않음 (선택)'],
      ['문의유형',TYPE_COPY[form.elements.category.value].label],
      ['제목',form.elements.title.value.trim()],
      ['문의내용',form.elements.description.value.trim()]
    ];
    const list=$('#dp-preview-data'); list.replaceChildren();
    const fragment=document.createDocumentFragment();
    fields.forEach(([label,value]) => {
      const dt=document.createElement('dt'); dt.textContent=label;
      const dd=document.createElement('dd'); dd.textContent=value;
      fragment.append(dt,dd);
    });
    list.append(fragment);
    lastPreviewFocus=document.activeElement;
    status.dataset.state='info'; status.textContent='작성 내용 미리보기를 열었습니다. 미리보기만으로는 문의가 접수되지 않습니다.';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else { status.dataset.state='error'; status.textContent='이 브라우저는 미리보기 창을 지원하지 않습니다. 입력 내용은 전송되지 않았습니다.'; }
  }
  $('#dp-preview-form').addEventListener('click', openPreview);
  // Keep the existing gated submit flow and receipt confirmation.
  const client=window.DP_INTAKE.createClient();
  const submitButton=$('#dp-submit-inquiry');
  submitButton.disabled=!window.DP_INTAKE.config.intakeEnabled;
  if(window.DP_INTAKE.config.intakeEnabled){submitButton.textContent='문의 접수하기';submitButton.title='';$('#dp-intake-notice').textContent='내용과 개인정보 수집·이용 안내를 확인한 뒤 접수해 주세요.';}
  else{$('#dp-intake-notice').textContent='현재 신규 문의 접수는 준비 중입니다.';}
  let busy=false;
  form.addEventListener('submit', async(event)=>{
    event.preventDefault();
    if(!window.DP_INTAKE.config.intakeEnabled){status.textContent='현재 신규 문의 접수는 준비 중입니다. 전송하지 않았습니다.';return;}
    if(busy||!validate())return;
    const values=Object.fromEntries(new FormData(form));values.privacyConsent=form.elements.privacyConsent.checked;
    const locked=[...form.elements,$('#dp-clear-form'),...document.querySelectorAll('[data-select-type]')].map(el=>[el,el.disabled]);locked.forEach(([el])=>el.disabled=true);
    busy=true;submitButton.disabled=true;status.textContent='접수 결과를 확인하고 있습니다…';
    try{const result=await client.submit(values);status.dataset.state='success';status.textContent='문의가 접수되었습니다. 접수번호: '+result.receiptId;form.reset();$('#dp-preview-data').replaceChildren();client.clear();}
    catch(error){status.dataset.state='error';status.textContent=error.message==='TRY_LATER'?'요청이 많습니다. 잠시 후 같은 내용으로 다시 시도해 주세요.':error.message==='POLICY_CHANGED'?'안내가 변경되었습니다. 새로고침 후 고지와 동의를 다시 확인해 주세요.':'접수 완료를 확인하지 못했습니다. 같은 내용으로 다시 시도하면 중복 접수를 방지합니다.';}
    finally{locked.forEach(([el,was])=>el.disabled=was);busy=false;submitButton.disabled=!window.DP_INTAKE.config.intakeEnabled;}
  });
  function closePreview() { if (dialog.open) dialog.close(); }
  $('#dp-close-preview').addEventListener('click', closePreview);
  $('#dp-return-edit').addEventListener('click', closePreview);
  dialog.addEventListener('close', () => { $('#dp-preview-data').replaceChildren(); lastPreviewFocus?.focus({preventScroll:true}); });
  dialog.addEventListener('click', (event) => {
    const r=dialog.getBoundingClientRect();
    if(event.target===dialog && (event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)) closePreview();
  });
  // Do not retain typed values through the back/forward page cache.
  window.addEventListener('pagehide', () => { form.reset(); client.clear(); $('#dp-preview-data').replaceChildren(); if(dialog.open) dialog.close(); });
  reflectType(); updateCounter();
})();
