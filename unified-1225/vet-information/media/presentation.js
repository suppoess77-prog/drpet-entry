/* Stateless presentation helpers. Never fetches, writes storage, or changes catalog records. */
(function () {
 'use strict';
 const start = () => {
  const strip = document.querySelector('#category-filters');
  if (!strip) return;
  const update = () => {
   const active = strip.querySelector('button[aria-pressed="true"]')?.dataset.category || 'all';
   document.querySelectorAll('[data-directory-quick]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.directoryQuick === active));
   });
  };
  new MutationObserver(update).observe(strip, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  update();
  document.querySelectorAll('a[href="#catalog-search"]').forEach(link => link.addEventListener('click', () => {
   window.setTimeout(() => document.querySelector('#catalog-search')?.focus({ preventScroll: true }), 0);
  }));
 };
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
