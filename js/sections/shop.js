/* Catalogue grid with rug-specific filters, sorting, paging and the mobile filter sheet. */
(function (App) {
  'use strict';
  const { $, $$, fa, CATS, DESIGNS, SHANEH, products, PAL, icon, hydrate, filters, minPrice, searchText } = App;
  // owned by other components; looked up when called, so load order never matters
  const card = (...a) => App.card(...a);
  const close = (...a) => App.close(...a);
  const showScrim = (...a) => App.showScrim(...a);

  let shopPage = 1;
  const sizeLabels = Array.from(new Set(products.flatMap((p) => p.sizes.map((s) => s.label))));
  function chipBtns(el, items, key) {
    el.innerHTML = items.map((it) => `<button type="button" data-v="${it.v}">${it.t}</button>`).join('');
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
  function matches(p) {
    const f = filters;
    if (f.cat.size && !f.cat.has(p.cat)) return false;
    if (f.size.size && !p.sizes.some((s) => f.size.has(s.label))) return false;
    if (f.shaneh.size && !f.shaneh.has(p.shaneh)) return false;
    if (f.design.size && !f.design.has(p.design)) return false;
    if (f.palette.size && !f.palette.has(p.palette)) return false;
    if (f.priceMax < 60 && minPrice(p) > f.priceMax * 1e6) return false;
    if (f.off && !p.off) return false;
    if (f.collection && p.collection !== f.collection) return false;
    if (f.q && !searchText(p).includes(f.q)) return false;
    return true;
  }
  function renderShop(reset) {
    if (reset) shopPage = 1;
    const sort = $('#sort').value;
    let list = products.filter(matches);
    const sorters = { best: (a, b) => b.sold - a.sold, new: (a, b) => (b.isNew - a.isNew) || (b.seed - a.seed), cheap: (a, b) => minPrice(a) - minPrice(b), exp: (a, b) => minPrice(b) - minPrice(a), off: (a, b) => b.off - a.off };
    list.sort(sorters[sort]);
    const per = 12, shown = list.slice(0, shopPage * per);
    const grid = $('#shop-grid');
    grid.innerHTML = shown.length ? shown.map((p) => card(p)).join('') : '<p class="empty">با این فیلترها چیزی پیدا نشد. یکی دو فیلتر را بردارید یا <button type="button" class="link" id="empty-reset">همه را پاک کنید</button>.</p>';
    const er = $('#empty-reset'); if (er) er.addEventListener('click', resetFilters);
    hydrate(grid);
    $('#shop-more').hidden = shown.length >= list.length;
    $('#shop-h').textContent = filters.collection ? `کلکسیون ${filters.collection}` : filters.cat.size === 1 ? `همه ${CATS[Array.from(filters.cat)[0]].plural}` : 'همه فرش‌ها';
    // reflect filter UI
    ['cat', 'size', 'shaneh', 'design'].forEach((k) => $$(`[data-f=${k}] button`).forEach((b) => b.classList.toggle('is-on', filters[k].has(k === 'shaneh' ? +b.dataset.v : b.dataset.v))));
    $$('[data-f=palette] button').forEach((b) => b.classList.toggle('is-on', filters.palette.has(b.dataset.v)));
    $('#price-out').textContent = filters.priceMax >= 60 ? 'بدون محدودیت' : `${fa(filters.priceMax)} میلیون تومان`;
    const act = [];
    const lab = { cat: (v) => CATS[v].name, size: (v) => v, shaneh: (v) => `${fa(v)} شانه`, design: (v) => DESIGNS[v], palette: (v) => PAL[v].name };
    Object.keys(lab).forEach((k) => filters[k].forEach((v) => act.push({ t: lab[k](v), k, v })));
    if (filters.collection) act.push({ t: `کلکسیون ${filters.collection}`, k: 'collection' });
    if (filters.q) act.push({ t: `«${filters.q}»`, k: 'q' });
    if (filters.off) act.push({ t: 'تخفیف‌دار', k: 'off' });
    const box = $('#shop-active');
    box.innerHTML = act.length ? `<span>${fa(list.length)} محصول</span>` + act.map((a, i) => `<button type="button" data-i="${i}">${a.t}${icon('close')}</button>`).join('') : '';
    $$('button', box).forEach((b) => b.addEventListener('click', () => {
      const a = act[+b.dataset.i];
      if (a.k === 'collection') filters.collection = null; else if (a.k === 'q') { filters.q = ''; $('#search').value = ''; } else if (a.k === 'off') { filters.off = false; $('#f-off').checked = false; } else filters[a.k].delete(a.v);
      renderShop(true);
    }));
  }

  Object.assign(App, { chipBtns, matches, renderShop, resetFilters });
  App.init('shop', () => {
    chipBtns($('[data-f=cat]'), Object.keys(CATS).map((k) => ({ v: k, t: CATS[k].name })), 'cat');
    chipBtns($('[data-f=size]'), sizeLabels.map((l) => ({ v: l, t: l })), 'size');
    chipBtns($('[data-f=shaneh]'), Object.keys(SHANEH).map((k) => ({ v: k, t: fa(k) })), 'shaneh');
    chipBtns($('[data-f=design]'), Object.keys(DESIGNS).map((k) => ({ v: k, t: DESIGNS[k] })), 'design');
    const swEl = $('[data-f=palette]');
    swEl.innerHTML = Object.keys(PAL).map((k) => `<button type="button" data-v="${k}" style="--c:${PAL[k].field}" aria-label="${PAL[k].name}" title="${PAL[k].name}"></button>`).join('');
    $$('button', swEl).forEach((b) => b.addEventListener('click', () => { const s = filters.palette; s.has(b.dataset.v) ? s.delete(b.dataset.v) : s.add(b.dataset.v); renderShop(true); }));
    priceMax.addEventListener('input', () => { filters.priceMax = +priceMax.value; renderShop(true); });
    $('#f-off').addEventListener('change', (e) => { filters.off = e.target.checked; renderShop(true); });
    $('#sort').addEventListener('change', () => renderShop(true));
    $('#filter-reset').addEventListener('click', () => resetFilters());
    $('#shop-more').addEventListener('click', () => { shopPage++; renderShop(false); });
    // On phones the filters open as a bottom sheet. Inside the content sheet it would sit under the
    // scrim (the content sheet is its own stacking layer), so it moves to <body> while open.
    const sheet = $('#filters'), home = sheet.parentNode, after = sheet.nextSibling;
    const closeSheet = () => {
      sheet.classList.remove('is-open');
      setTimeout(() => { if (!sheet.classList.contains('is-open') && sheet.parentNode !== home) home.insertBefore(sheet, after); }, 460);
    };
    $('#filter-toggle').addEventListener('click', () => {
      document.body.appendChild(sheet);
      void sheet.offsetWidth; // let it start off-screen so it slides up
      sheet.classList.add('is-open');
      showScrim(true, closeSheet);
    });
    $('#filter-close').addEventListener('click', () => { closeSheet(); showScrim(false); });
    renderShop(true);
    $$('a[data-cat]').forEach((a) => a.addEventListener('click', () => { filters.cat.clear(); filters.cat.add(a.dataset.cat); filters.collection = null; renderShop(true); }));
  });
})(window.App);
