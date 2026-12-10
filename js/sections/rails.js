/* Deals, bestsellers and category rails; also weaves the static rug images in the page. */
(function (App) {
  'use strict';
  const { $, $$, products, hydrate, seg } = App;
  // owned by other components; looked up when called, so load order never matters
  const card = (...a) => App.card(...a);

  function renderRail(el, list, o) { el.innerHTML = list.map((p, k) => card(p, o && o.rank ? { rank: k + 1 } : o)).join(''); hydrate(el); }

  Object.assign(App, { renderRail });
  App.init('rails', () => {
    renderRail($('#deals-rail'), products.filter((p) => p.off).sort((a, b) => b.off - a.off).slice(0, 8), { deal: true });
    renderRail($('#best-rail'), products.slice().sort((a, b) => b.sold - a.sold).slice(0, 8), { rank: true });
    const catRail = $('#cat-rail');
    seg($('#cat-tabs'), (b) => { renderRail(catRail, products.filter((p) => p.cat === b.dataset.cat)); catRail.scrollTo({ left: 0 }); });
    renderRail(catRail, products.filter((p) => p.cat === 'farsh'));
    $$('.rail-wrap').forEach((w) => {
      const r = $('.rail', w);
      $('.rail-btn--prev', w).addEventListener('click', () => r.scrollBy({ left: 260, behavior: 'smooth' }));
      $('.rail-btn--next', w).addEventListener('click', () => r.scrollBy({ left: -260, behavior: 'smooth' }));
    });

    // static [data-rug] images in slides, popups, journal
    hydrate(document);
  });
})(window.App);
