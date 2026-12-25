/* DoctorPet R2: source-derived map search UI. No API/DB/auth/storage access. */
(function () {
  'use strict';
  const core = window.DP_PLACE_SOURCE;
  const byId = id => document.getElementById(id);
  const form = byId('place-form');
  if (!core || !form) return;
  const province = byId('place-province');
  const district = byId('place-district');
  const dong = byId('place-dong');
  const kind = byId('place-kind');
  const custom = byId('place-custom');
  const help = byId('place-region-help');
  const status = byId('place-status');
  const direct = byId('place-direct-link');
  const submit = byId('place-submit');
  const chips = [...document.querySelectorAll('[data-kind]')];
  const makeOption = (value, label) => {
    const option = document.createElement('option');
    option.value = value; option.textContent = label; return option;
  };
  core.provinces.forEach(label => province.append(makeOption(label === '전국' ? '' : label, label)));
  core.kinds.forEach(([value, label]) => kind.append(makeOption(value, label)));

  function currentQuery() {
    const term = custom.value.trim() || kind.value;
    return { term, parts: [province.value, district.value, dong.value, term].map(x => x.trim()).filter(Boolean) };
  }
  function updateQuery() {
    const q = currentQuery();
    byId('place-query').textContent = q.term ? q.parts.join(' ') : '검색할 업종이나 장소를 입력해 주세요';
    byId('place-query-scope').textContent = province.value
      ? (dong.value ? '선택한 읍·면·동 포함' : district.value ? '선택한 시·군·구 전체' : '선택한 시·도 전체')
      : '지역 미선택 · 지역 제한 없이 검색';
    if (q.term) {
      direct.href = core.placeSearchUrl(province.value, district.value, dong.value, q.term);
      direct.removeAttribute('aria-disabled');
      direct.tabIndex = 0;
    } else {
      direct.removeAttribute('href'); direct.setAttribute('aria-disabled', 'true'); direct.tabIndex = -1;
    }
    chips.forEach(button => button.setAttribute('aria-pressed', String(!custom.value.trim() && button.dataset.kind === kind.value)));
  }
  function updateDongs() {
    dong.replaceChildren(makeOption('', '읍·면·동 전체로 검색'));
    const legal = core.getPlaceLegalDongs(province.value, district.value);
    const official = core.PLACE_OFFICIAL_DONGS[province.value]?.[district.value];
    const samples = legal || official || core.PLACE_DONG_SAMPLES[province.value]?.[district.value];
    if (Array.isArray(samples)) samples.forEach(name => dong.append(makeOption(name, name)));
    dong.disabled = false;
    if (!province.value) {
      help.textContent = '지역을 지정하지 않아도 검색할 수 있어요. 시·도를 선택하면 하위 지역 목록이 나타납니다.';
    } else if (province.value === '세종' && legal) {
      help.textContent = '세종은 시·군·구 선택 없이 읍·면·동을 고를 수 있습니다. 첨부 원본의 법정동 목록을 사용합니다.';
    } else if (!district.value) {
      help.textContent = '시·도 전체로 검색하거나 시·군·구를 골라 범위를 좁혀 보세요.';
    } else if (!samples?.length) {
      help.textContent = '이 지역의 읍·면·동 자료는 확인 중입니다. 없는 지역이라는 뜻은 아니며, 시·군·구 전체로 검색할 수 있어요.';
    } else if (legal) {
      help.textContent = '첨부 원본의 2026-11-08 기준 법정동 목록입니다. 행정동과 다를 수 있으며 실시간 갱신 자료가 아닙니다.';
    } else if (official) {
      help.textContent = '첨부 원본의 서울 중구 행정동 목록입니다(2026-11-08 기록). 법정동 목록과는 다릅니다.';
    } else {
      help.textContent = '첨부 원본에서 재사용한 일부 동 이름입니다. 목록에 없더라도 상위 지역 전체로 검색할 수 있어요.';
    }
    status.textContent = '';
    updateQuery();
  }
  function updateDistricts() {
    const p = province.value;
    const label = p === '세종' ? '시·군·구 없이 바로 검색' : p ? '시·군·구 전체' : '전국 전체 (시·도 먼저 선택)';
    district.replaceChildren(makeOption('', label));
    const originalNames = core.getPlaceDistrictNames(p);
    const fallback = core.PLACE_DISTRICTS[p] || '';
    const names = originalNames.length ? originalNames : fallback.split(' ').filter(Boolean).map(x => x.replaceAll('\u00a0', ' '));
    names.forEach(name => district.append(makeOption(name, name)));
    district.disabled = !names.length;
    updateDongs();
  }
  function selectKind(value) {
    kind.value = value;
    custom.value = ''; // Preserve original rule: changing category clears stale custom input.
    status.textContent = '';
    byId('place-custom-help').textContent = kind.value
      ? '직접 입력한 내용이 있으면 선택한 업종 대신 사용합니다.'
      : '검색할 업종이나 장소 이름을 직접 입력해 주세요.';
    updateQuery();
  }
  province.addEventListener('change', updateDistricts);
  district.addEventListener('change', updateDongs);
  dong.addEventListener('change', () => {status.textContent = ''; updateQuery();});
  kind.addEventListener('change', () => selectKind(kind.value));
  custom.addEventListener('input', () => {status.textContent = ''; updateQuery();});
  chips.forEach(button => button.addEventListener('click', () => selectKind(button.dataset.kind)));
  byId('place-reset').addEventListener('click', () => {
    province.value = ''; kind.value = '동물병원'; custom.value = '';
    updateDistricts(); selectKind('동물병원');
    status.textContent = '지역과 업종 선택을 초기화했습니다. 사이트 검색 조건은 그대로 유지됩니다.';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const q = currentQuery();
    if (!q.term) {
      status.textContent = '업종을 선택하거나 검색할 장소 이름을 입력해 주세요.';
      status.dataset.state = 'error'; custom.focus(); return;
    }
    status.removeAttribute('data-state');
    const url = core.placeSearchUrl(province.value, district.value, dong.value, q.term);
    // Intentional user action only. No background request, geolocation, API key or analytics.
    window.open(url, '_blank', 'noopener,noreferrer');
    status.textContent = '카카오맵 새 탭 열기를 요청했습니다. 열리지 않으면 아래 검색 링크를 이용해 주세요.';
  });
  direct.addEventListener('click', event => {
    if (!currentQuery().term) {event.preventDefault(); custom.focus();}
  });
  updateDistricts();

  const tabs = [...document.querySelectorAll('[data-search-mode]')];
  const panes = {sites: byId('pane-sites'), map: byId('pane-map')};
  function activate(mode, focus = false) {
    if (!Object.hasOwn(panes, mode)) return;
    Object.entries(panes).forEach(([key, pane]) => {pane.hidden = key !== mode;});
    tabs.forEach(button => {
      const selected = button.dataset.searchMode === mode;
      button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1;
      if (selected && focus) button.focus({preventScroll:true});
    });
    document.querySelectorAll('.dp-bottom-nav [data-mode-link]').forEach(a => {
      if (a.dataset.modeLink === mode) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activate(tab.dataset.searchMode));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') next = 1 - i;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault(); activate(tabs[next].dataset.searchMode, true);
    });
  });
  document.querySelectorAll('[data-mode-link]').forEach(a => a.addEventListener('click', event => {
    event.preventDefault(); const mode = a.dataset.modeLink; activate(mode);
    const target = mode === 'map' ? byId('map-search') : byId('info-search');
    target.scrollIntoView({block:'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    target.tabIndex = -1; target.focus({preventScroll:true});
    // Works in a downloaded single HTML as well as on a normal website.
    try {history.replaceState(null, '', mode === 'map' ? '#map-search' : '#info-search');} catch {}
  }));
  const routeMode = () => {
    if (['#map-search','#places','#pane-map'].includes(location.hash)) {
      activate('map'); requestAnimationFrame(() => byId('map-search').scrollIntoView({block:'start'}));
    } else if (['#info-search','#pane-sites'].includes(location.hash)) {
      activate('sites'); requestAnimationFrame(() => byId('info-search').scrollIntoView({block:'start'}));
    }
  };
  window.addEventListener('hashchange', routeMode);
  activate('sites'); routeMode();
  // An Enter key in the live-filter form must not reload the document.
  byId('filters').addEventListener('submit', event => event.preventDefault());
  const pack = window.DOCTORPET_READONLY_CATALOG;
  if (Array.isArray(pack?.categories)) byId('field-count').textContent = String(pack.categories.filter(x => x !== '전체').length);
})();
