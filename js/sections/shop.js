/* Catalogue grid with rug-specific filters, sorting, paging and the mobile filter sheet. */
(function (App) {
  'use strict';
  const { $, $$, fa, esc, CATS, DESIGNS, SHANEH, products, PAL, icon, hydrate, filters, matchOptions } = App;
  // owned by other components; looked up when called, so load order never matters
  const card = (...a) => App.card(...a);
  const close = (...a) => App.close(...a);
  const pushLayer = (...a) => App.pushLayer(...a);

  let shopPage = 1;
  function chipBtns(el, items, key) {
    el.innerHTML = items.map((it) => `<button type="button" data-v="${esc(it.v)}" aria-pressed="false">${esc(it.t)}</button>`).join('');
    $$('button', el).forEach((b) => b.addEventListener('click', () => {
      const set = filters[key]; const v = key === 'shaneh' ? +b.dataset.v : b.dataset.v;
      set.has(v) ? set.delete(v) : set.add(v); renderShop(true);
    }));
  }
  const priceMax = $('#price-max');
  function resetFilters() {
    ['cat', 'size', 'shaneh', 'design', 'palette'].forEach((k) => filters[k].clear());
    filters.priceMax = 60; priceMax.value = 60; filters.off = false; $('#f-off').checked = false; filters.collection = null; filters.q = ''; $('#search').value = '';
    renderShop(true);
  }
  // the products that match, each with the size/colour that made it match (shared rules in js/core/app.js)
  function query() {
    return products.map((p) => ({ p, m: matchOptions(p, filters) })).filter((x) => x.m);
  }
  function matches(p) { return !!matchOptions(p, filters); }
  function renderShop(reset) {
    if (reset) shopPage = 1;
    const sort = $('#sort').value;
    const list = query();
    const sorters = { best: (a, b) => b.p.sold - a.p.sold, new: (a, b) => (b.p.isNew - a.p.isNew) || (b.p.seed - a.p.seed), cheap: (a, b) => a.m.minPrice - b.m.minPrice, exp: (a, b) => b.m.minPrice - a.m.minPrice, off: (a, b) => b.p.off - a.p.off };
    list.sort(sorters[sort] || sorters.best);
    const per = 12, shown = list.slice(0, shopPage * per);
    const grid = $('#shop-grid');
    grid.innerHTML = shown.length ? shown.map((x) => card(x.p, { opt: { size: x.m.size, palette: x.m.palette } })).join('') : '<p class="empty">با این فیلترها چیزی پیدا نشد. یکی دو فیلتر را بردارید یا <button type="button" class="link" id="empty-reset">همه را پاک کنید</button>.</p>';
    const er = $('#empty-reset'); if (er) er.addEventListener('click', resetFilters);
    hydrate(grid);
    $('#shop-more').hidden = shown.length >= list.length;
    $('#shop-h').textContent = filters.collection ? `کلکسیون ${filters.collection}` : filters.cat.size === 1 ? `همه ${CATS[Array.from(filters.cat)[0]].plural}` : 'همه فرش‌ها';
    // reflect filter UI
    ['cat', 'size', 'shaneh', 'design'].forEach((k) => $$(`[data-f=${k}] button`).forEach((b) => { const on = filters[k].has(k === 'shaneh' ? +b.dataset.v : b.dataset.v); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }));
    $$('[data-f=palette] button').forEach((b) => { const on = filters.palette.has(b.dataset.v); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    $('#price-out').textContent = filters.priceMax >= 60 ? 'بدون محدودیت' : `${fa(filters.priceMax)} میلیون تومان`;
    const act = [];
    const lab = { cat: (v) => CATS[v].name, size: (v) => v, shaneh: (v) => `${fa(v)} شانه`, design: (v) => DESIGNS[v], palette: (v) => PAL[v].name };
    Object.keys(lab).forEach((k) => filters[k].forEach((v) => act.push({ t: lab[k](v), k, v })));
    if (filters.collection) act.push({ t: `کلکسیون ${filters.collection}`, k: 'collection' });
    if (filters.q) act.push({ t: `«${filters.q}»`, k: 'q' });
    if (filters.off) act.push({ t: 'تخفیف‌دار', k: 'off' });
    // built with textContent: the search text is whatever the visitor typed
    const box = $('#shop-active');
    box.textContent = '';
    if (act.length) {
      const count = document.createElement('span'); count.textContent = `${fa(list.length)} محصول`; box.appendChild(count);
      act.forEach((a) => {
        const b = document.createElement('button'); b.type = 'button';
        b.setAttribute('aria-label', 'حذف فیلتر ' + a.t);
        b.textContent = a.t; b.insertAdjacentHTML('beforeend', icon('close'));
        b.addEventListener('click', () => {
          if (a.k === 'collection') filters.collection = null; else if (a.k === 'q') { filters.q = ''; $('#search').value = ''; } else if (a.k === 'off') { filters.off = false; $('#f-off').checked = false; } else filters[a.k].delete(a.v);
          renderShop(true);
        });
        box.appendChild(b);
      });
    }
  }

  Object.assign(App, { chipBtns, matches, renderShop, resetFilters });
  App.init('shop', () => {
    chipBtns($('[data-f=cat]'), Object.keys(CATS).map((k) => ({ v: k, t: CATS[k].name })), 'cat');
    // only sizes and colours some product really offers
    const sizeLabels = Array.from(new Set(products.flatMap((p) => p.sizes.map((s) => s.label))));
    chipBtns($('[data-f=size]'), sizeLabels.map((l) => ({ v: l, t: l })), 'size');
    chipBtns($('[data-f=shaneh]'), Object.keys(SHANEH).map((k) => ({ v: k, t: fa(k) })), 'shaneh');
    chipBtns($('[data-f=design]'), Object.keys(DESIGNS).map((k) => ({ v: k, t: DESIGNS[k] })), 'design');
    const offered = Object.keys(PAL).filter((k) => products.some((p) => p.colors.includes(k)));
    const swEl = $('[data-f=palette]');
    swEl.innerHTML = offered.map((k) => `<button type="button" data-v="${esc(k)}" style="--c:${esc(PAL[k].field)}" aria-label="${esc(PAL[k].name)}" title="${esc(PAL[k].name)}" aria-pressed="false"></button>`).join('');
    $$('button', swEl).forEach((b) => b.addEventListener('click', () => { const s = filters.palette; s.has(b.dataset.v) ? s.delete(b.dataset.v) : s.add(b.dataset.v); renderShop(true); }));
    priceMax.addEventListener('input', () => { filters.priceMax = +priceMax.value; renderShop(true); });
    $('#f-off').addEventListener('change', (e) => { filters.off = e.target.checked; renderShop(true); });
    $('#sort').addEventListener('change', () => renderShop(true));
    $('#filter-reset').addEventListener('click', () => resetFilters());
    $('#shop-more').addEventListener('click', () => { shopPage++; renderShop(false); });
    // On phones the filters open as a bottom sheet. Inside the content sheet it would sit under the
    // scrim (the content sheet is its own stacking layer), so it moves to <body> while open. As a layer
    // it gets the focus trap, Escape and focus return like every other modal.
    const sheet = $('#filters'), home = sheet.parentNode, after = sheet.nextSibling;
    const toggle = $('#filter-toggle');
    sheet.setAttribute('aria-modal', 'false');
    const hideSheet = () => {
      sheet.classList.remove('is-open'); sheet.removeAttribute('role'); sheet.setAttribute('aria-modal', 'false');
      setTimeout(() => { if (!sheet.classList.contains('is-open') && sheet.parentNode !== home) home.insertBefore(sheet, after); }, 460);
    };
    toggle.setAttribute('aria-controls', 'filters');
    toggle.addEventListener('click', () => {
      document.body.appendChild(sheet);
      void sheet.offsetWidth; // let it start off-screen so it slides up
      sheet.classList.add('is-open'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
      pushLayer({ id: 'filters', el: sheet, hide: hideSheet, returnTo: toggle });
    });
    $('#filter-close').addEventListener('click', () => close('filters'));
    renderShop(true);
    $$('a[data-cat]').forEach((a) => a.addEventListener('click', () => { filters.cat.clear(); filters.cat.add(a.dataset.cat); filters.collection = null; renderShop(true); }));
  });
})(window.App);
