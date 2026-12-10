/* Product card markup, the wishlist toggle, and click/keyboard delegation for every card on the page. */
(function (App) {
  'use strict';
  const { $, $$, fa, toman, CATS, DESIGNS, PAL, byId, icon, T, state, save, bump, toast, rugImgHTML } = App;
  // owned by other components; looked up when called, so load order never matters
  const open = (...a) => App.open(...a);
  const openProduct = (...a) => App.openProduct(...a);
  const renderWish = (...a) => App.renderWish(...a);

  function card(p, o) {
    o = o || {};
    const wish = state.wish.includes(p.id);
    const tags = (p.off ? `<span class="tag tag--off">${fa(p.off)}٪</span>` : '') + (p.isNew ? '<span class="tag tag--new">تازه</span>' : '');
    const size = p.sizes[p.defaultSize];
    const meta = [p.shaneh ? `${fa(p.shaneh)} شانه` : CATS[p.cat].name, DESIGNS[p.design], `<span><i class="dot" style="background:${PAL[p.palette].field}"></i>${PAL[p.palette].name}</span>`];
    const stock = o.deal ? (() => { const pct = 52 + (p.seed % 41); return `<div class="stock"><i style="width:${pct}%"></i></div><p class="stock-l">${fa(pct)}٪ فروخته شده</p>`; })() : '';
    const html = `
      <article class="pcard" data-pid="${p.id}">
        <div class="pcard__img" data-act="open" role="button" tabindex="0" aria-label="${p.title}">
          ${rugImgHTML(p, 200)}
          <div class="pcard__tags">${tags}</div>
        </div>
        <button class="pcard__wish${wish ? ' is-on' : ''}" type="button" data-act="wish" aria-label="افزودن به علاقه‌مندی‌ها" aria-pressed="${wish}">${icon(wish ? 'heart-fill' : 'heart')}</button>
        <h3 class="pcard__name" data-act="open">${p.title}</h3>
        <div class="pcard__meta">${meta.join('<span aria-hidden="true">/</span>')}</div>
        <div class="pcard__row">
          <div class="price">${p.off ? `<s>${toman(p.price())}</s>` : ''}<b>${T(p.finalPrice())}</b></div>
          <span class="rating">${icon('star')}${fa(p.rating)}</span>
        </div>
        <small style="color:var(--ink-3);font-size:12px;margin-top:-6px">${size.nick || size.label}</small>
        ${stock}
      </article>`;
    if (!o.rank) return html;
    return `<div class="rank"><span class="rank__n" aria-hidden="true">${fa(o.rank)}</span>${html}</div>`;
  }

  function toggleWish(id) {
    const i = state.wish.indexOf(id);
    if (i >= 0) state.wish.splice(i, 1); else state.wish.push(id);
    save(); bump('wish');
    const on = i < 0;
    $$(`[data-pid="${id}"] .pcard__wish, [data-wish-btn="${id}"]`).forEach((b) => { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); b.innerHTML = icon(on ? 'heart-fill' : 'heart'); });
    toast(on ? 'به علاقه‌مندی‌ها اضافه شد' : 'از علاقه‌مندی‌ها حذف شد', 'heart');
    if (!$('#wish').hidden) renderWish();
  }

  Object.assign(App, { card, toggleWish });
  App.init('product-card', () => {
    document.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const host = act.closest('[data-pid]');
      const p = host && byId[host.dataset.pid];
      if (!p) return;
      if (act.dataset.act === 'open') openProduct(p.id);
      if (act.dataset.act === 'wish') toggleWish(p.id);
    });
    document.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.pcard__img')) { e.preventDefault(); openProduct(e.target.closest('[data-pid]').dataset.pid); }
    });
  });
})(window.App);
