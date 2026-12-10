/* Compare tray and the compare table (up to three products). */
(function (App) {
  'use strict';
  const { $, $$, fa, esc, toman, DESIGNS, PAL, byId, icon, state, save, bump, toast, rugOpts, minPrice } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const openProduct = (...a) => App.openProduct(...a);

  // every compare button on the page shows the list as it is right now (open product sheet included)
  function syncCompareButtons() {
    const b = $('#pd-cmp'), cur = App.currentProduct && App.currentProduct();
    if (b && cur) { const on = state.compare.includes(cur.id); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }
  }
  function toggleCompare(id) {
    if (!byId[id]) return;
    const i = state.compare.indexOf(id);
    if (i >= 0) state.compare.splice(i, 1);
    else { if (state.compare.length >= 3) { toast('حداکثر سه محصول را می‌شود هم‌زمان مقایسه کرد', 'compare'); return; } state.compare.push(id); }
    save(); bump('compare'); renderTray(); syncCompareButtons();
    toast(i < 0 ? 'به فهرست مقایسه اضافه شد' : 'از مقایسه حذف شد', 'compare');
  }
  function clearCompare() {
    state.compare = []; save(); renderTray(); syncCompareButtons();
    if (App.isOpen('compare')) close('compare');
  }
  function renderTray() {
    const tr = $('#compare-tray');
    if (!state.compare.length) { tr.hidden = true; tr.innerHTML = ''; return; }
    tr.hidden = false;
    tr.innerHTML = state.compare.map((id) => `<img alt="${esc(byId[id].title)}" src="${window.Loom.rugURL(rugOpts(byId[id], 34))}">`).join('') + Array(3 - state.compare.length).fill('<span class="ct-slot" aria-hidden="true"></span>').join('') +
      `<span>${fa(state.compare.length)} از ۳</span><button class="btn btn--gold btn--small" type="button" data-open="compare">مقایسه</button><button class="icon-btn icon-btn--small" type="button" id="cmp-clear" aria-label="پاک کردن مقایسه">${icon('close')}</button>`;
    $('#cmp-clear').addEventListener('click', clearCompare);
  }
  function renderCompare() {
    const ps = state.compare.map((id) => byId[id]).filter(Boolean);
    const bestPrice = Math.min.apply(null, ps.map((p) => minPrice(p)));
    const bestRate = Math.max.apply(null, ps.map((p) => p.rating));
    const row = (h, f) => `<tr><th scope="row">${h}</th>${ps.map((p) => `<td>${f(p)}</td>`).join('')}</tr>`;
    $('#compare').innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <div class="cmp"><h2>مقایسه</h2><div style="overflow-x:auto"><table>
      ${row('', (p) => `<img alt="" src="${window.Loom.rugURL(rugOpts(p, 100))}">`)}
      ${row('نام', (p) => `<b>${esc(p.title)}</b>`)}
      ${row('شروع قیمت', (p) => `<span class="${minPrice(p) === bestPrice ? 'best-val' : ''}">${toman(minPrice(p))} تومان</span>`)}
      ${row('شانه', (p) => p.shaneh ? fa(p.shaneh) : '-')}
      ${row('تراکم', (p) => p.density ? fa(p.density) : '-')}
      ${row('طرح', (p) => esc(DESIGNS[p.design]))}
      ${row('رنگ‌ها', (p) => p.colors.map((c) => esc(PAL[c].name)).join('، '))}
      ${row('جنس', (p) => esc(p.material))}
      ${row('امتیاز', (p) => `<span class="${p.rating === bestRate ? 'best-val' : ''}">${fa(p.rating)}</span>`)}
      ${row('ابعاد موجود', (p) => p.sizes.filter((s) => s.available !== false).map((s) => esc(s.label)).join('، '))}
      ${row('', (p) => `<button class="btn btn--navy btn--small" type="button" data-cmp-open="${esc(p.id)}">مشاهده</button>`)}
      </table></div></div>`;
    $$('[data-cmp-open]').forEach((b) => b.addEventListener('click', () => { close('compare'); openProduct(b.dataset.cmpOpen); }));
  }

  Object.assign(App, { renderCompare, renderTray, toggleCompare, clearCompare, syncCompareButtons });
  App.init('compare', () => {
    renderTray();
    App.on('account', () => { renderTray(); syncCompareButtons(); });
  });
})(window.App);
