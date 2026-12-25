import { createNationalIndustryCatalog, industryLocalities, pageIndustryRows } from './national-industry-catalog.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));
const number = value => new Intl.NumberFormat('ko-KR').format(value);
const hospitalDirectoryURL = 'https://drpet.kr/hospitals-public/';
const defaults = () => ({ region: '', locality: '', query: '', page: 1 });
const option = (value, label, current) => `<option value="${escape(value)}"${value === current ? ' selected' : ''}>${escape(label)}</option>`;

function relatedLinks(canOpenApprovedDirectory) {
  return `<nav class="pi-related" aria-label="별도 조회와 입점">
    <a href="${hospitalDirectoryURL}">전국 동물병원 검색</a>
    ${canOpenApprovedDirectory ? '<button type="button" data-national-approved-directory>닥터펫 입점기업·제품</button>' : ''}
  </nav>`;
}

function header(canOpenApprovedDirectory) {
  return `<link rel="stylesheet" href="${new URL('./public-industry-browse.css', import.meta.url).href}">
    <link rel="stylesheet" href="${new URL('./national-industry.css', import.meta.url).href}">
    <header class="pi-intro">
      <div><h1>기업·반려산업 정보관</h1><p>업종과 지역을 선택해 보관된 공공 업체 자료를 검색하세요.</p></div>
      <button class="pi-home-compact" type="button" data-national-home>내 방 홈으로</button>
    </header>
    ${relatedLinks(canOpenApprovedDirectory)}
    <aside class="d26-claim-bar" data-d26-claim="enterprise" aria-label="공개 정보 기반 안내 페이지 안내">
      <span class="d26-claim-badge">공개 정보 기반 안내 페이지(인증 전)</span>
      <p class="d26-claim-text">공개 자료로 미리 만들어 둔 반려산업 기업 안내 페이지입니다. 내 업체라면 10초 만에 인수해 <strong>공식 인증 파트너</strong>로 전환할 수 있습니다.</p>
      <a class="d26-claim-cta" href="/unified-1225/signup-review/?role=ENTERPRISE_USER&amp;fixed=1&amp;claim=enterprise" data-d26-claim-cta="enterprise">내 기업관 10초 인수하기 →</a>
    </aside>`;
}

function industryCard(row, category) {
  const region = [row.region, row.locality].filter(Boolean).join(' ');
  const claimHref = `/unified-1225/signup-review/?role=ENTERPRISE_USER&fixed=1&claim=enterprise&name=${encodeURIComponent(row.name)}`;
  return `<article class="pi-vendor national-industry-card">
    <span class="pi-badges"><span class="pi-badge">보관 공공자료</span><span class="d26-claim-badge">공개 정보 기반 안내(인증 전)</span></span>
    <h3>${escape(row.name)}</h3>
    <p class="pi-type">${escape(category.label)} · ${escape(region)}</p>
    <a class="d26-claim-cta d26-claim-cta-sm" href="${escape(claimHref)}" data-d26-claim-cta="enterprise" data-d26-claim-name="${escape(row.name)}">내 기업관 10초 인수하기</a>
    <details class="pi-vendor-detail"><summary aria-label="${escape(row.name)} 업체 상세">업체 상세</summary>
      <dl>
        <dt>지역</dt><dd>${escape(region)}</dd>
        <dt>원본 상태</dt><dd>영업 / 정상</dd>
        ${row.sourceUpdatedOn ? `<dt>원본 갱신일</dt><dd>${escape(row.sourceUpdatedOn)}</dd>` : ''}
        <dt>공식 출처</dt><dd><a href="${escape(category.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escape(category.sourceName)} ↗</a></dd>
      </dl>
    </details>
  </article>`;
}

function searchControls(category, rows, filter) {
  const localities = industryLocalities(rows, filter.region);
  return `<form class="national-industry-search" data-national-search aria-label="업체 검색">
    <label>업체명·지역<input name="query" type="search" maxlength="100" value="${escape(filter.query)}"></label>
    <label>시·도<select name="region">${option('', '전체 시·도', filter.region)}${category.regions.map(region =>
      option(region.name, `${region.name} (${number(region.count)})`, filter.region)).join('')}</select></label>
    <label>시·군·구<select name="locality"${localities.length ? '' : ' disabled'}>${option('', '전체 시·군·구', filter.locality)}${localities.map(locality =>
      option(locality, locality, filter.locality)).join('')}</select></label>
    <button type="submit">찾기</button>
  </form>`;
}

