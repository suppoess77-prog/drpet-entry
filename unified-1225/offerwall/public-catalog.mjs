const categories = new Set(['쇼핑', '간편 참여', '게임', '기타']);

function hasApprovedCatalog(input, now) {
  if (input?.status !== 'approved_public' || input.provider !== 'tnk' || typeof input.expiresAt !== 'string') return false;
  const expiresAt = Date.parse(input.expiresAt);
  return Number.isFinite(expiresAt) && expiresAt > now && Array.isArray(input.offers) && input.offers.length <= 100;
}

export function approvedPublicOffers(input, now = Date.now()) {
  if (!hasApprovedCatalog(input, now)) return [];
  return input.offers.filter(row => typeof row?.title === 'string' && row.title.trim().length > 0 &&
      row.title.length <= 100 && categories.has(row.category))
    .map(({title, category}) => ({title: title.trim(), category}));
}

async function fetchPublicCatalog() {
  const response = await fetch(new URL('./tnk-public-catalog.json', import.meta.url), {
    credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('catalog unavailable');
  return response.json();
}

export async function loadApprovedPublicOffers() {
  return approvedPublicOffers(await fetchPublicCatalog());
}

if (typeof document !== 'undefined' && document.getElementById('tnk-catalog')) {
  const status = document.getElementById('catalog-status');
  const list = document.getElementById('catalog-list');
  const refresh = document.getElementById('catalog-refresh');
  async function loadCatalog() {
    refresh.disabled = true;
    status.textContent = '공개 광고 목록을 확인하고 있어요.';
    list.hidden = true;
    list.replaceChildren();
    try {
      const catalog = await fetchPublicCatalog();
      if (catalog?.status === 'not_available' && Array.isArray(catalog.offers) && catalog.offers.length === 0) {
        refresh.hidden = true;
        status.textContent = '휴대폰에서 닥터펫 계정으로 로그인하면 내 오퍼월에서 TNK 광고 목록을 볼 수 있어요.';
        return;
      }
      const now = Date.now();
      if (!hasApprovedCatalog(catalog, now)) throw new Error('invalid catalog');
      const offers = approvedPublicOffers(catalog, now);
      if (offers.length !== catalog.offers.length) throw new Error('invalid catalog offers');
      for (const {title, category} of offers) {
        const item = document.createElement('li');
        const heading = document.createElement('strong');
        const kind = document.createElement('span');
        heading.textContent = title;
        kind.textContent = category;
        item.append(heading, kind);
        list.append(item);
      }
      refresh.hidden = false;
      list.hidden = offers.length === 0;
      status.textContent = offers.length ? '공개 광고 ' + String(offers.length) + '건' : '현재 공개 중인 광고가 없습니다.';
    } catch {
      refresh.hidden = false;
      status.textContent = '광고 목록을 지금 불러올 수 없습니다.';
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.addEventListener('click', () => void loadCatalog());
  void loadCatalog();
}
