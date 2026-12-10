/* Checkout: address, delivery, payment (gateway, wallet, split, instalments) and the order confirmation. */
(function (App) {
  'use strict';
  const { $, $$, fa, toman, byId, toEn, icon, state, save, toast, rugOpts } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const open = (...a) => App.open(...a);
  const requireUser = (...a) => App.requireUser(...a);
  const totals = (...a) => App.totals(...a);

  let co = null;
  function startCheckout() {
    if (!state.cart.length) { toast('سبد خرید خالی است', 'bag'); return; }
    requireUser(() => {
      co = { step: state.user.address ? 2 : 1, ship: 'post', pay: 'gateway', useWallet: false, addr: state.user.address || { name: state.user.name || '', prov: '', city: '', line: '', post: '' } };
      renderCheckout(); open('checkout');
    });
  }
  function shipCost(t) { return co.ship === 'courier' ? 250000 : co.ship === 'freight' ? 0 : t.ship; }
  function renderCheckout() {
    const el = $('#checkout');
    const t = totals();
    const ship = shipCost(t);
    const total = t.total - t.ship + ship;
    const side = `<aside class="co__side"><b>سفارش شما</b><div class="co__items">${state.cart.map((i) => { const p = byId[i.id]; return `<div><img alt="" src="${window.Loom.rugURL(rugOpts(p, 34, i.pal))}"><span>${p.title} ${p.sizes[i.size].label} × ${fa(i.qty)}</span></div>`; }).join('')}</div>
      <div class="sum"><div><span>کالاها</span><span>${toman(t.sub)}</span></div>${t.coupon ? `<div class="save"><span>کد تخفیف</span><span>${toman(t.coupon)}-</span></div>` : ''}<div><span>ارسال</span><span>${ship ? toman(ship) : 'رایگان'}</span></div><div class="total"><span>جمع</span><span>${toman(total)} تومان</span></div></div>
      <p class="points-note">${icon('star')}${fa(t.stars)} ستاره باشگاه</p></aside>`;
    const steps = `<ol class="steps"><li class="${co.step >= 1 ? 'is-on' : ''}">۱. نشانی</li><li class="${co.step >= 2 ? 'is-on' : ''}">۲. ارسال</li><li class="${co.step >= 3 ? 'is-on' : ''}">۳. پرداخت</li></ol>`;
    let body = '';
    if (co.step === 1) {
      const a = co.addr;
      body = `<p style="color:var(--ink-2);margin:-8px 0 16px;font-size:14px">اولین خرید است؛ نشانی را یک بار بنویسید، دفعه بعد آماده است.</p>
        <form class="form-grid" id="co-1" novalidate>
          <label class="field full">نام و نام خانوادگی<input name="name" required value="${a.name}" autocomplete="name"><small></small></label>
          <label class="field">استان<select name="prov" required><option value="">انتخاب کنید</option>${window.ST.PROVINCES.map((p) => `<option${a.prov === p ? ' selected' : ''}>${p}</option>`).join('')}</select><small></small></label>
          <label class="field">شهر<input name="city" required value="${a.city}"><small></small></label>
          <label class="field full">نشانی کامل<input name="line" required value="${a.line}" autocomplete="street-address"><small></small></label>
          <label class="field">کد پستی<input name="post" required inputmode="numeric" value="${a.post}" class="ltr-input" placeholder="۱۰ رقم بدون خط تیره"><small></small></label>
          <label class="field">موبایل<input value="${fa(state.user.mobile)}" disabled class="ltr-input"><small></small></label>
          <div class="full"><button class="btn btn--gold" type="submit">ادامه</button></div>
        </form>`;
    } else if (co.step === 2) {
      const a = co.addr;
      body = `<p style="font-size:14px;color:var(--ink-2);margin-bottom:16px">ارسال به: <b style="color:var(--ink)">${a.name}</b>، ${a.prov}، ${a.city}، ${a.line} <button type="button" class="link" id="co-edit">تغییر</button></p>
        <form id="co-2">
          <label class="pay-opt"><input type="radio" name="ship" value="post"${co.ship === 'post' ? ' checked' : ''}><b>پست پیشتاز</b><span class="pill">${t.ship ? toman(t.ship) : 'رایگان'}</span><small>۲ تا ۴ روز کاری، با کد رهگیری پیامکی</small></label>
          <label class="pay-opt"><input type="radio" name="ship" value="courier"${co.ship === 'courier' ? ' checked' : ''}><b>پیک ویژه</b><span class="pill">${toman(250000)}</span><small>فقط تهران و کرج؛ تحویل فردا در بازه دلخواه</small></label>
          <label class="pay-opt"><input type="radio" name="ship" value="freight"${co.ship === 'freight' ? ' checked' : ''}><b>باربری</b><span class="pill">پس‌کرایه</span><small>برای فرش‌های ۹ و ۱۲ متری و سفارش‌های چندتایی</small></label>
          <div style="margin-top:18px"><button class="btn btn--gold" type="submit">ادامه به پرداخت</button></div>
        </form>`;
    } else if (co.step === 3) {
      const canWallet = state.wallet >= total;
      body = `<form id="co-3">
          <label class="pay-opt"><input type="radio" name="pay" value="gateway"${co.pay === 'gateway' ? ' checked' : ''}><b>درگاه مستقیم بانکی</b><span class="pill">همه کارت‌ها</span><small>درگاه شاپرکی ستاره طلایی</small></label>
          <label class="pay-opt"><input type="radio" name="pay" value="wallet"${co.pay === 'wallet' ? ' checked' : ''}${canWallet ? '' : ' disabled'}><b>کیف پول</b><span class="pill">${toman(state.wallet)}</span><small>${canWallet ? 'پرداخت کامل از موجودی' : 'موجودی برای پرداخت کامل کافی نیست؛ پرداخت ترکیبی را انتخاب کنید'}</small></label>
          <label class="pay-opt"><input type="radio" name="pay" value="mix"${co.pay === 'mix' ? ' checked' : ''}${state.wallet > 0 ? '' : ' disabled'}><b>ترکیبی: کیف پول + درگاه</b><span class="pill">${state.wallet > 0 ? 'پیشنهادی' : 'موجودی صفر'}</span><small>${state.wallet > 0 ? `${toman(Math.min(state.wallet, total))} از کیف پول، ${toman(Math.max(0, total - state.wallet))} از درگاه` : 'ابتدا کیف پول را شارژ کنید'}</small></label>
          <label class="pay-opt"><input type="radio" name="pay" value="snapp"${co.pay === 'snapp' ? ' checked' : ''}><b>اسنپ‌پی</b><span class="pill">۴ قسط</span><small>قسط اول ${toman(Math.ceil(total / 4 / 1000) * 1000)} تومان امروز، بقیه ماهانه</small></label>
          <label class="pay-opt"><input type="radio" name="pay" value="digi"${co.pay === 'digi' ? ' checked' : ''}><b>دی‌جی‌پی</b><span class="pill">اقساطی</span><small>خرید اقساطی با اعتبار دی‌جی‌پی</small></label>
          <div style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--gold" type="submit">پرداخت ${toman(co.pay === 'snapp' ? Math.ceil(total / 4 / 1000) * 1000 : co.pay === 'mix' ? Math.max(0, total - state.wallet) : co.pay === 'wallet' ? 0 : total)} تومان</button><button class="btn btn--ghost" type="button" id="co-back">بازگشت</button></div>
        </form>`;
    }
    el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <div class="modal__body"><h2 style="margin-bottom:12px">تکمیل خرید</h2>${steps}<div class="co"><div>${body}</div>${side}</div></div>`;
    if (co.step === 1) {
      $('#co-1').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target; let ok = true;
        $$('input[name], select[name]', f).forEach((inp) => {
          const v = inp.value.trim(); let msg = '';
          if (!v) msg = 'این قسمت را پر کنید.';
          else if (inp.name === 'post' && !/^\d{10}$/.test(toEn(v))) msg = 'کد پستی ۱۰ رقم است.';
          inp.parentElement.querySelector('small').textContent = msg; if (msg) ok = false;
        });
        if (!ok) return;
        co.addr = { name: f.name.value.trim(), prov: f.prov.value, city: f.city.value.trim(), line: f.line.value.trim(), post: toEn(f.post.value.trim()) };
        state.user.address = co.addr; state.user.name = co.addr.name; save();
        co.step = 2; renderCheckout();
      });
    } else if (co.step === 2) {
      $('#co-edit').addEventListener('click', () => { co.step = 1; renderCheckout(); });
      $$('[name=ship]').forEach((r) => r.addEventListener('change', () => { co.ship = r.value; renderCheckout(); }));
      $('#co-2').addEventListener('submit', (e) => { e.preventDefault(); co.step = 3; renderCheckout(); });
    } else if (co.step === 3) {
      $$('[name=pay]').forEach((r) => r.addEventListener('change', () => { co.pay = r.value; renderCheckout(); }));
      $('#co-back').addEventListener('click', () => { co.step = 2; renderCheckout(); });
      $('#co-3').addEventListener('submit', (e) => { e.preventDefault(); pay(total, t); });
    }
  }
  function pay(total, t) {
    const el = $('#checkout');
    const label = { gateway: 'درگاه بانکی', wallet: 'کیف پول', mix: 'درگاه بانکی', snapp: 'اسنپ‌پی', digi: 'دی‌جی‌پی' }[co.pay];
    el.innerHTML = `<div class="gateway"><div class="spinner"></div><b>در حال اتصال به ${label}…</b><p style="color:var(--ink-2);font-size:14px">نسخه نمایشی؛ پولی جابه‌جا نمی‌شود.</p></div>`;
    setTimeout(() => {
      const fromWallet = co.pay === 'wallet' ? total : co.pay === 'mix' ? Math.min(state.wallet, total) : 0;
      if (fromWallet) { state.wallet -= fromWallet; state.tx.unshift({ t: 'پرداخت سفارش', a: -fromWallet, d: Date.now() }); }
      const id = 'ST-' + fa(String(Date.now()).slice(-6));
      state.orders.unshift({ id, items: state.cart.slice(), total, d: Date.now(), status: 1, pay: label });
      state.stars += t.stars;
      state.cart = []; state.coupon = null; save();
      el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
        <div class="success"><div class="success__mark">${icon('check')}</div><h2>سفارش ثبت شد</h2>
        <p style="color:var(--ink-2)">شماره سفارش <b style="color:var(--ink)">${id}</b>. هر مرحله را پیامک می‌کنیم.</p>
        <p class="points-note">${icon('star')}${fa(t.stars)} ستاره به باشگاه شما اضافه شد</p>
        <ol class="track"><li class="is-done">ثبت سفارش</li><li>آماده‌سازی</li><li>تحویل به پست</li><li>تحویل به شما</li></ol>
        <div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn--navy" type="button" data-open="account" data-tab="orders">پیگیری سفارش</button><button class="btn btn--ghost" type="button" data-close>ادامه خرید</button></div></div>`;
      $('[data-open=account]', el).addEventListener('click', () => close('checkout'));
    }, 1700);
  }

  Object.assign(App, { pay, renderCheckout, shipCost, startCheckout });
})(window.App);