export function nationalIndustryMarkup({ manifest, category, rows, filter = defaults(), status = 'loading', approvedDirectory = false }) {
  if (!manifest || !category) {
    return `${header(approvedDirectory)}<p role="status">${status === 'error' ? '전국 보관자료 목록을 불러오지 못했습니다.' : '보관자료 목록을 불러오는 중입니다.'}</p>
      ${status === 'error' ? '<button type="button" data-national-retry>다시 불러오기</button>' : ''}`;
  }
  const current = rows ? pageIndustryRows(rows, filter) : null;
  return `${header(approvedDirectory)}
    <p class="national-industry-coverage">보관 공공자료 ${manifest.categories.length}개 업종 · 영업 / 정상 ${number(manifest.total)}행 · 자료 확인일 ${escape(manifest.snapshotDate)}</p>
    <nav class="pi-categories national-industry-categories" aria-label="산업 업종">${manifest.categories.map(item =>
      `<button type="button" data-national-category="${escape(item.code)}" aria-pressed="${item.code === category.code}">${escape(item.label)} <span>${number(item.count)}행</span></button>`).join('')}</nav>
    <section aria-labelledby="national-industry-result">
      <h2 id="national-industry-result" tabindex="-1">${escape(category.label)} 업체</h2>
      ${current ? searchControls(category, rows, filter) : ''}
      <p class="pi-count" role="status">${current ? `업종 ${number(category.count)}행 · 검색 결과 ${number(current.total)}건${current.total ? ` · ${number(current.offset + 1)}–${number(current.offset + current.rows.length)} 표시` : ''}` :
        status === 'error' ? '이 업종의 보관자료를 불러오지 못했습니다.' : '선택한 업종의 자료를 불러오는 중입니다.'}</p>
      ${status === 'error' ? '<button type="button" data-national-retry>다시 불러오기</button>' : ''}
      ${current && !current.total ? '<div class="pi-empty"><h3>검색 조건에 맞는 업체가 없습니다</h3><p>검색어나 지역을 바꿔 보세요.</p></div>' : ''}
      <div class="pi-grid">${current?.rows.map(row => industryCard(row, category)).join('') || ''}</div>
      ${current && current.pageCount > 1 ? `<nav class="national-industry-pages" aria-label="검색 결과 페이지">
        <button type="button" data-national-page="${current.page - 1}"${current.page === 1 ? ' disabled' : ''}>이전</button>
        <span>${number(current.page)} / ${number(current.pageCount)} 페이지</span>
        <button type="button" data-national-page="${current.page + 1}"${current.page === current.pageCount ? ' disabled' : ''}>다음</button>
      </nav>` : ''}
    </section>
    <footer class="pi-provenance"><strong>자료 안내</strong>
      <p>보관 자료의 영업 / 정상 행을 표시합니다. 최근 상태는 공식 출처에서 확인해 주세요.</p>
      <p>닥터펫 입점 승인과 실시간 영업 조회는 별도입니다.</p>
     
    </footer>`;
}

export function createNationalIndustryController(options) {
  const { getScope, enabled = false, canOpenApprovedDirectory = () => false,
    onApprovedDirectory = () => {}, onHome = () => {}, catalog = createNationalIndustryCatalog() } = options;
  let session;
  const activeSession = () => {
    const scope = getScope();
    if (!scope) { session = undefined; return null; }
    if (session?.scope !== scope) session = { scope, code: '', filters: new Map() };
    return session;
  };
  const slot = () => enabled && activeSession() ? '<section data-national-industry data-industry-browse></section>' : '';

  function bind(root) {
    for (const panel of root.querySelectorAll('[data-national-industry]')) {
      if (panel.dataset.nationalBound) continue;
      panel.dataset.nationalBound = 'true';
      const currentSession = activeSession();
      const current = () => Boolean(currentSession) && session === currentSession && getScope() === currentSession.scope && panel.isConnected;
      if (!current()) continue;
      let manifest, category, rows, drawSequence = 0;
      const filter = () => currentSession.filters.get(currentSession.code) || defaults();
      const render = status => { panel.innerHTML = nationalIndustryMarkup({ manifest, category, rows, filter: filter(), status,
        approvedDirectory: canOpenApprovedDirectory() }); };

      async function load({ focus = false } = {}) {
        const draw = ++drawSequence;
        rows = undefined;
        render('loading');
        try {
          const archive = await catalog.loadManifest();
          if (!current() || draw !== drawSequence) return;
          manifest = archive;
          category = manifest.categories.find(item => item.code === currentSession.code) || manifest.categories[0];
          currentSession.code = category.code;
          render('loading');
          const results = await catalog.loadCategory(category.code);
          if (!current() || draw !== drawSequence) return;
          rows = results;
          render('ready');
          if (focus) panel.querySelector('#national-industry-result')?.focus();
        } catch {
          if (current() && draw === drawSequence) render('error');
        }
      }

      panel.addEventListener('click', event => {
        const control = event.target.closest?.('[data-national-category],[data-national-home],[data-national-approved-directory],[data-national-page],[data-national-retry]');
        if (!control) return;
        event.preventDefault(); event.stopPropagation();
        if (!current()) { panel.replaceChildren(); return; }
        if (control.hasAttribute('data-national-home')) { onHome(); return; }
        if (control.hasAttribute('data-national-approved-directory')) { if (canOpenApprovedDirectory()) onApprovedDirectory(); return; }
        if (control.hasAttribute('data-national-retry')) { void load(); return; }
        if (control.hasAttribute('data-national-category')) {
          currentSession.code = control.dataset.nationalCategory;
          void load({ focus: true });
          return;
        }
        if (rows) {
          currentSession.filters.set(currentSession.code, { ...filter(), page: Number(control.dataset.nationalPage) });
          render('ready'); panel.querySelector('#national-industry-result')?.focus();
        }
      });
      panel.addEventListener('change', event => {
        if (!event.target.matches('[data-national-search] select[name="region"]') || !current() || !rows) return;
        const choices = industryLocalities(rows, event.target.value);
        const locality = event.target.form.elements.namedItem('locality');
        locality.innerHTML = option('', '전체 시·군·구', '') + choices.map(name => option(name, name, '')).join('');
        locality.disabled = !choices.length;
      });
      panel.addEventListener('submit', event => {
        if (!event.target.matches('[data-national-search]')) return;
        event.preventDefault(); event.stopPropagation();
        if (!current()) { panel.replaceChildren(); return; }
        if (!rows) return;
        const values = new FormData(event.target);
        currentSession.filters.set(currentSession.code, { query: String(values.get('query') || '').slice(0, 100),
          region: String(values.get('region') || ''), locality: String(values.get('locality') || ''), page: 1 });
        render('ready'); panel.querySelector('[name="query"]')?.focus();
      });
      void load();
    }
  }

  return { slot, bind, clear: () => { session = undefined; } };
}
