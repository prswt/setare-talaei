/* Product card markup, the wishlist toggle, and click/keyboard delegation for every card on the page. */
(function (App) {
  'use strict';
  const { $, $$, fa, esc, toman, CATS, DESIGNS, PAL, byId, icon, T, state, save, bump, toast, rugImgHTML } = App;
  // owned by other components; looked up when called, so load order never matters
  const openProduct = (...a) => App.openProduct(...a);
  const renderWish = (...a) => App.renderWish(...a);

  // o.opt = { size, palette }: the option to show (e.g. the one that matched the shop filters)
  function card(p, o) {
    o = o || {};
    const size = o.opt && p.sizes[o.opt.size] ? o.opt.size : p.defaultSize;
    const pal = o.opt && p.colors.includes(o.opt.palette) ? o.opt.palette : p.palette;
    const wish = state.wish.includes(p.id);
    const tags = (p.off ? `<span class="tag tag--off">${fa(p.off)}٪</span>` : '') + (p.isNew ? '<span class="tag tag--new">تازه</span>' : '');
    const s = p.sizes[size];
    const meta = [p.shaneh ? `${fa(p.shaneh)} شانه` : esc(CATS[p.cat].name), esc(DESIGNS[p.design]), `<span><i class="dot" style="background:${esc(PAL[pal].field)}"></i>${esc(PAL[pal].name)}</span>`];
    const stock = o.deal ? (() => { const pct = 52 + (p.seed % 41); return `<div class="stock"><i style="width:${pct}%"></i></div><p class="stock-l">${fa(pct)}٪ فروخته شده</p>`; })() : '';
    const html = `
      <article class="pcard" data-pid="${esc(p.id)}" data-size="${size}" data-pal="${esc(pal)}">
        <div class="pcard__img" data-act="open" role="button" tabindex="0" aria-label="${esc(p.title)}">
          ${rugImgHTML(p, 200, pal === p.palette ? null : pal)}
          <div class="pcard__tags">${tags}</div>
        </div>
        <button class="pcard__wish${wish ? ' is-on' : ''}" type="button" data-act="wish" aria-label="افزودن ${esc(p.title)} به علاقه‌مندی‌ها" aria-pressed="${wish}">${icon(wish ? 'heart-fill' : 'heart')}</button>
        <h3 class="pcard__name" data-act="open">${esc(p.title)}</h3>
        <div class="pcard__meta">${meta.join('<span aria-hidden="true">/</span>')}</div>
        <div class="pcard__row">
          <div class="price">${p.off ? `<s>${toman(p.price(size))}</s>` : ''}<b>${T(p.finalPrice(size))}</b></div>
          <span class="rating">${icon('star')}${fa(p.rating)}</span>
        </div>
        <small style="color:var(--ink-3);font-size:12px;margin-top:-6px">${esc(s.nick || s.label)}</small>
        ${stock}
      </article>`;
    if (!o.rank) return html;
    return `<div class="rank"><span class="rank__n" aria-hidden="true">${fa(o.rank)}</span>${html}</div>`;
  }

  function syncHearts() {
    $$('[data-pid]').forEach((host) => {
      const on = state.wish.includes(host.dataset.pid);
      const b = $('.pcard__wish', host); if (!b) return;
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); b.innerHTML = icon(on ? 'heart-fill' : 'heart');
    });
    $$('[data-wish-btn]').forEach((b) => { const on = state.wish.includes(b.dataset.wishBtn); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); b.innerHTML = icon(on ? 'heart-fill' : 'heart'); });
  }
  function toggleWish(id) {
    if (!byId[id]) return;
    const i = state.wish.indexOf(id);
    if (i >= 0) state.wish.splice(i, 1); else state.wish.push(id);
    save(); bump('wish'); syncHearts();
    toast(i < 0 ? 'به علاقه‌مندی‌ها اضافه شد' : 'از علاقه‌مندی‌ها حذف شد', 'heart');
    if (!$('#wish').hidden) renderWish();
  }

  Object.assign(App, { card, toggleWish, syncHearts });
  App.init('product-card', () => {
    const openFrom = (host) => openProduct(host.dataset.pid, { size: +host.dataset.size, palette: host.dataset.pal });
    document.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const host = act.closest('[data-pid]');
      if (!host || !byId[host.dataset.pid]) return;
      if (act.dataset.act === 'open') openFrom(host);
      if (act.dataset.act === 'wish') toggleWish(host.dataset.pid);
    });
    document.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.pcard__img')) { e.preventDefault(); openFrom(e.target.closest('[data-pid]')); }
    });
    // another account's wishlist: refresh every heart on the page
    App.on('account', syncHearts);
  });
})(window.App);
