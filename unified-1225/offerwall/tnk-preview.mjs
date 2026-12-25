import {loadApprovedPublicOffers} from './public-catalog.mjs?v=member-catalog-2';

const catalogHref = '/unified-1225/offerwall/#tnk-catalog';

export async function mountTnkPreview(section, loadOffers = loadApprovedPublicOffers, {fullList = false} = {}) {
  const doc = section.ownerDocument;
  const heading = doc.createElement('h2');
  const status = doc.createElement('p');
  const cards = doc.createElement('ul');
  cards.className = 'tnk-preview-cards';
  section.classList.add('tnk-preview');
  section.setAttribute('aria-label', '닥터펫 오퍼월 광고 목록');
  heading.textContent = '닥터펫 오퍼월';
  status.textContent = '공개 광고를 확인하고 있습니다.';
  status.setAttribute('role','status');
  const browse = doc.createElement('a');
  browse.className = 'tnk-preview-browse';
  browse.href = '/unified-1225/offerwall/#tnk-member-activity';
  browse.textContent = '내 오퍼월 열기';
  section.replaceChildren(heading, status, cards, browse);

  function show(items) {
    cards.replaceChildren();
    for (const [index, item] of items.entries()) {
      const card = doc.createElement('li');
      const link = doc.createElement('a');
      const title = doc.createElement('strong');
      card.dataset.tone = String(index);
      link.href = catalogHref;
      if (item.category) {
        const label = doc.createElement('span');
        label.textContent = item.category;
        link.append(label);
      }
      title.textContent = item.title;
      link.append(title);
      card.append(link);
      cards.append(card);
    }
  }

  try {
    const offers = await loadOffers();
    if (!section.isConnected) return;
    if (offers.length) {
      heading.textContent = fullList ? '닥터펫 오퍼월' : '공개 광고 미리보기';
      status.textContent = fullList ? '공개 광고 '+String(offers.length)+'건' : '전체 목록은 카드에서 열 수 있습니다.';
      show(fullList ? offers : offers.slice(0, 3));
    } else {
      status.textContent = '휴대폰에서 닥터펫 계정으로 로그인하면 TNK 광고 목록을 볼 수 있어요.';
    }
  } catch {
    if (section.isConnected) status.textContent = '공개 목록을 지금 확인할 수 없습니다.';
  }
}

if (typeof document !== 'undefined') {
  for (const section of document.querySelectorAll('[data-tnk-preview]')) void mountTnkPreview(section, undefined, {fullList:section.hasAttribute('data-offerwall-full')});
}
