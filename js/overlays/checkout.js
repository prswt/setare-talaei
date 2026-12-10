/* Checkout: address → delivery → payment → confirmation, all through App.api.
   The total the customer pays is the server's quote, never a number worked out on the page. Placing an order
   uses an idempotency key, so a double click or a retry can't create two orders; a failed or cancelled payment
   leaves the order waiting for payment and can be retried with the same or another method. */
(function (App) {
  'use strict';
  const { $, $$, fa, esc, toman, byId, PAL, toEn, icon, state, save, toast, rugOpts, busy, errorBox, normalize, api, store } = App;
  const { PROVINCES } = window.ST;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const open = (...a) => App.open(...a);
  const requireUser = (...a) => App.requireUser(...a);
  const renderCart = (...a) => App.renderCart(...a);

  // pieces of an order the server will confirm
  const COURIER_CITIES = ['تهران', 'کرج'].map(normalize);
  const courierOk = (city) => COURIER_CITIES.includes(normalize(city));
  const PAY_LABEL = { gateway: 'درگاه بانکی', wallet: 'کیف پول', mix: 'کیف پول و درگاه', snapp: 'اسنپ‌پی', digi: 'دی‌جی‌پی' };
  const FULFIL = ['ثبت سفارش', 'آماده‌سازی', 'تحویل به پست', 'تحویل به شما'];

  let co = null;      // this checkout: step, choices, the server quote, the created order
  // One idempotency key per *attempt*, i.e. per account + cart + coupon + delivery + address. Closing checkout after a
  // failed payment and coming back with the same cart reuses the key, so the server hands back the order it already
  // made (still waiting for payment) instead of creating a second one. Any change to the contents starts a new attempt.
  const attempts = {};
  function attemptKey() {
    const sig = JSON.stringify([store.session() && store.session().userId, state.cart, state.coupon, co.ship, co.addr]);
    return attempts[sig] || (attempts[sig] = api.idempotencyKey());
  }
  const clearAttempts = () => Object.keys(attempts).forEach((k) => delete attempts[k]);
  let pending = false;

  function startCheckout(trigger) {
    if (!state.cart.length) { toast('سبد خرید خالی است', 'bag'); return; }
    requireUser(() => {
      co = { step: 0, ship: 'post', pay: 'gateway', addr: null, quote: null, order: null, notice: null };
      renderCheckout(); open('checkout', { returnTo: trigger });
      // the saved address lives on the server; wait for the account if it isn't loaded yet
      (state.accountLoaded ? Promise.resolve() : store.refreshAccount())
        .then(() => { co.addr = state.user && state.user.address; co.step = co.addr ? 2 : 1; renderCheckout(); if (co.step === 2) loadQuote(); })
        .catch((err) => { co.step = -1; co.error = api.message(err); renderCheckout(); });
    }, trigger);
  }

  function loadQuote() {
    // the old total is no longer valid: nothing can be paid until the new quote arrives
    co.quote = null; co.quoteError = null; renderSide(); renderPayButton();
    const ask = co;
    return api.orders.quote(state.cart, { couponCode: state.coupon, shipping: co.ship, city: co.addr && co.addr.city })
      .then((q) => { if (ask !== co) return; co.quote = q; renderSide(); renderPayButton(); })
      .catch((err) => {
        if (ask !== co) return;
        if (err.code === 'INVALID_COUPON') { state.coupon = null; save(); toast('کد تخفیف دیگر معتبر نیست و برداشته شد', 'close'); return loadQuote(); }
        if (err.code === 'PRODUCT_UNAVAILABLE') { co.notice = { kind: 'unavailable', details: err.details }; renderCheckout(); return; }
        co.quoteError = api.message(err); renderSide();
      });
  }

  /* ---------------- rendering ---------------- */
  function shell(body) {
    const steps = co.step >= 1 ? `<ol class="steps" aria-label="مراحل خرید"><li class="${co.step >= 1 ? 'is-on' : ''}"${co.step === 1 ? ' aria-current="step"' : ''}>۱. نشانی</li><li class="${co.step >= 2 ? 'is-on' : ''}"${co.step === 2 ? ' aria-current="step"' : ''}>۲. ارسال</li><li class="${co.step >= 3 ? 'is-on' : ''}"${co.step === 3 ? ' aria-current="step"' : ''}>۳. پرداخت</li></ol>` : '';
    return `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <div class="modal__body"><h2 id="co-h" style="margin-bottom:12px">تکمیل خرید</h2>${steps}<div class="co"><div id="co-main">${body}</div><aside class="co__side" id="co-side" aria-live="polite"></aside></div></div>`;
  }
  function renderSide() {
    const side = $('#co-side'); if (!side) return;
    const items = state.cart.map((i) => { const p = byId[i.id]; return `<div><img alt="" src="${window.Loom.rugURL(rugOpts(p, 34, i.pal))}"><span>${esc(p.title)} ${esc(p.sizes[i.size].label)}، ${esc(PAL[i.pal].name)} × ${fa(i.qty)}</span></div>`; }).join('');
    let sum;
    if (co.step < 2) sum = '<p class="muted">مبلغ نهایی پس از انتخاب روش ارسال محاسبه می‌شود.</p>';
    else if (co.quoteError) sum = '<div id="quote-err"></div>';
    else if (!co.quote) sum = '<div class="loading-line"><span class="spinner spinner--inline" aria-hidden="true"></span>در حال محاسبه مبلغ…</div>';
    else {
      const q = co.quote;
      sum = `<div class="sum"><div><span>کالاها</span><span>${toman(q.subtotal)}</span></div>${q.discount ? `<div class="save"><span>کد تخفیف</span><span>${toman(q.discount)}-</span></div>` : ''}<div><span>ارسال</span><span>${q.shipping ? toman(q.shipping) : co.ship === 'freight' ? 'پس‌کرایه' : 'رایگان'}</span></div><div class="total"><span>جمع</span><span>${toman(q.total)} تومان</span></div></div>
        <p class="points-note">${icon('star')}${fa(q.stars)} ستاره باشگاه</p>`;
    }
    side.innerHTML = `<b>سفارش شما</b><div class="co__items">${items}</div>${sum}`;
    const qe = $('#quote-err', side); if (qe) errorBox(qe, co.quoteError, loadQuote);
  }
  function payable() {
    const t = co.quote ? co.quote.total : 0;
    return co.pay === 'snapp' ? Math.ceil(t / 4 / 1000) * 1000 : co.pay === 'mix' ? Math.max(0, t - state.wallet) : co.pay === 'wallet' ? 0 : t;
  }
  function renderPayButton() {
    const b = $('#co-pay'); if (!b || b.dataset.busy) return;
    b.disabled = !co.quote;
    b.textContent = co.quote ? (co.pay === 'wallet' ? `پرداخت از کیف پول` : `پرداخت ${toman(payable())} تومان`) : 'در حال محاسبه مبلغ…';
  }

  function renderCheckout() {
    const el = $('#checkout');
    el.setAttribute('aria-labelledby', 'co-h');
    if (co.step === 0) { el.innerHTML = shell('<div class="loading-line"><span class="spinner spinner--inline" aria-hidden="true"></span>در حال بارگذاری حساب…</div>'); renderSide(); return; }
    if (co.step === -1) {
      el.innerHTML = shell('<div id="co-err"></div>'); renderSide();
      errorBox($('#co-err'), co.error, () => { co.step = 0; renderCheckout(); store.refreshAccount().then(() => { co.addr = state.user.address; co.step = co.addr ? 2 : 1; renderCheckout(); if (co.step === 2) loadQuote(); }).catch((err) => { co.step = -1; co.error = api.message(err); renderCheckout(); }); });
      return;
    }
    if (co.step === 1) return renderAddress(el);
    if (co.step === 2) return renderShipping(el);
    if (co.step === 3) return renderPayment(el);
    if (co.step === 4) return renderSuccess(el);
  }

  function renderAddress(el) {
    el.innerHTML = shell(`<p class="muted" style="margin:-8px 0 16px">اولین خرید است؛ نشانی را یک بار بنویسید، دفعه بعد آماده است.</p>
      <form class="form-grid" id="co-1" novalidate>
        <label class="field full">نام و نام خانوادگی<input name="name" required autocomplete="name"><small></small></label>
        <label class="field">استان<select name="province" required><option value="">انتخاب کنید</option>${PROVINCES.map((p) => `<option>${esc(p)}</option>`).join('')}</select><small></small></label>
        <label class="field">شهر<input name="city" required autocomplete="address-level2"><small></small></label>
        <label class="field full">نشانی کامل<input name="line" required autocomplete="street-address"><small></small></label>
        <label class="field">کد پستی<input name="postalCode" required inputmode="numeric" class="ltr-input" placeholder="۱۰ رقم بدون خط تیره" autocomplete="postal-code"><small></small></label>
        <label class="field">موبایل<input name="mobile" disabled class="ltr-input"><small></small></label>
        <div class="full" id="co-1-err" hidden></div>
        <div class="full"><button class="btn btn--gold" type="submit">ادامه</button></div>
      </form>`);
    renderSide();
    const f = $('#co-1'), a = co.addr || {};
    // filled through .value, so nothing anyone typed is ever parsed as markup
    f.name.value = a.name || (state.user && state.user.name) || ''; f.province.value = a.province || ''; f.city.value = a.city || ''; f.line.value = a.line || ''; f.postalCode.value = a.postalCode || '';
    f.mobile.value = fa(state.user ? state.user.mobile : '');
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (pending) return;
      let ok = true;
      ['name', 'province', 'city', 'line', 'postalCode'].forEach((k) => {
        const inp = f[k], v = inp.value.trim(); let msg = '';
        if (!v) msg = 'این قسمت را پر کنید.';
        else if (k === 'postalCode' && !/^\d{10}$/.test(toEn(v))) msg = 'کد پستی ۱۰ رقم است.';
        inp.parentElement.querySelector('small').textContent = msg; inp.setAttribute('aria-invalid', !!msg); if (msg) ok = false;
      });
      if (!ok) { $('[aria-invalid=true]', f).focus(); return; }
      const addr = { name: f.name.value.trim(), province: f.province.value, city: f.city.value.trim(), line: f.line.value.trim(), postalCode: toEn(f.postalCode.value.trim()) };
      const btn = $('button[type=submit]', f), err = $('#co-1-err');
      pending = true; busy(btn, true); err.hidden = true;
      api.account.saveAddress(addr)
        .then((r) => { state.user = r.profile; co.addr = r.profile.address; co.step = 2; if (!courierOk(co.addr.city) && co.ship === 'courier') co.ship = 'post'; renderCheckout(); loadQuote(); })
        .catch((x) => { busy(btn, false); errorBox(err, api.message(x), x.retryable ? () => f.requestSubmit() : null); })
        .finally(() => { pending = false; });
    });
  }

  function renderShipping(el) {
    const courier = courierOk(co.addr.city);
    if (!courier && co.ship === 'courier') co.ship = 'post';
    el.innerHTML = shell(`<div id="co-notice" aria-live="assertive"></div><p class="muted" style="margin-bottom:16px">ارسال به: <b id="co-to" style="color:var(--ink)"></b> <button type="button" class="link" id="co-edit">تغییر</button></p>
      <form id="co-2">
        <fieldset class="pay-group"><legend class="sr">روش ارسال</legend>
        <label class="pay-opt"><input type="radio" name="ship" value="post"${co.ship === 'post' ? ' checked' : ''}><b>پست پیشتاز</b><span class="pill">طبق قیمت نهایی</span><small>۲ تا ۴ روز کاری، با کد رهگیری</small></label>
        <label class="pay-opt${courier ? '' : ' is-disabled'}"><input type="radio" name="ship" value="courier"${co.ship === 'courier' ? ' checked' : ''}${courier ? '' : ' disabled'}><b>پیک ویژه</b><span class="pill">${toman(250000)}</span><small>${courier ? 'تحویل فردا در بازه دلخواه' : 'فقط برای تهران و کرج؛ برای نشانی شما در دسترس نیست'}</small></label>
        <label class="pay-opt"><input type="radio" name="ship" value="freight"${co.ship === 'freight' ? ' checked' : ''}><b>باربری</b><span class="pill">پس‌کرایه</span><small>برای فرش‌های ۹ و ۱۲ متری و سفارش‌های چندتایی</small></label>
        </fieldset>
        <div style="margin-top:18px"><button class="btn btn--gold" type="submit">ادامه به پرداخت</button></div>
      </form>`);
    $('#co-to').textContent = `${co.addr.name}، ${co.addr.province}، ${co.addr.city}، ${co.addr.line}`;
    renderSide();
    if (co.notice) renderNotice(co.notice);
    $('#co-edit').addEventListener('click', () => { co.step = 1; renderCheckout(); });
    $$('[name=ship]').forEach((r) => r.addEventListener('change', () => { co.ship = r.value; loadQuote(); }));
    $('#co-2').addEventListener('submit', (e) => { e.preventDefault(); co.step = 3; renderCheckout(); if (!co.quote) loadQuote(); });
  }

  function renderPayment(el) {
    const t = co.quote ? co.quote.total : 0;
    const canWallet = state.wallet >= t && t > 0;
    const n = co.notice;
    el.innerHTML = shell(`<div id="co-notice" aria-live="assertive"></div>
      <form id="co-3" novalidate>
        <fieldset class="pay-group"><legend class="sr">روش پرداخت</legend>
        <label class="pay-opt"><input type="radio" name="pay" value="gateway"${co.pay === 'gateway' ? ' checked' : ''}><b>درگاه مستقیم بانکی</b><span class="pill">همه کارت‌ها</span><small>درگاه شاپرکی (در این نسخه شبیه‌سازی می‌شود)</small></label>
        <label class="pay-opt"><input type="radio" name="pay" value="wallet"${co.pay === 'wallet' ? ' checked' : ''}${canWallet ? '' : ' disabled'}><b>کیف پول</b><span class="pill">${toman(state.wallet)}</span><small>${canWallet ? 'پرداخت کامل از موجودی' : 'موجودی برای پرداخت کامل کافی نیست؛ پرداخت ترکیبی را انتخاب کنید'}</small></label>
        <label class="pay-opt"><input type="radio" name="pay" value="mix"${co.pay === 'mix' ? ' checked' : ''}${state.wallet > 0 ? '' : ' disabled'}><b>ترکیبی: کیف پول + درگاه</b><span class="pill">${state.wallet > 0 ? 'پیشنهادی' : 'موجودی صفر'}</span><small>${state.wallet > 0 ? `${toman(Math.min(state.wallet, t))} از کیف پول، ${toman(Math.max(0, t - state.wallet))} از درگاه` : 'ابتدا کیف پول را شارژ کنید'}</small></label>
        <label class="pay-opt"><input type="radio" name="pay" value="snapp"${co.pay === 'snapp' ? ' checked' : ''}><b>اسنپ‌پی</b><span class="pill">۴ قسط</span><small>قسط اول ${toman(Math.ceil(t / 4 / 1000) * 1000)} تومان امروز، بقیه ماهانه</small></label>
        <label class="pay-opt"><input type="radio" name="pay" value="digi"${co.pay === 'digi' ? ' checked' : ''}><b>دی‌جی‌پی</b><span class="pill">اقساطی</span><small>خرید اقساطی با اعتبار دی‌جی‌پی</small></label>
        </fieldset>
        <div style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--gold" type="submit" id="co-pay"></button><button class="btn btn--ghost" type="button" id="co-back"${co.order ? ' hidden' : ''}>بازگشت</button></div>
        <p class="muted" style="margin-top:10px;font-size:13px">نسخه نمایشی: پرداخت شبیه‌سازی می‌شود و پولی جابه‌جا نمی‌شود.</p>
      </form>`);
    renderSide(); renderPayButton();
    if (n) renderNotice(n);
    $$('[name=pay]').forEach((r) => r.addEventListener('change', () => { co.pay = r.value; renderPayButton(); }));
    $('#co-back').addEventListener('click', () => { co.step = 2; co.notice = null; renderCheckout(); });
    $('#co-3').addEventListener('submit', (e) => { e.preventDefault(); placeAndPay(); });
  }

  // a message above the payment options, with the right way forward for each failure
  function noticeBox(n) {
    const box = $('#co-notice'); if (!box) return;
    box.innerHTML = '';
    const wrap = document.createElement('div'); wrap.className = 'notice notice--' + (n.tone || 'warn'); wrap.setAttribute('role', 'alert');
    const p = document.createElement('p'); p.textContent = n.text; wrap.appendChild(p);
    (n.actions || []).forEach((a) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--small ' + (a.primary ? 'btn--navy' : 'btn--ghost'); b.textContent = a.label; b.addEventListener('click', a.run); wrap.appendChild(b); });
    box.appendChild(wrap);
  }

  function placeAndPay() {
    if (pending || !co.quote) return;
    const btn = $('#co-pay');
    pending = true; busy(btn, true, co.order ? 'در حال اتصال به درگاه…' : 'در حال ثبت سفارش…');
    co.notice = null; renderNotice({ text: co.order ? `در حال اتصال به ${PAY_LABEL[co.pay]} (نمایشی)…` : 'در حال ثبت سفارش…', tone: 'info' });
    const created = co.order ? Promise.resolve(co.order)
      : api.orders.create(state.cart, { address: co.addr, shipping: co.ship, couponCode: state.coupon, expectedTotal: co.quote.total, idempotencyKey: attemptKey() })
        .then((r) => { co.order = r.order; return r.order; });
    created
      .then((order) => api.orders.pay(order.id, co.pay))
      .then((r) => {
        co.order = r.order; co.payment = r.payment;
        if (r.wallet) state.wallet = r.wallet.balance;
        if (typeof r.stars === 'number') state.stars = r.stars;
        state.cart = []; state.coupon = null; save();
        co.step = 4; pending = false; renderCheckout();
        clearAttempts();
        // the success screen already shows the server's answer; a failed refresh only means the dashboard loads it later
        store.refreshAccount().catch((err) => console.warn('[checkout] account refresh after payment failed:', err.message));
      })
      .catch((err) => { pending = false; busy(btn, false); handleFailure(err); });
  }

  function handleFailure(err) {
    const retry = { label: 'تلاش دوباره', primary: true, run: placeAndPay };
    switch (err.code) {
      case 'PRICE_CHANGED':
        co.quote = err.details.quote;   // the server's new price; the next attempt confirms it
        co.notice = { text: `قیمت یک یا چند کالا تغییر کرده است. مبلغ جدید: ${toman(co.quote.total)} تومان.`, actions: [{ label: 'ادامه با مبلغ جدید', primary: true, run: placeAndPay }] };
        break;
      case 'PRODUCT_UNAVAILABLE':
        co.notice = { kind: 'unavailable', details: err.details };
        break;
      case 'PAYMENT_FAILED':
      case 'PAYMENT_CANCELLED':
        if (err.details && err.details.order) co.order = err.details.order;
        co.notice = { text: api.message(err) + ` سفارش ${co.order ? co.order.id : ''} ثبت شده و منتظر پرداخت است.`, actions: [retry] };
        break;
      case 'INSUFFICIENT_WALLET':
        co.notice = { text: api.message(err) + ' روش دیگری را انتخاب کنید.' };
        break;
      case 'INVALID_COUPON':
        state.coupon = null; save(); co.notice = { text: 'کد تخفیف دیگر معتبر نیست و برداشته شد. مبلغ دوباره محاسبه شد.' }; loadQuote();
        break;
      case 'VALIDATION':
        co.notice = { text: api.message(err), actions: [{ label: 'بازگشت به ارسال', run: () => { co.step = 2; co.notice = null; renderCheckout(); } }] };
        break;
      default:   // ORDER_FAILED, NETWORK, SERVER_ERROR: same idempotency key, so retrying can't double the order
        co.notice = { text: api.message(err), actions: err.retryable ? [retry] : [] };
    }
    renderCheckout();
  }
  // "unavailable" needs the cart, so it's built here
  const baseNotice = noticeBox;
  function renderUnavailable(n) {
    const p = byId[n.details && n.details.productId];
    const line = p ? `${p.title} (${p.sizes[n.details.size] ? p.sizes[n.details.size].label : ''})` : 'یکی از کالاها';
    baseNotice({ text: `${line} دیگر موجود نیست.`, actions: [{ label: 'حذف از سبد و ادامه', primary: true, run: () => {
      state.cart = state.cart.filter((i) => !(i.id === n.details.productId && i.size === n.details.size)); save();
      co.notice = null;   // the cart changed, so attemptKey() gives a new attempt
      if (!state.cart.length) { close('checkout'); toast('سبد خالی شد', 'bag'); return; }
      renderCheckout(); loadQuote();
    } }] });
  }
  function renderNotice(n) { if (n.kind === 'unavailable') renderUnavailable(n); else noticeBox(n); }

  function renderSuccess(el) {
    const o = co.order, pay = co.payment || {};
    const step = o.fulfilment || 1;
    el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <div class="success" role="status"><div class="success__mark">${icon('check')}</div><h2 id="co-h">سفارش ثبت شد</h2>
      <p class="muted">شماره سفارش <b id="co-id" style="color:var(--ink)"></b>. ${pay.method ? `پرداخت با ${esc(PAY_LABEL[pay.method] || pay.method)}` : ''}${pay.walletUsed ? `، ${toman(pay.walletUsed)} تومان از کیف پول` : ''}.</p>
      <p class="muted" style="font-size:13px">نسخه نمایشی: پیامکی ارسال نمی‌شود و وضعیت سفارش شبیه‌سازی است.</p>
      <p class="points-note">${icon('star')}${fa(o.stars)} ستاره به باشگاه شما اضافه شد</p>
      <ol class="track">${FULFIL.map((l, i) => `<li class="${i < step ? 'is-done' : ''}">${l}</li>`).join('')}</ol>
      <div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn--navy" type="button" data-open="account" data-tab="orders">پیگیری سفارش</button><button class="btn btn--ghost" type="button" data-close>ادامه خرید</button></div></div>`;
    $('#co-id').textContent = o.id;
    $('[data-open=account]', el).addEventListener('click', () => close('checkout'));
    if (App.isOpen('cart')) renderCart();
  }

  Object.assign(App, { startCheckout, courierOk });
})(window.App);
