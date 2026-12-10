/* Compare tray and the compare table (up to three products). */
(function (App) {
  'use strict';
  const { $, $$, fa, toman, DESIGNS, PAL, byId, icon, state, save, bump, toast, rugOpts, minPrice } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const openProduct = (...a) => App.openProduct(...a);

  function toggleCompare(id) {
    const i = state.compare.indexOf(id);
    if (i >= 0) state.compare.splice(i, 1);
    else { if (state.compare.length >= 3) { toast('حداکثر سه محصول را می‌شود هم‌زمان مقایسه کرد', 'compare'); return; } state.compare.push(id); }
    save(); bump('compare'); renderTray();
    const b = $('#pd-cmp'); if (b) { b.classList.toggle('is-on', i < 0); b.setAttribute('aria-pressed', i < 0); }
    toast(i < 0 ? 'به فهرست مقایسه اضافه شد' : 'از مقایسه حذف شد', 'compare');
  }
  function renderTray() {
    const tr = $('#compare-tray');
    if (!state.compare.length) { tr.hidden = true; return; }
    tr.hidden = false;
    tr.innerHTML = state.compare.map((id) => `<img alt="${byId[id].title}" src="${window.Loom.rugURL(rugOpts(byId[id], 34))}">`).join('') + Array(3 - state.compare.length).fill('<span class="ct-slot" aria-hidden="true"></span>').join('') +
      `<span>${fa(state.compare.length)} از ۳</span><button class="btn btn--gold btn--small" type="button" data-open="compare">مقایسه</button><button class="icon-btn icon-btn--small" type="button" id="cmp-clear" aria-label="پاک کردن مقایسه">${icon('close')}</button>`;
    $('#cmp-clear').addEventListener('click', () => { state.compare = []; save(); renderTray(); });
  }
  function renderCompare() {
    const ps = state.compare.map((id) => byId[id]);
    const bestPrice = Math.min.apply(null, ps.map((p) => minPrice(p)));
    const bestRate = Math.max.apply(null, ps.map((p) => p.rating));
    const row = (h, f) => `<tr><th>${h}</th>${ps.map((p) => `<td>${f(p)}</td>`).join('')}</tr>`;
    $('#compare').innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <div class="cmp"><h2>مقایسه</h2><div style="overflow-x:auto"><table>
      ${row('', (p) => `<img alt="" src="${window.Loom.rugURL(rugOpts(p, 100))}">`)}
      ${row('نام', (p) => `<b>${p.title}</b>`)}
      ${row('شروع قیمت', (p) => `<span class="${minPrice(p) === bestPrice ? 'best-val' : ''}">${toman(minPrice(p))} تومان</span>`)}
      ${row('شانه', (p) => p.shaneh ? fa(p.shaneh) : '-')}
      ${row('تراکم', (p) => p.density ? fa(p.density) : '-')}
      ${row('طرح', (p) => DESIGNS[p.design])}
      ${row('رنگ', (p) => PAL[p.palette].name)}
      ${row('جنس', (p) => p.material)}
      ${row('امتیاز', (p) => `<span class="${p.rating === bestRate ? 'best-val' : ''}">${fa(p.rating)}</span>`)}
      ${row('ابعاد موجود', (p) => p.sizes.map((s) => s.label).join('، '))}
      ${row('', (p) => `<button class="btn btn--navy btn--small" type="button" data-cmp-open="${p.id}">مشاهده</button>`)}
      </table></div></div>`;
    $$('[data-cmp-open]').forEach((b) => b.addEventListener('click', () => { close('compare'); openProduct(b.dataset.cmpOpen); }));
  }

  Object.assign(App, { renderCompare, renderTray, toggleCompare });
  App.init('compare', () => {
    renderTray();
  });
})(window.App);
