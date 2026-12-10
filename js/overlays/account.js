/* Account: dashboard, orders with tracking, wallet top-up, club level, gift cards, returns. */
(function (App) {
  'use strict';
  const { $, $$, fa, toman, byId, toEn, icon, state, save, toast } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const normMobile = (...a) => App.normMobile(...a);
  const open = (...a) => App.open(...a);
  const renderWish = (...a) => App.renderWish(...a);

  function tierOf(st) { return st >= 800 ? { n: 'ستاره طلایی', next: null, from: 800 } : st >= 200 ? { n: 'پروین', next: 800, nn: 'ستاره طلایی', from: 200 } : { n: 'سهیل', next: 200, nn: 'پروین', from: 0 }; }
  function orderStatus(o) { const mins = (Date.now() - o.d) / 60000; return Math.min(4, o.status + Math.floor(mins / 2)); }
  function trackHTML(o) { const s = orderStatus(o); return `<ol class="track">${['ثبت سفارش', 'آماده‌سازی', 'تحویل به پست', 'تحویل به شما'].map((l, i) => `<li class="${i < s ? 'is-done' : ''}">${l}</li>`).join('')}</ol>`; }
  function renderAccount(tab) {
    const el = $('#account');
    const tier = tierOf(state.stars);
    const tabs = [['home', 'پیشخوان', 'home'], ['orders', 'سفارش‌ها', 'truck'], ['wallet', 'کیف پول', 'wallet'], ['club', 'باشگاه', 'star'], ['gift', 'کارت هدیه', 'gift'], ['returns', 'مرجوعی', 'return']];
    const date = (d) => new Date(d).toLocaleDateString('fa-IR');
    let main = '';
    if (tab === 'home') {
      const inTransit = state.orders.filter((o) => orderStatus(o) < 4).length;
      main = `<h2>سلام${state.user.name ? '، ' + state.user.name.split(' ')[0] : ''}</h2>
        <div class="kpis"><div class="kpi"><small>سفارش در راه</small><b>${fa(inTransit)}</b></div><div class="kpi"><small>موجودی کیف پول</small><b>${toman(state.wallet)}</b></div><div class="kpi"><small>ستاره‌های باشگاه</small><b>${fa(state.stars)}</b></div></div>
        <div class="kpi"><small>سطح شما: <b style="font:inherit;color:var(--gold-ink)">${tier.n}</b></small>${tier.next ? `<div class="progress" style="margin:10px 0 6px"><i style="width:${Math.min(100, (state.stars - tier.from) / (tier.next - tier.from) * 100)}%"></i></div><small>${fa(tier.next - state.stars)} ستاره تا ${tier.nn}</small>` : '<small>بالاترین سطح باشگاه</small>'}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--ghost btn--small" type="button" data-t="wallet">افزایش موجودی</button><button class="btn btn--ghost btn--small" type="button" id="acc-wish">علاقه‌مندی‌ها (${fa(state.wish.length)})</button><button class="btn btn--ghost btn--small" type="button" id="acc-out">خروج از حساب</button></div>`;
    } else if (tab === 'orders') {
      main = `<h2>سفارش‌ها</h2>` + (state.orders.length ? state.orders.map((o) => `<div class="order"><div class="order__top"><b>${o.id}</b><span>${date(o.d)}</span><span>${toman(o.total)} تومان، ${o.pay}</span></div><small style="color:var(--ink-2)">${o.items.map((i) => byId[i.id].title + ' ' + byId[i.id].sizes[i.size].label).join('، ')}</small>${trackHTML(o)}</div>`).join('') : `<div class="empty-state">${icon('truck')}<p>هنوز سفارشی ثبت نکرده‌اید.</p></div>`);
    } else if (tab === 'wallet') {
      main = `<h2>کیف پول</h2><div class="wallet-card" style="color:var(--paper)"><div class="wallet-card__top"><svg class="wallet-card__logo"><use href="#i-logo"/></svg><span>کیف پول ستاره طلایی</span></div><p class="wallet-card__label">موجودی</p><p class="wallet-card__amount">${toman(state.wallet)} <small>تومان</small></p></div>
        <div><p class="pd__label">افزایش موجودی</p><div class="amounts">${[500000, 1000000, 2000000, 5000000].map((a) => `<button class="btn btn--ghost btn--small" type="button" data-topup="${a}">${toman(a)}</button>`).join('')}</div></div>
        <div><p class="pd__label">تراکنش‌ها</p>${state.tx.length ? state.tx.map((x) => `<div class="tx"><span>${x.t}<br><small style="color:var(--ink-3)">${date(x.d)}</small></span><span class="${x.a > 0 ? 'plus' : 'minus'}">${x.a > 0 ? '+' : '-'}${toman(Math.abs(x.a))}</span></div>`).join('') : '<p style="color:var(--ink-2)">تراکنشی نیست.</p>'}</div>`;
    } else if (tab === 'club') {
      main = `<h2>باشگاه ستاره طلایی</h2><div class="kpi"><small>سطح فعلی</small><b style="color:var(--gold-ink)">${tier.n}</b>${tier.next ? `<div class="progress" style="margin:10px 0 6px"><i style="width:${Math.min(100, (state.stars - tier.from) / (tier.next - tier.from) * 100)}%"></i></div><small>${fa(state.stars)} از ${fa(tier.next)} ستاره تا ${tier.nn}</small>` : ''}</div>
        <p style="color:var(--ink-2)">هر صد هزار تومان خرید یک ستاره است. ستاره‌ها منقضی نمی‌شوند و با هر سطح، مزایای تازه باز می‌شود.</p>
        <div class="kpi"><small>کد تخفیف تولد</small><b style="font-size:22px">تاریخ تولدتان را در پروفایل ثبت کنید تا هر سال یک کد اختصاصی بگیرید.</b></div>`;
    } else if (tab === 'gift') {
      main = `<h2>کارت هدیه</h2><p style="color:var(--ink-2)">مبلغ را انتخاب کنید و شماره گیرنده را بنویسید؛ کد کارت برایش پیامک می‌شود و می‌تواند به کیف پولش اضافه کند.</p>
        <form id="gift-form" style="display:grid;gap:12px;max-width:420px"><div class="amounts">${[500000, 1000000, 3000000, 5000000].map((a, i) => `<label class="btn btn--ghost btn--small"><input type="radio" name="ga" value="${a}"${i === 1 ? ' checked' : ''} style="accent-color:var(--navy)"> ${toman(a)}</label>`).join('')}</div>
        <input required inputmode="numeric" placeholder="موبایل گیرنده" class="ltr-input" aria-label="موبایل گیرنده"><button class="btn btn--navy" type="submit">پرداخت و ارسال کارت</button></form>
        <form id="redeem-form" style="display:flex;gap:8px;max-width:420px"><input placeholder="کد کارت هدیه، مثلاً GIFT-2025" class="ltr-input" aria-label="کد کارت هدیه"><button class="btn btn--ghost" type="submit">ثبت کد</button></form>`;
    } else if (tab === 'returns') {
      const done = state.orders.filter((o) => !o.returned);
      main = `<h2>مرجوعی</h2><p style="color:var(--ink-2)">تا هفت روز بعد از تحویل می‌توانید فرش را پس بفرستید. مبلغ همان لحظه به کیف پول برمی‌گردد.</p>` +
        (done.length ? done.map((o) => `<div class="order"><div class="order__top"><b>${o.id}</b><span>${toman(o.total)} تومان</span></div><button class="btn btn--ghost btn--small" type="button" data-ret="${o.id}" style="justify-self:start">درخواست بازگشت و استرداد به کیف پول</button></div>`).join('') : `<div class="empty-state">${icon('return')}<p>سفارشی برای بازگشت ندارید.</p></div>`);
    }
    el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <div class="acc"><nav class="acc__nav"><div class="who"><b>${state.user.name || 'حساب من'}</b><small>${fa(state.user.mobile)}</small></div>${tabs.map((x) => `<button type="button" data-t="${x[0]}" class="${x[0] === tab ? 'is-on' : ''}">${icon(x[2])}${x[1]}</button>`).join('')}</nav><div class="acc__main">${main}</div></div>`;
    $$('[data-t]', el).forEach((b) => b.addEventListener('click', () => renderAccount(b.dataset.t)));
    $$('[data-topup]', el).forEach((b) => b.addEventListener('click', () => {
      const a = +b.dataset.topup; b.innerHTML = '<span class="spinner" style="width:18px;height:18px;border-width:2px"></span>';
      setTimeout(() => { state.wallet += a; state.tx.unshift({ t: 'افزایش موجودی از درگاه', a, d: Date.now() }); save(); renderAccount('wallet'); toast(`${toman(a)} تومان به کیف پول اضافه شد`, 'wallet'); }, 900);
    }));
    $$('[data-ret]', el).forEach((b) => b.addEventListener('click', () => {
      const o = state.orders.find((x) => x.id === b.dataset.ret); o.returned = true;
      state.wallet += o.total; state.tx.unshift({ t: `بازگشت وجه سفارش ${o.id}`, a: o.total, d: Date.now() }); save(); renderAccount('wallet'); toast('مبلغ سفارش به کیف پول برگشت', 'return');
    }));
    const gf = $('#gift-form', el);
    if (gf) gf.addEventListener('submit', (e) => {
      e.preventDefault(); const m = normMobile($('input[inputmode]', gf).value);
      if (!/^09\d{9}$/.test(m)) { toast('شماره گیرنده درست نیست', 'close'); return; }
      const a = +gf.ga.value; toast(`کارت هدیه ${toman(a)} تومانی برای ${fa(m)} ارسال شد (نمایشی)`, 'gift');
    });
    const rf = $('#redeem-form', el);
    if (rf) rf.addEventListener('submit', (e) => {
      e.preventDefault(); const v = toEn($('input', rf).value.trim()).toUpperCase();
      if (/^GIFT-\d{4}$/.test(v)) { state.wallet += 500000; state.tx.unshift({ t: `کارت هدیه ${v}`, a: 500000, d: Date.now() }); save(); renderAccount('wallet'); toast('۵۰۰ هزار تومان به کیف پول اضافه شد', 'gift'); }
      else toast('کد کارت هدیه پیدا نشد', 'close');
    });
    const out = $('#acc-out', el); if (out) out.addEventListener('click', () => { state.user = null; save(); close('account'); toast('از حساب خارج شدید', 'user'); });
    const aw = $('#acc-wish', el); if (aw) aw.addEventListener('click', () => { close('account'); renderWish(); open('wish'); });
  }

  Object.assign(App, { orderStatus, renderAccount, tierOf, trackHTML });
})(window.App);
