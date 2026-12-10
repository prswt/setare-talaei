/* Account: dashboard, orders with tracking, wallet top-up, club level, gift cards, returns.
   Every number here (balance, stars, order status, transactions) comes from the server through App.api;
   the page only shows it. Each action has its own loading, error and retry state. */
(function (App) {
  'use strict';
  const { $, $$, fa, esc, toman, toEn, icon, state, toast, busy, errorBox, normMobile, isMobile, api, store } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const open = (...a) => App.open(...a);
  const renderWish = (...a) => App.renderWish(...a);

  const FULFIL = ['ثبت سفارش', 'آماده‌سازی', 'تحویل به پست', 'تحویل به شما'];
  const STATUS = { awaiting_payment: 'منتظر پرداخت', paid: 'پرداخت‌شده', cancelled: 'لغو شده', returned: 'بازگشت داده شد' };
  const PAY_LABEL = { gateway: 'درگاه بانکی', wallet: 'کیف پول', mix: 'کیف پول و درگاه', snapp: 'اسنپ‌پی', digi: 'دی‌جی‌پی' };

  function tierOf(st) { return st >= 800 ? { n: 'ستاره طلایی', next: null, from: 800 } : st >= 200 ? { n: 'پروین', next: 800, nn: 'ستاره طلایی', from: 200 } : { n: 'سهیل', next: 200, nn: 'پروین', from: 0 }; }
  // the step comes from the server (order.fulfilment); the page never works it out
  const orderStatus = (o) => o.fulfilment || 0;
  function trackHTML(o) { const s = orderStatus(o); return `<ol class="track">${FULFIL.map((l, i) => `<li class="${i < s ? 'is-done' : ''}">${l}</li>`).join('')}</ol>`; }
  const date = (d) => new Date(d).toLocaleDateString('fa-IR');

  let current = 'home';
  let pending = false;

  function renderAccount(tab) {
    current = tab || current || 'home';
    const el = $('#account');
    if (!state.user) { close('account'); return; }
    const tabs = [['home', 'پیشخوان', 'home'], ['orders', 'سفارش‌ها', 'truck'], ['wallet', 'کیف پول', 'wallet'], ['club', 'باشگاه', 'star'], ['gift', 'کارت هدیه', 'gift'], ['returns', 'مرجوعی', 'return']];
    el.setAttribute('aria-labelledby', 'acc-who');
    el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <div class="acc"><nav class="acc__nav" aria-label="بخش‌های حساب"><div class="who"><b id="acc-who"></b><small id="acc-mobile"></small></div>${tabs.map((x) => `<button type="button" data-t="${x[0]}" class="${x[0] === current ? 'is-on' : ''}"${x[0] === current ? ' aria-current="page"' : ''}>${icon(x[2])}${x[1]}</button>`).join('')}</nav><div class="acc__main" id="acc-main"></div></div>`;
    $('#acc-who').textContent = state.user.name || 'حساب من';
    $('#acc-mobile').textContent = fa(state.user.mobile || '');
    $$('[data-t]', el).forEach((b) => b.addEventListener('click', () => { renderAccount(b.dataset.t); const n = $(`[data-t=${b.dataset.t}]`, el); if (n) n.focus(); }));
    const main = $('#acc-main');
    if (!state.accountLoaded) {
      main.innerHTML = '<div class="loading-line"><span class="spinner spinner--inline" aria-hidden="true"></span>در حال بارگذاری حساب…</div>';
      store.refreshAccount().then(() => { if (App.isOpen('account')) renderAccount(); })
        .catch((err) => { main.innerHTML = '<div id="acc-err"></div>'; errorBox($('#acc-err'), api.message(err), () => renderAccount()); });
      return;
    }
    ({ home, orders, wallet, club, gift, returns })[current](main);
  }

  function home(main) {
    const tier = tierOf(state.stars);
    const inTransit = state.orders.filter((o) => o.status === 'paid' && o.fulfilment < 4).length;
    main.innerHTML = `<h2 id="acc-hi"></h2>
      <div class="kpis"><div class="kpi"><small>سفارش در راه</small><b>${fa(inTransit)}</b></div><div class="kpi"><small>موجودی کیف پول</small><b>${toman(state.wallet)}</b></div><div class="kpi"><small>ستاره‌های باشگاه</small><b>${fa(state.stars)}</b></div></div>
      <div class="kpi"><small>سطح شما: <b style="font:inherit;color:var(--gold-ink)">${tier.n}</b></small>${tier.next ? `<div class="progress" style="margin:10px 0 6px"><i style="width:${Math.min(100, (state.stars - tier.from) / (tier.next - tier.from) * 100)}%"></i></div><small>${fa(tier.next - state.stars)} ستاره تا ${tier.nn}</small>` : '<small>بالاترین سطح باشگاه</small>'}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--ghost btn--small" type="button" data-go-tab="wallet">افزایش موجودی</button><button class="btn btn--ghost btn--small" type="button" id="acc-wish">علاقه‌مندی‌ها (${fa(state.wish.length)})</button><button class="btn btn--ghost btn--small" type="button" id="acc-out">خروج از حساب</button></div>`;
    $('#acc-hi').textContent = 'سلام' + (state.user.name ? '، ' + state.user.name.split(' ')[0] : '');
    $('[data-go-tab]', main).addEventListener('click', () => renderAccount('wallet'));
    $('#acc-wish').addEventListener('click', () => { close('account'); renderWish(); open('wish'); });
    $('#acc-out').addEventListener('click', (e) => {
      const b = e.currentTarget; if (b.disabled) return;
      busy(b, true);
      store.signOut().then(() => { current = 'home'; close('account'); toast('از حساب خارج شدید', 'user'); });
    });
  }

  function orderCard(o, extra) {
    const items = o.items.map((i) => `${i.title} ${i.label}${i.qty > 1 ? ' × ' + fa(i.qty) : ''}`).join('، ');
    const pay = o.payment && o.payment.method ? `، ${PAY_LABEL[o.payment.method] || ''}` : '';
    return `<div class="order"><div class="order__top"><b>${esc(o.id)}</b><span>${date(o.createdAt)}</span><span>${toman(o.total)} تومان${esc(pay)}</span><span class="pill">${STATUS[o.status] || ''}</span></div>
      <small style="color:var(--ink-2)">${esc(items)}</small>${o.status === 'paid' || o.status === 'returned' ? trackHTML(o) : ''}${extra || ''}</div>`;
  }
  function orders(main) {
    main.innerHTML = `<h2>سفارش‌ها</h2>` + (state.orders.length ? state.orders.map((o) => orderCard(o, o.status === 'awaiting_payment' ? '<p class="muted" style="font-size:13px">پرداخت این سفارش انجام نشده است. از سبد خرید دوباره اقدام کنید.</p>' : '')).join('') : `<div class="empty-state">${icon('truck')}<p>هنوز سفارشی ثبت نکرده‌اید.</p></div>`) +
      '<p class="muted" style="font-size:13px">نسخه نمایشی: وضعیت ارسال شبیه‌سازی است و هر دو دقیقه یک مرحله جلو می‌رود.</p>';
  }

  function wallet(main) {
    main.innerHTML = `<h2>کیف پول</h2><div class="wallet-card" style="color:var(--paper)"><div class="wallet-card__top"><svg class="wallet-card__logo" aria-hidden="true"><use href="#i-logo"/></svg><span>کیف پول ستاره طلایی</span></div><p class="wallet-card__label">موجودی</p><p class="wallet-card__amount">${toman(state.wallet)} <small>تومان</small></p></div>
      <div><p class="pd__label">افزایش موجودی <small class="muted">(نمایشی، پولی جابه‌جا نمی‌شود)</small></p><div class="amounts">${[500000, 1000000, 2000000, 5000000].map((a) => `<button class="btn btn--ghost btn--small" type="button" data-topup="${a}">${toman(a)}</button>`).join('')}</div><div id="topup-err" hidden></div></div>
      <div><p class="pd__label">تراکنش‌ها</p><div id="tx-list"></div></div>`;
    const list = $('#tx-list');
    if (!state.tx.length) list.innerHTML = '<p style="color:var(--ink-2)">تراکنشی نیست.</p>';
    state.tx.forEach((x) => {
      const row = document.createElement('div'); row.className = 'tx';
      row.innerHTML = `<span><span class="tx__l"></span><br><small style="color:var(--ink-3)">${date(x.at)}</small></span><span class="${x.amount > 0 ? 'plus' : 'minus'}">${x.amount > 0 ? '+' : '-'}${toman(Math.abs(x.amount))}</span>`;
      $('.tx__l', row).textContent = x.label;
      list.appendChild(row);
    });
    $$('[data-topup]', main).forEach((b) => b.addEventListener('click', () => topUp(+b.dataset.topup, b, api.idempotencyKey())));
  }
  function topUp(amount, btn, key) {
    if (pending) return;
    const err = $('#topup-err');
    pending = true; busy(btn, true); err.hidden = true;
    api.account.topUp(amount, key)
      .then((r) => { state.wallet = r.wallet.balance; state.tx.unshift(r.transaction); renderAccount('wallet'); toast(`${toman(amount)} تومان به کیف پول اضافه شد (نمایشی)`, 'wallet'); })
      .catch((x) => { busy(btn, false); errorBox(err, api.message(x), (x.retryable || x.code === 'PAYMENT_FAILED' || x.code === 'PAYMENT_CANCELLED') ? () => topUp(amount, btn, x.retryable ? key : api.idempotencyKey()) : null); })
      .finally(() => { pending = false; });
  }

  function club(main) {
    const tier = tierOf(state.stars);
    main.innerHTML = `<h2>باشگاه ستاره طلایی</h2><div class="kpi"><small>سطح فعلی</small><b style="color:var(--gold-ink)">${tier.n}</b>${tier.next ? `<div class="progress" style="margin:10px 0 6px"><i style="width:${Math.min(100, (state.stars - tier.from) / (tier.next - tier.from) * 100)}%"></i></div><small>${fa(state.stars)} از ${fa(tier.next)} ستاره تا ${tier.nn}</small>` : ''}</div>
      <p style="color:var(--ink-2)">هر صد هزار تومان خرید یک ستاره است. ستاره‌ها منقضی نمی‌شوند و با هر سطح، مزایای تازه باز می‌شود.</p>`;
  }

  function gift(main) {
    main.innerHTML = `<h2>کارت هدیه</h2><p style="color:var(--ink-2)">مبلغ را انتخاب کنید و شماره گیرنده را بنویسید. <span class="muted">در این نسخه نمایشی پیامکی ارسال نمی‌شود و پولی کم نمی‌شود.</span></p>
      <form id="gift-form" style="display:grid;gap:12px;max-width:420px" novalidate><fieldset class="amounts" style="border:0;padding:0;margin:0"><legend class="sr">مبلغ کارت</legend>${[500000, 1000000, 3000000, 5000000].map((a, i) => `<label class="btn btn--ghost btn--small"><input type="radio" name="ga" value="${a}"${i === 1 ? ' checked' : ''} style="accent-color:var(--navy)"> ${toman(a)}</label>`).join('')}</fieldset>
      <input required inputmode="numeric" placeholder="موبایل گیرنده" class="ltr-input" aria-label="موبایل گیرنده" name="to"><div id="gift-err" hidden></div><button class="btn btn--navy" type="submit">پرداخت و ارسال کارت</button></form>
      <form id="redeem-form" style="display:grid;gap:8px;max-width:420px" novalidate><div style="display:flex;gap:8px"><input placeholder="کد کارت هدیه، مثلاً GIFT-2025" class="ltr-input" aria-label="کد کارت هدیه" name="code"><button class="btn btn--ghost" type="submit">ثبت کد</button></div><div id="redeem-err" hidden></div></form>`;
    const gf = $('#gift-form'), rf = $('#redeem-form');
    gf.addEventListener('submit', (e) => {
      e.preventDefault();
      if (pending) return;
      const m = normMobile(gf.to.value), err = $('#gift-err'), btn = $('button[type=submit]', gf);
      if (!isMobile(m)) { errorBox(err, 'شماره گیرنده باید ۱۱ رقم باشد و با ۰۹ شروع شود.'); gf.to.focus(); return; }
      const a = +gf.ga.value;
      pending = true; busy(btn, true); err.hidden = true;
      api.account.sendGift(a, m)
        .then(() => { busy(btn, false); gf.to.value = ''; toast(`کارت هدیه ${toman(a)} تومانی برای ${fa(m)} ثبت شد (نمایشی)`, 'gift'); })
        .catch((x) => { busy(btn, false); errorBox(err, api.message(x), x.retryable ? () => gf.requestSubmit() : null); })
        .finally(() => { pending = false; });
    });
    rf.addEventListener('submit', (e) => {
      e.preventDefault();
      if (pending) return;
      const v = toEn(rf.code.value.trim()).toUpperCase(), err = $('#redeem-err'), btn = $('button[type=submit]', rf);
      if (!v) { errorBox(err, 'کد کارت را بنویسید.'); return; }
      pending = true; busy(btn, true); err.hidden = true;
      api.account.redeemGift(v)
        .then((r) => { state.wallet = r.wallet.balance; state.tx.unshift(r.transaction); renderAccount('wallet'); toast(`${toman(r.transaction.amount)} تومان به کیف پول اضافه شد`, 'gift'); })
        .catch((x) => { busy(btn, false); errorBox(err, api.message(x), x.retryable ? () => rf.requestSubmit() : null); })
        .finally(() => { pending = false; });
    });
  }

  function returns(main) {
    const paid = state.orders.filter((o) => o.status === 'paid');
    main.innerHTML = `<h2>مرجوعی</h2><p style="color:var(--ink-2)">تا هفت روز بعد از تحویل می‌توانید فرش را پس بفرستید. پس از تأیید، مبلغ به کیف پول برمی‌گردد. <span class="muted">(در نسخه نمایشی تأیید فوری است.)</span></p>` +
      (paid.length ? paid.map((o) => orderCard(o, `<button class="btn btn--ghost btn--small" type="button" data-ret="${esc(o.id)}" style="justify-self:start">درخواست بازگشت و استرداد به کیف پول</button><div data-ret-err hidden></div>`)).join('') : `<div class="empty-state">${icon('return')}<p>سفارشی برای بازگشت ندارید.</p></div>`);
    $$('[data-ret]', main).forEach((b) => b.addEventListener('click', () => {
      if (pending) return;
      const err = b.parentElement.querySelector('[data-ret-err]');
      pending = true; busy(b, true); err.hidden = true;
      api.orders.requestReturn(b.dataset.ret)
        .then((r) => {
          const i = state.orders.findIndex((o) => o.id === r.order.id); if (i >= 0) state.orders[i] = r.order;
          state.wallet = r.wallet.balance; state.tx.unshift(r.transaction);
          renderAccount('wallet'); toast('مبلغ سفارش به کیف پول برگشت', 'return');
        })
        .catch((x) => { busy(b, false); errorBox(err, api.message(x), x.retryable ? () => b.click() : null); })
        .finally(() => { pending = false; });
    }));
  }

  Object.assign(App, { orderStatus, renderAccount, tierOf, trackHTML });
  App.init('account', () => {
    // account data arrived or changed hands: refresh the open dashboard; signed out: close it
    App.on('account', () => { if (!App.isOpen('account')) return; if (!state.user) close('account'); else renderAccount(); });
  });
})(window.App);
