/* Cart and wishlist drawers: line items, coupon, estimated totals, fly-to-cart.
   Totals here are an estimate from the catalogue; checkout asks the server for the real price. */
(function (App) {
  'use strict';
  const { $, $$, fa, esc, toman, PAL, byId, reduced, toEn, icon, state, save, bump, toast, rugOpts, busy, api } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const startCheckout = (...a) => App.startCheckout(...a);
  const toggleWish = (...a) => App.toggleWish(...a);

  function addToCart(id, size, pal, qty, fromEl, silent) {
    const p = byId[id];
    if (!p || !p.sizes[size] || p.sizes[size].available === false) { toast('این اندازه فعلاً موجود نیست', 'close'); return false; }
    if (!p.colors.includes(pal)) pal = p.palette;
    const ex = state.cart.find((i) => i.id === id && i.size === size && i.pal === pal);
    if (ex) ex.qty = Math.min(9, ex.qty + qty); else state.cart.push({ id, size, pal, qty: Math.max(1, Math.min(9, qty | 0)) });
    save(); bump('cart');
    if (fromEl && !reduced) flyToCart(fromEl);
    if (!silent) toast(`${p.title} (${p.sizes[size].label}) به سبد اضافه شد`, 'bag');
    return true;
  }
  function flyToCart(fromEl) {
    const target = $$('[data-open=cart]').find((b) => b.offsetParent !== null);
    if (!target) return;
    const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
    const img = document.createElement('img'); img.className = 'fly'; img.alt = '';
    img.src = fromEl.src || ''; if (!img.src) return;
    img.style.left = (a.left + a.width / 2 - 30) + 'px'; img.style.top = (a.top + a.height / 2 - 45) + 'px';
    document.body.appendChild(img);
    requestAnimationFrame(() => { img.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(.2)`; img.style.opacity = '.4'; });
    setTimeout(() => img.remove(), 850);
  }
  function lineTotal(i) { return byId[i.id].finalPrice(i.size) * i.qty; }
  // an estimate for the drawer; the order total always comes from the server
  function totals() {
    const listTotal = state.cart.reduce((a, i) => a + byId[i.id].price(i.size) * i.qty, 0);
    const sub = state.cart.reduce((a, i) => a + lineTotal(i), 0);
    const coupon = state.coupon ? Math.round(sub * 0.15 / 1000) * 1000 : 0;
    const after = sub - coupon;
    const firstOrder = !state.orders.some((o) => o.status === 'paid' || o.status === 'returned');
    const ship = !state.cart.length ? 0 : (after >= 5e6 || firstOrder) ? 0 : 180000;
    return { listTotal, sub, coupon, ship, total: after + ship, save: listTotal - sub + coupon, stars: Math.floor((after) / 1e5) };
  }
  function renderCart() {
    const el = $('#cart');
    const t = totals();
    el.innerHTML = `
      <div class="drawer__head"><h2>سبد خرید</h2><button class="icon-btn" type="button" data-close aria-label="بستن">${icon('close')}</button></div>
      <div class="drawer__body">${state.cart.length ? state.cart.map((i, k) => {
        const p = byId[i.id];
        return `<div class="line-item"><img alt="" src="${window.Loom.rugURL(rugOpts(p, 64, i.pal))}">
          <div><b>${esc(p.title)}</b><small>${esc(p.sizes[i.size].label)}، ${esc(PAL[i.pal].name)}${p.shaneh ? `، ${fa(p.shaneh)} شانه` : ''}</small>
          <div class="stepper"><button type="button" data-ci="${k}" data-d="1" aria-label="یکی بیشتر">${icon('plus')}</button><span aria-live="polite">${fa(i.qty)}</span><button type="button" data-ci="${k}" data-d="-1" aria-label="یکی کمتر">${icon('minus')}</button></div>
          <button type="button" class="remove" data-rm="${k}">حذف</button></div>
          <div class="price">${p.off ? `<s>${toman(p.price(i.size) * i.qty)}</s>` : ''}<b>${toman(lineTotal(i))}</b></div></div>`;
      }).join('') : `<div class="empty-state">${icon('bag')}<p>سبد خرید خالی است.</p><a class="btn btn--navy btn--small" href="#shop" data-close>رفتن به فروشگاه</a></div>`}</div>
      ${state.cart.length ? `<div class="drawer__foot">
        <form class="coupon" id="coupon-form" novalidate><input placeholder="کد تخفیف" aria-label="کد تخفیف" class="ltr-input"><button class="btn btn--ghost btn--small" type="submit">${state.coupon ? 'حذف' : 'اعمال'}</button></form>
        <div class="coupon-err" id="coupon-err" hidden></div>
        <div class="sum">
          <div><span>جمع کالاها</span><span>${toman(t.listTotal)} تومان</span></div>
          ${t.save ? `<div class="save"><span>سود شما از این خرید</span><span>${toman(t.save)} تومان</span></div>` : ''}
          <div><span>هزینه ارسال</span><span>${t.ship ? toman(t.ship) + ' تومان' : 'رایگان'}</span></div>
          <div class="total"><span>مبلغ قابل پرداخت</span><span>${toman(t.total)} تومان</span></div>
        </div>
        <p class="points-note">${icon('star')}با این خرید حدود ${fa(t.stars)} ستاره به باشگاه شما اضافه می‌شود. مبلغ نهایی هنگام پرداخت تأیید می‌شود.</p>
        <button class="btn btn--gold btn--block" type="button" id="to-checkout">ادامه و پرداخت</button>
      </div>` : ''}`;
    const ci = $('#coupon-form input', el); if (ci) ci.value = state.coupon || '';   // set as a value, never as markup
    $$('[data-ci]', el).forEach((b) => b.addEventListener('click', () => { const i = state.cart[+b.dataset.ci]; i.qty = Math.max(1, Math.min(9, i.qty + +b.dataset.d)); save(); renderCart(); }));
    $$('[data-rm]', el).forEach((b) => b.addEventListener('click', () => { state.cart.splice(+b.dataset.rm, 1); save(); renderCart(); }));
    const cf = $('#coupon-form', el);
    if (cf) cf.addEventListener('submit', (e) => {
      e.preventDefault();
      const btn = $('button', cf), err = $('#coupon-err', el);
      if (btn.disabled) return;
      if (state.coupon) { state.coupon = null; save(); renderCart(); return; }
      const v = toEn($('input', cf).value.trim()).toUpperCase();
      if (!v) { err.hidden = false; err.textContent = 'کد تخفیف را بنویسید.'; return; }
      busy(btn, true);
      api.coupons.validate(v, state.cart)
        .then((r) => { state.coupon = r.code; save(); renderCart(); toast(`کد تخفیف ${fa(Math.round(r.rate * 100))}٪ اعمال شد`); })
        .catch((x) => { busy(btn, false); err.hidden = false; err.textContent = api.message(x); });
    });
    const tc = $('#to-checkout', el); if (tc) tc.addEventListener('click', () => { close('cart'); startCheckout(tc); });
  }
  function renderWish() {
    const el = $('#wish');
    el.innerHTML = `<div class="drawer__head"><h2>علاقه‌مندی‌ها</h2><button class="icon-btn" type="button" data-close aria-label="بستن">${icon('close')}</button></div>
      <div class="drawer__body">${state.wish.length ? state.wish.filter((id) => byId[id]).map((id) => { const p = byId[id]; return `<div class="line-item"><img alt="" src="${window.Loom.rugURL(rugOpts(p, 64))}"><div><b>${esc(p.title)}</b><small>${esc(p.subtitle.join('، '))}</small><button type="button" class="remove" data-wrm="${esc(id)}">حذف</button></div><button class="btn btn--navy btn--small" type="button" data-wadd="${esc(id)}">افزودن به سبد</button></div>`; }).join('') : `<div class="empty-state">${icon('heart')}<p>هنوز فرشی را نشان نکرده‌اید. روی قلب هر محصول بزنید تا این‌جا بماند.</p></div>`}</div>`;
    $$('[data-wrm]', el).forEach((b) => b.addEventListener('click', () => toggleWish(b.dataset.wrm)));
    $$('[data-wadd]', el).forEach((b) => b.addEventListener('click', () => { const p = byId[b.dataset.wadd]; addToCart(p.id, p.defaultSize, p.palette, 1); }));
  }

  Object.assign(App, { addToCart, flyToCart, lineTotal, renderCart, renderWish, totals });
  App.init('cart', () => {
    App.on('account', () => { if (App.isOpen('cart')) renderCart(); if (App.isOpen('wish')) renderWish(); });
  });
})(window.App);
