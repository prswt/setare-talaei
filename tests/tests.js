/* Browser test suite for the storefront. Open tests/index.html on the local server (or run tests/run-headless.sh).
   Every test loads the real site in an iframe with the mock backend at zero latency, starting from empty
   storage, and drives it the way a customer would (forms, buttons, keys), checking the server's answers too. */
(function () {
  'use strict';
  const frame = document.getElementById('site');
  const out = document.getElementById('results');
  const summary = document.getElementById('summary');
  const only = new URLSearchParams(location.search).get('only');
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });

  /* ---------------- helpers ---------------- */
  let w, d, A;   // the site's window, document and App
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function until(fn, what, ms) {
    const end = Date.now() + (ms || 5000);
    for (;;) {
      let v; try { v = fn(); } catch (e) { v = null; }
      if (v) return v;
      if (Date.now() > end) throw new Error('timed out waiting for ' + (what || fn.toString()));
      await sleep(20);
    }
  }
  function ok(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
  function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg || 'not equal') + ': got ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b)); }
  const $ = (s) => d.querySelector(s);
  const $$ = (s) => Array.from(d.querySelectorAll(s));
  const text = (s) => ($(s) || {}).textContent || '';

  // fresh storage, then load the site with these mock scenarios
  async function load(mock, setup) {
    localStorage.clear(); sessionStorage.clear();
    sessionStorage.setItem('st-welcome', '1'); sessionStorage.setItem('st-exit', '1');   // no marketing popups mid-test
    if (setup) setup(localStorage);
    if (frame.contentWindow) frame.contentWindow.__stale = true;   // so we don't mistake the previous page for the new one
    frame.src = '../index.html?mock=' + encodeURIComponent(['latency:0'].concat(mock || []).join(',')) + '&t=' + Date.now();
    await until(() => frame.contentWindow && !frame.contentWindow.__stale && frame.contentWindow.App && frame.contentDocument.readyState === 'complete', 'site to load', 10000);
    w = frame.contentWindow; d = frame.contentDocument; A = w.App;
    w.__errors = [];
    w.addEventListener('error', (e) => w.__errors.push(e.message));
    w.addEventListener('unhandledrejection', (e) => w.__errors.push(String(e.reason && e.reason.message || e.reason)));
  }
  const ready = () => until(() => $('#shop-grid .pcard'), 'catalogue');
  const submit = (form) => form.requestSubmit();
  function setInput(el, v) { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); }
  const key = (el, k, opts) => el.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, opts || {})));
  const orders = () => A.api.orders.list();
  const toEn = (s) => s.replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c));

  // sign in through the real modal; `code` overrides the code typed (to test wrong codes)
  async function enterMobile(mobile) {
    await until(() => $('#auth-1'), 'sign-in form');
    $('#auth-m').value = mobile; submit($('#auth-1'));
    await until(() => $('#auth-2'), 'code form');
    return toEn(text('#auth-demo')).match(/\d{5}/)[0];
  }
  function typeCode(code) {
    const ins = $$('#auth-2 .otp input');
    ins.forEach((x, i) => { x.value = code[i]; });
    ins[4].dispatchEvent(new w.Event('input', { bubbles: true }));
  }
  async function signIn(mobile, then) {
    A.requireUser(then || (() => {}));
    typeCode(await enterMobile(mobile));
    await until(() => A.store.signedIn() && !A.isOpen('auth'), 'signed in');
    await until(() => A.state.accountLoaded, 'account loaded');
  }
  async function signOut() {
    A.renderAccount('home'); A.open('account');
    await until(() => $('#acc-out'), 'sign-out button');
    $('#acc-out').click();
    await until(() => !A.store.signedIn() && !A.isOpen('account'), 'signed out');
  }
  // cart → sign in → address → delivery → payment page
  async function toPayment(mobile, address) {
    A.startCheckout();
    if (!A.store.signedIn()) { typeCode(await enterMobile(mobile || '09121234567')); }
    await until(() => $('#co-1') || $('#co-2'), 'address or delivery step');
    if ($('#co-1')) {
      const f = $('#co-1'), a = Object.assign({ name: 'سارا رضایی', province: 'تهران', city: 'تهران', line: 'خیابان ولیعصر، پلاک ۱۰', postalCode: '۱۲۳۴۵۶۷۸۹۰' }, address || {});
      Object.keys(a).forEach((k) => { f[k].value = a[k]; });
      submit(f);
      await until(() => $('#co-2'), 'delivery step');
    }
    await until(() => text('#co-side').includes('جمع'), 'shipping quote');
    submit($('#co-2'));
    await until(() => $('#co-pay') && !$('#co-pay').disabled, 'pay button');
  }
  const success = () => until(() => $('#co-id'), 'order confirmation');
  const notice = (needle) => until(() => text('#co-notice').includes(needle) && $('#co-notice .btn, #co-notice p'), 'notice "' + needle + '"');
  const noticeBtn = (label) => until(() => $$('#co-notice button').find((b) => b.textContent.includes(label)), 'button ' + label);
  const product = (id) => A.byId[id];

  /* ---------------- unit: shared normalisation, search, filters ---------------- */
  test('normalize: digits, ی/ي, ک/ك, spacing are treated the same everywhere', async () => {
    await load(); await ready();
    eq(A.normalize('كيف ۱۲٣  Abc'), 'کیف 123 abc');
    eq(A.normalize('سرمه‌ای'), A.normalize('سرمه اي'));
    const p = A.products.find((x) => /ی/.test(x.title));
    const arabic = p.title.replace(/ی/g, 'ي').replace(/ک/g, 'ك');
    ok(A.matchesQuery(p, arabic), 'Arabic-letter spelling still finds ' + p.title);
  });

  test('search suggestions and shop results use the same matching', async () => {
    await load(); await ready();
    const F = () => ({ cat: new Set(), size: new Set(), shaneh: new Set(), design: new Set(), palette: new Set(), priceMax: 60, off: false, collection: null, q: '' });
    for (const q of ['افشان', 'كناره', 'سرمه اي', '۷۰۰', '200x300']) {
      const f = F(); f.q = q;
      const shop = A.products.filter((p) => A.matchOptions(p, f)).map((p) => p.id);
      const sugg = A.products.filter((p) => A.matchesQuery(p, q)).map((p) => p.id);
      eq(shop, sugg, 'same products for «' + q + '»');
    }
    const f = F(); f.q = 'كناره';
    ok(A.products.some((p) => A.matchOptions(p, f)), 'Arabic kaf finds runners');
  });

  test('price and colour filters only match options you can actually pick', async () => {
    await load(); await ready();
    for (let max = 1; max < 60; max += 2) {
      const f = { cat: new Set(), size: new Set(), shaneh: new Set(), design: new Set(), palette: new Set(), priceMax: max, off: false, collection: null, q: '' };
      A.products.forEach((p) => {
        const m = A.matchOptions(p, f); if (!m) { ok(p.sizes.every((s) => s.finalPrice > max * 1e6 || s.available === false), p.id + ' hidden although a size fits ' + max); return; }
        ok(p.sizes[m.size].finalPrice <= max * 1e6, p.id + ' shown size is over budget ' + max);
      });
    }
    Object.keys(A.PAL).forEach((k) => {
      const f = { cat: new Set(), size: new Set(), shaneh: new Set(), design: new Set(), palette: new Set([k]), priceMax: 60, off: false, collection: null, q: '' };
      A.products.forEach((p) => { const m = A.matchOptions(p, f); if (m) { eq(m.palette, k, p.id + ' colour'); ok(p.colors.includes(k)); } else ok(!p.colors.includes(k), p.id + ' offers ' + k + ' but was hidden'); });
    });
  });

  test('a card shows and opens the size and colour that matched the filters', async () => {
    await load(); await ready();
    const p = A.products.find((x) => x.sizes.length > 1 && x.sizes[0].finalPrice < x.sizes[x.defaultSize].finalPrice);
    A.filters.q = p.title; A.filters.priceMax = Math.ceil(p.sizes[0].finalPrice / 1e6);
    const other = p.colors.find((c) => c !== p.palette); if (other) A.filters.palette.add(other);
    A.renderShop(true);
    const card = await until(() => $(`#shop-grid .pcard[data-pid="${p.id}"]`), 'card');
    ok(p.sizes[+card.dataset.size].finalPrice <= A.filters.priceMax * 1e6, 'card size fits the budget');
    card.querySelector('[data-act=open]').click();
    await until(() => A.isOpen('product'));
    const cur = A.currentProduct();
    eq([cur.size, cur.palette], [+card.dataset.size, card.dataset.pal], 'product sheet opened on the card option');
  });

  /* ---------------- persistence ---------------- */
  test('broken saved data is repaired piece by piece, never crashes', async () => {
    await load([], (ls) => {
      ls.setItem('setare-v2', '{not json');
      ls.setItem('setare-v2:scope:guest', JSON.stringify({
        cart: [{ id: 'st100', size: 0, pal: 'no-such-colour', qty: 3 }, { id: 'ghost', size: 0, qty: 1 }, { id: 'st101', size: 99, pal: null, qty: 'x' }, { id: 'st102', size: 1, qty: 40 }, 'junk'],
        wish: ['st100', 'bad', 'st100', 7], compare: ['st100', 'st101', 'st102', 'st103', 'st104'], coupon: 'HACKED',
      }));
    });
    await ready();
    const s = A.state;
    eq(s.cart.map((i) => [i.id, i.size, i.qty]), [['st100', 0, 3], ['st102', 1, 9]], 'valid lines kept, others dropped, qty capped');
    eq(s.cart[0].pal, product('st100').palette, 'unknown colour reset to the default');
    eq(s.wish, ['st100']); eq(s.compare.length, 3); eq(s.coupon, null); eq(A.store.signedIn(), false);
    eq(w.__errors, [], 'no page errors');
  });

  test('version-1 data is migrated: picks to the guest cart, wallet to the account', async () => {
    await load([], (ls) => ls.setItem('setare-v1', JSON.stringify({ cart: [{ id: 'st100', size: 1, pal: 'sormei', qty: 2 }], wish: ['st104'], user: { mobile: '09120000001', name: 'قدیمی' }, wallet: 900000, tx: [{ t: 'قدیمی', a: 900000, d: Date.now() }] })));
    await ready();
    eq(A.state.cart.length, 1); eq(A.state.wish, ['st104']);
    ok(!localStorage.getItem('setare-v1'), 'old key removed');
    await signIn('09120000001');
    eq(A.state.wallet, 900000, 'old balance kept, no second welcome gift');
  });

  /* ---------------- accounts ---------------- */
  test('switching accounts never shows the previous person\'s data', async () => {
    await load(); await ready();
    await signIn('09121111111');
    A.addToCart('st100', 0, product('st100').palette, 1, null, true); A.toggleWish('st101'); A.toggleCompare('st102');
    const r = await A.api.account.topUp(500000, 'k1'); ok(r.wallet.balance === 750000);
    await A.store.refreshAccount();
    await signOut();
    const s = A.state;
    eq([s.cart.length, s.wish.length, s.compare.length, s.wallet, s.tx.length, s.orders.length, s.user], [0, 0, 0, 0, 0, 0, null], 'clean guest after sign-out');
    eq($('#compare-tray').hidden, true, 'compare tray cleared');
    await signIn('09122222222');
    eq([s.cart.length, s.wish.length, s.compare.length], [0, 0, 0], 'second account starts empty');
    eq(s.wallet, 250000, 'only the welcome credit'); eq(s.tx.length, 1);
    A.renderAccount('home'); A.open('account');
    await until(() => text('#acc-mobile').includes('۲۲۲۲۲۲۲'), 'account shows the second number');
    A.close('account');
    await signOut();
    await signIn('09121111111');
    eq(s.cart.map((i) => i.id), ['st100']); eq(s.wish, ['st101']); eq(s.compare, ['st102']); eq(s.wallet, 750000);
  });

  test('guest cart is merged into the account on sign-in, then the guest cart is emptied', async () => {
    await load(); await ready();
    await signIn('09123333333');
    const pal = product('st100').palette;
    A.addToCart('st100', 0, pal, 1, null, true);
    await signOut();
    A.addToCart('st100', 0, pal, 2, null, true); A.addToCart('st101', 0, product('st101').palette, 1, null, true); A.toggleWish('st105');
    await signIn('09123333333');
    eq(A.state.cart.map((i) => [i.id, i.qty]), [['st100', 3], ['st101', 1]]);
    eq(A.state.wish, ['st105']);
    ok(!localStorage.getItem('setare-v2:scope:guest'), 'guest scope cleared');
  });

  /* ---------------- sign-in errors ---------------- */
  test('wrong code, then the right one', async () => {
    await load(); await ready();
    A.requireUser(() => {});
    const code = await enterMobile('09124444444');
    typeCode(code === '11111' ? '22222' : '11111');
    await until(() => text('#otp-err').includes('کد درست نیست'), 'invalid-code message');
    ok(!A.store.signedIn());
    typeCode(code);
    await until(() => A.store.signedIn(), 'signed in');
  });

  test('expired code offers a new one', async () => {
    await load(['otp:expired-once']); await ready();
    A.requireUser(() => {});
    const first = await enterMobile('09125555555');
    typeCode(first);
    await until(() => text('#otp-err').includes('منقضی') || text('#otp-err').length > 5, 'expired message');
    const resend = await until(() => $('#otp-resend'), 'resend button');
    const oldForm = $('#auth-2');
    resend.click();
    const code = await until(() => $('#auth-2') && $('#auth-2') !== oldForm && toEn(text('#auth-demo')).match(/\d{5}/), 'new code form');
    typeCode(code[0]);
    await until(() => A.store.signedIn(), 'signed in with the new code');
  });

  test('network error while asking for a code can be retried', async () => {
    await load(['network:auth-once']); await ready();
    A.requireUser(() => {});
    await until(() => $('#auth-1'));
    $('#auth-m').value = '۰۹۱۲۶۶۶۶۶۶۶'; submit($('#auth-1'));
    const retry = await until(() => $$('#auth-err button').find((b) => b.textContent.includes('تلاش')), 'retry button');
    ok(text('#auth-err').includes('اتصال'));
    retry.click();
    await until(() => $('#auth-2'), 'code form after retry');
  });

  /* ---------------- purchase ---------------- */
  test('full purchase: product → cart → sign in → address → delivery → payment → order', async () => {
    await load(); await ready();
    const card = $('#shop-grid .pcard'); const id = card.dataset.pid;
    card.querySelector('[data-act=open]').click();
    await until(() => $('#pd-add'));
    const size = A.currentProduct().size, pal = A.currentProduct().palette;
    $('#pd-add').click();
    eq(A.state.cart.map((i) => [i.id, i.size, i.pal]), [[id, size, pal]], 'the selected option is in the cart');
    A.close('product');
    await toPayment('09127777777');
    const quoted = toEn(text('#co-side .total')).replace(/\D/g, '');
    $('#co-pay').click();
    await success();
    const list = await orders();
    eq(list.length, 1); eq(list[0].status, 'paid'); eq(list[0].id, text('#co-id'));
    eq([list[0].items[0].productId, list[0].items[0].size, list[0].items[0].palette], [id, size, pal], 'order has the chosen option');
    eq(String(list[0].total), quoted, 'charged the quoted total');
    eq(A.state.cart.length, 0); ok(A.state.stars > 0 || list[0].stars === 0);
  });

  test('double click on pay creates one order', async () => {
    await load(); await ready();
    A.addToCart('st100', 0, product('st100').palette, 1, null, true);
    await toPayment();
    $('#co-pay').click(); $('#co-pay').click(); submit($('#co-3'));
    await success();
    eq((await orders()).length, 1);
  });

  test('same idempotency key twice returns the same order', async () => {
    await load(); await ready();
    await signIn('09128888888');
    const addr = { name: 'تست', province: 'تهران', city: 'تهران', line: 'نشانی', postalCode: '1234567890' };
    const cart = [{ id: 'st100', size: 0, pal: product('st100').palette, qty: 1 }];
    const q = await A.api.orders.quote(cart, { shipping: 'post', city: 'تهران' });
    const opts = { address: addr, shipping: 'post', expectedTotal: q.total, idempotencyKey: 'same-key' };
    const [a, b] = await Promise.all([A.api.orders.create(cart, opts), A.api.orders.create(cart, opts)]);
    eq(a.order.id, b.order.id); eq((await orders()).length, 1);
  });

  test('order creation fails, retry succeeds without a duplicate', async () => {
    await load(['order:failed-once']); await ready();
    A.addToCart('st100', 0, product('st100').palette, 1, null, true);
    await toPayment();
    $('#co-pay').click();
    (await noticeBtn('تلاش دوباره')).click();
    await success();
    eq((await orders()).length, 1);
  });

  test('price changed: customer sees the new total and confirms it', async () => {
    await load(['order:price-changed-once']); await ready();
    A.addToCart('st100', 0, product('st100').palette, 1, null, true);
    await toPayment();
    $('#co-pay').click();
    await notice('قیمت');
    const shown = toEn(text('#co-notice')).replace(/[^\d]/g, '');
    (await noticeBtn('مبلغ جدید')).click();
    await success();
    const o = (await orders())[0];
    ok(shown.includes(String(o.total)), 'paid the total shown in the notice');
  });

  test('unavailable item: remove it and finish with the rest', async () => {
    await load(['order:unavailable-once']); await ready();
    A.addToCart('st100', 0, product('st100').palette, 1, null, true); A.addToCart('st101', 0, product('st101').palette, 1, null, true);
    await toPayment();
    $('#co-pay').click();
    await notice('موجود نیست');
    (await noticeBtn('حذف')).click();
    eq(A.state.cart.length, 1);
    await until(() => $('#co-pay') && !$('#co-pay').disabled, 'new quote');
    $('#co-pay').click();
    await success();
    eq((await orders())[0].items.length, 1);
  });

  for (const kind of ['failed', 'cancelled']) {
    test('payment ' + kind + ': order waits for payment, retry pays it', async () => {
      await load(['payment:' + kind + '-once']); await ready();
      A.addToCart('st100', 0, product('st100').palette, 1, null, true);
      await toPayment();
      $('#co-pay').click();
      await notice('منتظر پرداخت');
      let list = await orders(); eq(list.length, 1); eq(list[0].status, 'awaiting_payment');
      eq(A.state.cart.length, 1, 'cart kept until paid');
      (await noticeBtn('تلاش دوباره')).click();
      await success();
      list = await orders(); eq(list.length, 1); eq(list[0].status, 'paid');
    });
  }

  test('payment fails, checkout is closed and reopened: still one order', async () => {
    await load(['payment:failed-once']); await ready();
    A.addToCart('st100', 0, product('st100').palette, 1, null, true);
    await toPayment();
    $('#co-pay').click();
    await notice('منتظر پرداخت');
    A.close('checkout');
    await until(() => !A.isOpen('checkout'));
    await toPayment();
    $('#co-pay').click();
    await success();
    const list = await orders(); eq(list.length, 1); eq(list[0].status, 'paid');
  });

  test('special delivery only for Tehran and Karaj (any spelling)', async () => {
    await load(); await ready();
    A.addToCart('st100', 0, product('st100').palette, 1, null, true);
    await toPayment('09129999999', { province: 'فارس', city: 'شیراز' });
    $('#co-back').click();
    await until(() => $('#co-2'));
    ok($('#co-2 [value=courier]').disabled, 'courier off for Shiraz');
    $('#co-edit').click();
    await until(() => $('#co-1'));
    $('#co-1').city.value = 'كرج'; $('#co-1').province.value = 'البرز'; submit($('#co-1'));
    await until(() => $('#co-2'));
    ok(!$('#co-2 [value=courier]').disabled, 'courier on for Karaj typed with Arabic kaf');
  });

  test('province list is complete', async () => {
    await load(); await ready();
    eq(w.ST.PROVINCES.length, 31);
  });

  test('coupon is checked by the server', async () => {
    await load(); await ready();
    A.addToCart('st100', 0, product('st100').palette, 1, null, true);
    A.renderCart(); A.open('cart');
    const f = await until(() => $('#coupon-form'));
    f.querySelector('input').value = 'NOPE'; submit(f);
    await until(() => text('#coupon-err').length > 3, 'coupon error');
    eq(A.state.coupon, null);
    $('#coupon-form input').value = 'star15'; submit($('#coupon-form'));
    await until(() => A.state.coupon === 'STAR15', 'coupon applied');
  });

  test('catalogue fails to load, retry shows the products', async () => {
    await load(['network:catalog-once']);
    const retry = await until(() => $$('#catalog-err button').find((b) => b.textContent.includes('تلاش')), 'catalogue retry');
    retry.click();
    await ready();
  });

  /* ---------------- room, compare ---------------- */
  test('room keeps product + size + colour and uses the real proportions', async () => {
    await load(); await ready();
    const p = A.products.find((x) => x.cat !== 'kenare' && x.sizes.length > 2 && x.colors.length > 1);
    const ratios = [];
    for (const i of [0, p.sizes.length - 1]) {
      A.roomPick(p.id, i, p.colors[1]);
      const img = $('#scene-rug');
      await until(() => img.complete && img.naturalWidth, 'rug image');
      const s = p.sizes[i];
      const want = s.l / s.w + 0.12, got = img.naturalHeight / img.naturalWidth;
      ok(Math.abs(got - want) < 0.03, `ratio for ${s.label}: got ${got.toFixed(3)}, want ${want.toFixed(3)}`);
      ratios.push(got);
    }
    $('#room-buy').click();
    await until(() => A.isOpen('product'));
    eq([A.currentProduct().id, A.currentProduct().size, A.currentProduct().palette], [p.id, p.sizes.length - 1, p.colors[1]]);
  });

  test('clearing compare updates the open product\'s compare button', async () => {
    await load(); await ready();
    A.openProduct('st100');
    await until(() => $('#pd-cmp'));
    $('#pd-cmp').click();
    ok($('#pd-cmp').classList.contains('is-on'));
    $('#cmp-clear').click();
    ok(!$('#pd-cmp').classList.contains('is-on'), 'button off after clearing');
    eq(A.state.compare, []);
  });

  /* ---------------- accessibility ---------------- */
  test('modals: focus moves in, background inert, Tab wraps, Escape closes top only, focus returns', async () => {
    await load(); await ready();
    const trigger = $('#shop-grid .pcard__img');
    trigger.scrollIntoView(); trigger.focus();
    key(trigger, 'Enter');
    await until(() => A.isOpen('product') && $('#product').contains(d.activeElement), 'focus inside product sheet');
    ok($('#main').hasAttribute('inert'), 'page behind is inert');
    A.renderCart(); A.open('cart');
    await until(() => $('#cart').contains(d.activeElement), 'focus in cart');
    ok($('#product').hasAttribute('inert'), 'sheet under the cart is inert');
    const f = $$('#cart button:not([disabled]), #cart a[href]').filter((x) => x.offsetParent);
    f[f.length - 1].focus(); key(f[f.length - 1], 'Tab');
    eq(d.activeElement, f[0], 'Tab from the last control goes to the first');
    key(d.activeElement, 'Escape');
    await until(() => !A.isOpen('cart'));
    ok(A.isOpen('product'), 'only the top layer closed'); ok(!$('#product').hasAttribute('inert'));
    key(d.activeElement, 'Escape');
    await until(() => !A.isOpen('product'));
    eq(d.activeElement, trigger, 'focus back on the card');
    ok(!$('#main').hasAttribute('inert'));
  });

  test('product-sheet tabs and room tabs work with arrow keys', async () => {
    await load(); await ready();
    const tabs = $('#room-tabs');
    const first = tabs.querySelector('[aria-selected=true]') || tabs.querySelector('button');
    first.focus(); key(first, 'ArrowLeft');
    ok(d.activeElement !== first && tabs.contains(d.activeElement), 'arrow moves to the next tab');
    A.openProduct('st100');
    const pt = await until(() => $('#product [role=tablist]') || $('#product .pd__tabs'), 'product tabs');
    const t0 = pt.querySelector('[aria-selected=true]') || pt.querySelector('button');
    t0.focus(); key(t0, 'ArrowLeft');
    ok(d.activeElement !== t0 && pt.contains(d.activeElement), 'arrow moves between product tabs');
    ok(A.isOpen('product'), 'moving focus onto «در اتاق من» does not leave the sheet');
  });

  /* ---------------- safe rendering ---------------- */
  test('typed text is shown as text, never run as markup', async () => {
    await load(); await ready();
    const evil = '<img src=x onerror="window.__xss=1">';
    const s = $('#search'); setInput(s, evil);
    await sleep(50);
    ok(!$('#search-pop img[src="x"]'), 'no injected image in suggestions');
    key(s, 'Enter');
    await until(() => text('#shop-active').includes('<img'), 'active filter chip shows the text');
    ok(!$('#shop-active img'), 'no injected image in chips');
    await signIn('09120001111');
    await A.api.account.saveAddress({ name: '<b>نام</b>', province: 'تهران', city: 'تهران', line: '<img src=x onerror="window.__xss=2">', postalCode: '1234567890' });
    await A.store.refreshAccount();
    A.addToCart('st100', 0, product('st100').palette, 1, null, true);
    A.startCheckout();
    await until(() => $('#co-to'));
    ok(text('#co-to').includes('<b>') && !$('#co-to b') && !$('#co-to img'), 'address rendered as text');
    await sleep(50);
    eq(w.__xss, undefined, 'no script ran');
  });

  /* ---------------- run ---------------- */
  async function run() {
    let pass = 0, failN = 0;
    const list = tests.filter((t) => !only || t.name.includes(only));
    for (const t of list) {
      const li = document.createElement('li'); li.className = 'run'; li.textContent = t.name; out.appendChild(li);
      const t0 = Date.now();
      try {
        await t.fn();
        if (w && w.__errors && w.__errors.length) throw new Error('page errors: ' + w.__errors.join(' | '));
        li.className = 'pass'; li.textContent = '✓ ' + t.name + ' (' + (Date.now() - t0) + ' ms)'; pass++;
      } catch (e) {
        li.className = 'fail'; li.textContent = '✗ ' + t.name;
        const pre = document.createElement('pre'); pre.textContent = e.stack || e.message; li.appendChild(pre); failN++;
      }
    }
    summary.textContent = `${pass} passed, ${failN} failed, ${list.length} total`;
    summary.className = failN ? 'fail' : 'pass';
    document.title = (failN ? 'FAIL ' : 'PASS ') + summary.textContent;
    window.__done = { pass, fail: failN };
  }
  run();
})();
