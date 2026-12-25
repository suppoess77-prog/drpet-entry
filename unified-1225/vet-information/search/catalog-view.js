(function () {
  'use strict';

  function addressKey(address) {
    try {
      const url = new URL(address);
      if (!/^#!?\//.test(url.hash)) url.hash = '';
      url.pathname = url.pathname.replace(/\/+$/, '') || '/';
      return url.href;
    } catch {
      return address;
    }
  }

  function uniqueItems(items) {
    const entries = new Map();
    for (const item of items) {
      const key = addressKey(item.url);
      const existing = entries.get(key);
      if (!existing) {
        entries.set(key, {
          ...item,
          aliases: [...(item.aliases || [])],
          alias_categories: [...(item.alias_categories || [])],
          searchExtra: [...(item.searchExtra || [])],
        });
        continue;
      }
      const names = [item.name, ...(item.aliases || [])].filter(name => name !== existing.name);
      const categories = [item.category, ...(item.alias_categories || [])].filter(category => category !== existing.category);
      const descriptions = [item.desc, ...(item.searchExtra || [])].filter(text => text && text !== existing.desc);
      existing.aliases = [...new Set([...existing.aliases, ...names])];
      existing.alias_categories = [...new Set([...existing.alias_categories, ...categories])];
      existing.searchExtra = [...new Set([...existing.searchExtra, ...descriptions])];
    }
    return Array.from(entries.values());
  }

  function matchesCategory(item, category) {
    return category === '전체' || item.category === category || (item.alias_categories || []).includes(category);
  }

  function searchText(value) {
    return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase('ko-KR');
  }

  function search(items, category, query) {
    const term = searchText(query);
    return items.filter(item => {
      if (!matchesCategory(item, category)) return false;
      if (!term) return true;
      return searchText([
        item.name, item.category, item.desc, item.url,
        ...(item.aliases || []), ...(item.alias_categories || []), ...(item.searchExtra || []),
      ].join(' ')).includes(term);
    });
  }

  function counts(items, categories) {
    return new Map(categories.map(category => [category, items.filter(item => matchesCategory(item, category)).length]));
  }

  function reviewText(item) {
    const review = item.link_review;
    if (!review) return '확인 필요 · 확인일 기록 없음';
    const status = review.state === 'confirmed' ? '접속 확인'
      : review.state === 'login' ? '로그인 필요' : '확인 필요';
    const dateLabel = review.state === 'needs-review' ? '확인 시도일' : '확인일';
    const date = review.checked_on ? `${dateLabel} ${review.checked_on}` : '확인일 기록 없음';
    return [status, date, review.level].filter(Boolean).join(' · ');
  }

  window.DOCTORPET_CATALOG_VIEW = Object.freeze({ uniqueItems, search, counts, reviewText });
}());
