/* Mock backend: an in-browser stand-in for the real API, answering the routes in docs/api-contract.md.
   It owns everything a server would own (accounts, sessions, OTPs, wallets, orders, payments, prices, stock),
   keeps it in localStorage, and can be told to fail on purpose so every loading/error state can be tested.

   Scenarios (sticky until cleared; a value ending in "-once" fires a single time):
     ?mock=latency:0,payment:failed-once        in the URL, or
     SetareMock.set('payment', 'failed')         in the console / tests
   keys and values:
     latency  <ms>                       delay for every call (default 350)
     slow     <route group|all>          adds 2.5 s to that group, to see loading states
     network  <route group|all>          the request never reaches the server (NETWORK)
     otp      invalid | expired          verify always fails with that reason
     order    failed | price-changed | unavailable
     payment  failed | cancelled         order payments
     topup    failed | cancelled         wallet top-ups and gift-card payments
     catalog  failed                     catalogue can't load
   Route groups: catalog, auth, account, orders, payment, coupons, newsletter. */
(function (global) {
  'use strict';
  const ST = global.ST;
  const DB_KEY = 'setare-mockdb-v1';
  const SCN_KEY = 'setare-mock';

  /* ---------------- errors ---------------- */
  class ApiError extends Error {
    constructor(code, status, message, details) {
      super(message || code);
      this.name = 'ApiError'; this.code = code; this.status = status; this.details = details || null;
      this.retryable = status === 0 || status >= 500;
    }
  }
  const fail = (code, status, msg, details) => { throw new ApiError(code, status, msg, details); };

  /* ---------------- scenarios ---------------- */
  const scenarios = {};
  function readScenarios() {
    let raw = '';
    try { raw = sessionStorage.getItem(SCN_KEY) || ''; } catch (e) { raw = ''; }
    const url = new URLSearchParams(location.search).get('mock');
    if (url !== null) raw = url;
    raw.split(',').map((s) => s.trim()).filter(Boolean).forEach((pair) => {
      const i = pair.indexOf(':'); if (i < 1) return;
      scenarios[pair.slice(0, i)] = pair.slice(i + 1);
    });
  }
  function persistScenarios() {
    try { sessionStorage.setItem(SCN_KEY, Object.entries(scenarios).map(([k, v]) => k + ':' + v).join(',')); } catch (e) { /* session storage off: scenarios last until reload */ }
  }
  // value of a scenario key; one-shot values are consumed when read
  function take(key) {
    const v = scenarios[key]; if (!v) return null;
    if (v.endsWith('-once')) { delete scenarios[key]; persistScenarios(); return v.slice(0, -5); }
    return v;
  }
  readScenarios();

  /* ---------------- database ---------------- */
  const blankDb = () => ({ version: 1, users: {}, sessions: {}, otps: {}, idem: {}, redeemed: {} });
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const isNum = (n) => typeof n === 'number' && isFinite(n);
  function validOrder(o) {
    return isObj(o) && typeof o.id === 'string' && Array.isArray(o.items) && isNum(o.total) && isNum(o.createdAt) &&
      ['awaiting_payment', 'paid', 'cancelled', 'returned'].includes(o.status) &&
      o.items.every((i) => isObj(i) && typeof i.productId === 'string' && Number.isInteger(i.size) && Number.isInteger(i.qty) && isNum(i.unitPrice));
  }
  function validTx(t) { return isObj(t) && typeof t.label === 'string' && isNum(t.amount) && isNum(t.at); }
  // Load and repair: anything malformed is dropped on its own, so one bad record can't take the rest down.
  function loadDb() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch (e) { console.warn('[mock] database was not valid JSON; starting fresh'); }
    const db = blankDb();
    if (!isObj(raw)) return db;
    if (isObj(raw.users)) Object.entries(raw.users).forEach(([id, u]) => {
      if (!/^u_[a-z0-9]+$/.test(id) || !isObj(u) || !/^09\d{9}$/.test(u.mobile)) { console.warn('[mock] dropped invalid user', id); return; }
      db.users[id] = {
        id, mobile: u.mobile, name: typeof u.name === 'string' ? u.name.slice(0, 80) : '',
        address: isObj(u.address) ? u.address : null,
        wallet: isNum(u.wallet) && u.wallet >= 0 ? u.wallet : 0,
        stars: Number.isInteger(u.stars) && u.stars >= 0 ? u.stars : 0,
        tx: Array.isArray(u.tx) ? u.tx.filter(validTx) : [],
        orders: Array.isArray(u.orders) ? u.orders.filter(validOrder) : [],
        welcomed: !!u.welcomed,
      };
    });
    if (isObj(raw.sessions)) Object.entries(raw.sessions).forEach(([t, s]) => { if (isObj(s) && db.users[s.userId] && isNum(s.expiresAt) && s.expiresAt > Date.now()) db.sessions[t] = s; });
    if (isObj(raw.idem)) db.idem = raw.idem;
    if (isObj(raw.redeemed)) db.redeemed = raw.redeemed;
    return db;
  }
  let db = loadDb();
  function persist() { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { console.warn('[mock] could not save database', e); } }

  /* ---------------- catalogue (the seed in js/data.js is the "server" copy) ---------------- */
  // Product DTOs: plain JSON, prices per size option, the way a real API would send them.
  const stock = {};  // "productId:size" → false when out of stock
  function productDto(p) {
    return {
      id: p.id, cat: p.cat, name: p.name, title: p.title, design: p.design, palette: p.palette, colors: p.colors.slice(),
      seed: p.seed, shaneh: p.shaneh, density: p.density, vintage: p.vintage, sold: p.sold, rating: p.rating, reviews: p.reviews,
      off: p.off, isNew: p.isNew, collection: p.collection, material: p.material, kind: p.kind, defaultSize: p.defaultSize,
      sizes: p.sizes.map((s, i) => ({ w: s.w, l: s.l, label: s.label, nick: s.nick || null, area: s.area, price: p.price(i), finalPrice: p.finalPrice(i), available: stock[p.id + ':' + i] !== false })),
    };
  }
  const seedById = Object.fromEntries(ST.products.map((p) => [p.id, p]));
  // what the server charges right now; the price-changed scenario nudges one line up by 5 %
  let priceBump = null;
  function unitPrice(id, size) {
    const base = seedById[id].finalPrice(size);
    return priceBump && priceBump.id === id && priceBump.size === size ? Math.round(base * 1.05 / 10000) * 10000 : base;
  }
  function quote(items) {
    if (!Array.isArray(items) || !items.length) fail('VALIDATION', 422, 'سبد خالی است.');
    const lines = items.map((i) => {
      const p = seedById[i.productId];
      if (!p || !Number.isInteger(i.size) || !p.sizes[i.size]) fail('PRODUCT_UNAVAILABLE', 409, 'این محصول دیگر موجود نیست.', { productId: i.productId, size: i.size });
      if (!p.colors.includes(i.palette)) fail('VALIDATION', 422, 'رنگ انتخاب‌شده برای این محصول نیست.', { productId: i.productId });
      const qty = Math.max(1, Math.min(9, i.qty | 0));
      return { productId: p.id, size: i.size, palette: i.palette, qty, unitPrice: unitPrice(p.id, i.size), listPrice: p.price(i.size), available: stock[p.id + ':' + i.size] !== false, title: p.title, label: p.sizes[i.size].label };
    });
    const subtotal = lines.reduce((a, l) => a + l.unitPrice * l.qty, 0);
    const listTotal = lines.reduce((a, l) => a + l.listPrice * l.qty, 0);
    return { lines, subtotal, listTotal };
  }
  const COUPONS = { STAR15: 0.15 };
  const COURIER_CITIES = ['تهران', 'کرج'];
  const normCity = (s) => String(s || '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, ' ').trim();
  function priceOrder(user, items, couponCode, shipping, city) {
    const q = quote(items);
    const rate = couponCode ? COUPONS[String(couponCode).toUpperCase()] : 0;
    if (couponCode && !rate) fail('INVALID_COUPON', 422, 'کد تخفیف معتبر نیست.');
    const discount = rate ? Math.round(q.subtotal * rate / 1000) * 1000 : 0;
    const after = q.subtotal - discount;
    const firstOrder = !user || !user.orders.some((o) => o.status === 'paid' || o.status === 'returned');
    let ship = 0;
    if (shipping === 'courier') {
      if (!COURIER_CITIES.includes(normCity(city))) fail('VALIDATION', 422, 'پیک ویژه فقط در تهران و کرج است.', { field: 'shipping' });
      ship = 250000;
    } else if (shipping === 'post' || !shipping) ship = after >= 5e6 || firstOrder ? 0 : 180000;
    else if (shipping !== 'freight') fail('VALIDATION', 422, 'روش ارسال نامعتبر است.', { field: 'shipping' });
    return { lines: q.lines, subtotal: q.subtotal, listTotal: q.listTotal, discount, shipping: ship, total: after + ship, stars: Math.floor(after / 1e5), couponCode: rate ? String(couponCode).toUpperCase() : null };
  }

  /* ---------------- helpers ---------------- */
  const rid = (n) => Array.from({ length: n || 20 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
  function userIdFor(mobile) { let h = 2166136261; for (const c of mobile) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return 'u_' + h.toString(36); }
  function authUser(token) {
    const s = token && db.sessions[token];
    if (!s || s.expiresAt < Date.now() || !db.users[s.userId]) fail('UNAUTHENTICATED', 401, 'دوباره وارد شوید.');
    return db.users[s.userId];
  }
  const publicUser = (u) => ({ id: u.id, mobile: u.mobile, name: u.name, address: u.address });
  function addTx(u, label, amount) { const t = { id: 'tx_' + rid(10), label, amount, at: Date.now() }; u.tx.unshift(t); return t; }
  // Fulfilment moves on by itself in the demo: one step every 2 minutes after payment. The server decides, not the page.
  function orderView(o) {
    let step = 0;
    if (o.status === 'paid') step = Math.min(4, 1 + Math.floor((Date.now() - (o.paidAt || o.createdAt)) / 120000));
    if (o.status === 'returned') step = 4;
    return Object.assign({}, o, { fulfilment: step });
  }
  function validAddress(a) {
    if (!isObj(a)) return 'نشانی کامل نیست.';
    for (const k of ['name', 'province', 'city', 'line', 'postalCode']) if (typeof a[k] !== 'string' || !a[k].trim()) return 'نشانی کامل نیست.';
    if (!ST.PROVINCES.includes(a.province)) return 'استان نامعتبر است.';
    if (!/^\d{10}$/.test(a.postalCode)) return 'کد پستی ۱۰ رقم است.';
    return null;
  }

  /* ---------------- routes ---------------- */
  const routes = [
    ['GET', /^\/catalog\/products$/, 'catalog', () => {
      if (take('catalog') === 'failed') fail('SERVER_ERROR', 500, 'فهرست محصولات بارگذاری نشد.');
      return { products: ST.products.map(productDto) };
    }],
    ['POST', /^\/catalog\/quote$/, 'catalog', (b) => quote(b.items)],

    ['POST', /^\/auth\/otp$/, 'auth', (b) => {
      const mobile = String(b.mobile || '');
      if (!/^09\d{9}$/.test(mobile)) fail('VALIDATION', 422, 'شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود.', { field: 'mobile' });
      const requestId = 'otp_' + rid(16), code = String(10000 + Math.floor(Math.random() * 90000));
      db.otps[requestId] = { mobile, code, expiresAt: Date.now() + 120000, attempts: 0 };
      persist();
      // demoCode exists only in the mock: the real API sends the code by SMS and never returns it
      return { requestId, expiresAt: db.otps[requestId].expiresAt, resendAfter: 45, demoCode: code };
    }],
    ['POST', /^\/auth\/verify$/, 'auth', (b) => {
      const o = db.otps[b.requestId];
      const forced = take('otp');
      if (!o) fail('OTP_EXPIRED', 410, 'کد منقضی شده. کد تازه بگیرید.');
      if (forced === 'expired' || o.expiresAt < Date.now()) { delete db.otps[b.requestId]; persist(); fail('OTP_EXPIRED', 410, 'کد منقضی شده. کد تازه بگیرید.'); }
      if (o.attempts >= 5) { delete db.otps[b.requestId]; persist(); fail('OTP_TOO_MANY', 429, 'تلاش‌ها زیاد شد. کد تازه بگیرید.'); }
      if (forced === 'invalid' || String(b.code) !== o.code) { o.attempts++; persist(); fail('INVALID_OTP', 422, 'کد درست نیست. دوباره امتحان کنید.', { attemptsLeft: 5 - o.attempts }); }
      delete db.otps[b.requestId];
      const id = userIdFor(o.mobile);
      let user = db.users[id], isNew = false;
      if (!user) { user = db.users[id] = { id, mobile: o.mobile, name: '', address: null, wallet: 0, stars: 0, tx: [], orders: [], welcomed: false }; isNew = true; }
      if (!user.welcomed) { user.welcomed = true; user.wallet += 250000; addTx(user, 'هدیه عضویت در باشگاه (نمایشی)', 250000); }
      const token = rid(32);
      db.sessions[token] = { userId: id, expiresAt: Date.now() + 30 * 86400000 };
      persist();
      return { token, user: publicUser(user), isNew, welcomeCredit: isNew ? 250000 : 0 };
    }],
    ['GET', /^\/auth\/session$/, 'auth', (b, t) => ({ user: publicUser(authUser(t)) })],
    ['POST', /^\/auth\/logout$/, 'auth', (b, t) => { if (t) delete db.sessions[t]; persist(); return {}; }],

    ['GET', /^\/account$/, 'account', (b, t) => {
      const u = authUser(t);
      return { profile: publicUser(u), wallet: { balance: u.wallet }, stars: u.stars };
    }],
    ['PUT', /^\/account\/address$/, 'account', (b, t) => {
      const u = authUser(t); const err = validAddress(b.address);
      if (err) fail('VALIDATION', 422, err, { field: 'address' });
      u.address = { name: b.address.name.trim().slice(0, 80), province: b.address.province, city: b.address.city.trim().slice(0, 60), line: b.address.line.trim().slice(0, 300), postalCode: b.address.postalCode };
      u.name = u.address.name; persist();
      return { profile: publicUser(u) };
    }],
    ['GET', /^\/account\/transactions$/, 'account', (b, t) => ({ transactions: authUser(t).tx.slice(0, 50) })],
    ['POST', /^\/wallet\/topup$/, 'payment', (b, t) => {
      const u = authUser(t);
      if (![500000, 1000000, 2000000, 5000000].includes(b.amount)) fail('VALIDATION', 422, 'مبلغ نامعتبر است.');
      if (b.idempotencyKey && db.idem[u.id + ':' + b.idempotencyKey]) return db.idem[u.id + ':' + b.idempotencyKey];
      const forced = take('topup');
      if (forced === 'failed') fail('PAYMENT_FAILED', 402, 'پرداخت ناموفق بود. مبلغی کم نشد.');
      if (forced === 'cancelled') fail('PAYMENT_CANCELLED', 409, 'پرداخت لغو شد.');
      u.wallet += b.amount; const tx = addTx(u, 'افزایش موجودی از درگاه (نمایشی)', b.amount);
      const res = { wallet: { balance: u.wallet }, transaction: tx };
      if (b.idempotencyKey) db.idem[u.id + ':' + b.idempotencyKey] = res;
      persist(); return res;
    }],
    ['POST', /^\/gift-cards$/, 'payment', (b, t) => {
      authUser(t);
      if (![500000, 1000000, 3000000, 5000000].includes(b.amount)) fail('VALIDATION', 422, 'مبلغ نامعتبر است.');
      if (!/^09\d{9}$/.test(String(b.recipientMobile))) fail('VALIDATION', 422, 'شماره گیرنده درست نیست.', { field: 'recipientMobile' });
      const forced = take('topup');
      if (forced === 'failed') fail('PAYMENT_FAILED', 402, 'پرداخت ناموفق بود. مبلغی کم نشد.');
      if (forced === 'cancelled') fail('PAYMENT_CANCELLED', 409, 'پرداخت لغو شد.');
      return { giftCard: { amount: b.amount, recipientMobile: b.recipientMobile, status: 'sent' } };
    }],
    ['POST', /^\/gift-cards\/redeem$/, 'account', (b, t) => {
      const u = authUser(t); const code = String(b.code || '').toUpperCase();
      if (!/^GIFT-\d{4}$/.test(code)) fail('NOT_FOUND', 404, 'کد کارت هدیه پیدا نشد.');
      if (db.redeemed[code]) fail('ALREADY_REDEEMED', 409, 'این کارت هدیه قبلاً استفاده شده.');
      db.redeemed[code] = u.id; u.wallet += 500000; const tx = addTx(u, 'کارت هدیه ' + code, 500000);
      persist(); return { wallet: { balance: u.wallet }, transaction: tx };
    }],

    ['POST', /^\/coupons\/validate$/, 'coupons', (b) => {
      const rate = COUPONS[String(b.code || '').toUpperCase()];
      if (!rate) fail('INVALID_COUPON', 422, 'این کد معتبر نیست.');
      return { code: String(b.code).toUpperCase(), rate };
    }],
    ['POST', /^\/newsletter$/, 'newsletter', (b) => {
      if (!/^09\d{9}$/.test(String(b.mobile))) fail('VALIDATION', 422, 'شماره موبایل را درست وارد کنید.', { field: 'mobile' });
      return { subscribed: true };
    }],

    ['GET', /^\/orders$/, 'orders', (b, t) => ({ orders: authUser(t).orders.map(orderView) })],
    ['POST', /^\/orders\/quote$/, 'orders', (b, t) => priceOrder(authUser(t), b.items, b.couponCode, b.shipping, b.city)],
    ['POST', /^\/orders$/, 'orders', (b, t) => {
      const u = authUser(t);
      if (!b.idempotencyKey) fail('VALIDATION', 422, 'idempotencyKey is required');
      const key = u.id + ':' + b.idempotencyKey;
      // the same key twice (double click, retry after a timeout) returns the order already created
      if (db.idem[key]) { const ex = u.orders.find((o) => o.id === db.idem[key]); if (ex) return { order: orderView(ex), duplicate: true }; }
      const forced = take('order');
      if (forced === 'failed') fail('ORDER_FAILED', 500, 'ثبت سفارش انجام نشد.');
      if (forced === 'unavailable' && b.items && b.items[0]) stock[b.items[0].productId + ':' + b.items[0].size] = false;
      if (forced === 'price-changed' && b.items && b.items[0] && !priceBump) priceBump = { id: b.items[0].productId, size: b.items[0].size };
      const err = validAddress(b.address); if (err) fail('VALIDATION', 422, err, { field: 'address' });
      const out = (b.items || []).find((i) => stock[i.productId + ':' + i.size] === false);
      if (out) fail('PRODUCT_UNAVAILABLE', 409, 'یکی از کالاها دیگر موجود نیست.', { productId: out.productId, size: out.size });
      const priced = priceOrder(u, b.items, b.couponCode, b.shipping, b.address.city);
      if (b.expectedTotal !== priced.total) fail('PRICE_CHANGED', 409, 'قیمت تغییر کرده است.', { quote: priced });
      const order = {
        id: 'ST-' + String(Date.now()).slice(-6) + rid(2).toUpperCase(), status: 'awaiting_payment', createdAt: Date.now(),
        items: priced.lines.map((l) => ({ productId: l.productId, size: l.size, palette: l.palette, qty: l.qty, unitPrice: l.unitPrice, title: l.title, label: l.label })),
        subtotal: priced.subtotal, discount: priced.discount, shippingCost: priced.shipping, shipping: b.shipping || 'post', total: priced.total, stars: priced.stars,
        couponCode: priced.couponCode, address: b.address, payment: null,
      };
      u.orders.unshift(order); db.idem[key] = order.id; persist();
      return { order: orderView(order) };
    }],
    ['POST', /^\/orders\/([^/]+)\/pay$/, 'payment', (b, t, m) => {
      const u = authUser(t); const o = u.orders.find((x) => x.id === m[1]);
      if (!o) fail('NOT_FOUND', 404, 'سفارش پیدا نشد.');
      if (o.status === 'paid') return { order: orderView(o), payment: o.payment };
      if (o.status !== 'awaiting_payment') fail('VALIDATION', 409, 'این سفارش قابل پرداخت نیست.');
      const method = b.method;
      if (!['gateway', 'wallet', 'mix', 'snapp', 'digi'].includes(method)) fail('VALIDATION', 422, 'روش پرداخت نامعتبر است.');
      if (method === 'wallet' && u.wallet < o.total) fail('INSUFFICIENT_WALLET', 402, 'موجودی کیف پول کافی نیست.');
      if (method === 'mix' && u.wallet <= 0) fail('INSUFFICIENT_WALLET', 402, 'کیف پول موجودی ندارد.');
      const forced = take('payment');
      if (forced === 'failed') { o.payment = { status: 'failed', method, at: Date.now() }; persist(); fail('PAYMENT_FAILED', 402, 'پرداخت ناموفق بود. مبلغی از حساب شما کم نشد.', { order: orderView(o) }); }
      if (forced === 'cancelled') { o.payment = { status: 'cancelled', method, at: Date.now() }; persist(); fail('PAYMENT_CANCELLED', 409, 'پرداخت لغو شد. سفارش هنوز پرداخت نشده است.', { order: orderView(o) }); }
      const walletUsed = method === 'wallet' ? o.total : method === 'mix' ? Math.min(u.wallet, o.total) : 0;
      const dueNow = method === 'snapp' ? Math.ceil(o.total / 4 / 1000) * 1000 : o.total - walletUsed;
      if (walletUsed) { u.wallet -= walletUsed; addTx(u, 'پرداخت سفارش ' + o.id, -walletUsed); }
      o.status = 'paid'; o.paidAt = Date.now(); u.stars += o.stars;
      o.payment = { status: 'paid', method, walletUsed, chargedNow: dueNow, at: Date.now() };
      persist();
      return { order: orderView(o), payment: o.payment, wallet: { balance: u.wallet }, stars: u.stars };
    }],
    ['POST', /^\/orders\/([^/]+)\/returns$/, 'orders', (b, t, m) => {
      const u = authUser(t); const o = u.orders.find((x) => x.id === m[1]);
      if (!o) fail('NOT_FOUND', 404, 'سفارش پیدا نشد.');
      if (o.status !== 'paid') fail('VALIDATION', 409, 'فقط سفارش پرداخت‌شده قابل بازگشت است.');
      o.status = 'returned'; u.wallet += o.total; const tx = addTx(u, 'بازگشت وجه سفارش ' + o.id, o.total);
      persist(); return { order: orderView(o), wallet: { balance: u.wallet }, transaction: tx };
    }],
  ];

  /* ---------------- transport ---------------- */
  // Same shape as a fetch wrapper: resolves with JSON data or rejects with ApiError.
  function request(method, path, body, token) {
    const route = routes.find((r) => r[0] === method && r[1].test(path));
    const group = route ? route[2] : 'all';
    const latency = Number(scenarios.latency || 350) + (scenarios.slow === group || scenarios.slow === 'all' ? 2500 : 0);
    const net = scenarios.network;
    const netFails = net && (net === 'all' || net === group || (net.endsWith('-once') && [group, 'all'].includes(net.slice(0, -5))));
    if (netFails && net.endsWith('-once')) { delete scenarios.network; persistScenarios(); }
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (netFails) return reject(new ApiError('NETWORK', 0, 'اتصال برقرار نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.'));
        if (!route) return reject(new ApiError('NOT_FOUND', 404, 'Not found'));
        try {
          const data = route[3](JSON.parse(JSON.stringify(body || {})), token, path.match(route[1]));
          resolve(JSON.parse(JSON.stringify(data)));
        } catch (e) {
          if (e instanceof ApiError) reject(e); else { console.error('[mock] handler crashed', e); reject(new ApiError('SERVER_ERROR', 500, 'خطای سرور. دوباره امتحان کنید.')); }
        }
      }, latency);
    });
  }

  // Legacy v1 data (everything used to live in one browser record) moves into the mock server once.
  function importLegacy(mobile, data) {
    if (!/^09\d{9}$/.test(mobile)) return;
    const id = userIdFor(mobile);
    const u = db.users[id] || (db.users[id] = { id, mobile, name: '', address: null, wallet: 0, stars: 0, tx: [], orders: [], welcomed: true });
    if (isNum(data.wallet) && data.wallet >= 0) u.wallet = Math.max(u.wallet, data.wallet);
    if (Number.isInteger(data.stars) && data.stars >= 0) u.stars = Math.max(u.stars, data.stars);
    if (typeof data.name === 'string') u.name = u.name || data.name.slice(0, 80);
    if (Array.isArray(data.tx)) data.tx.forEach((t) => { if (isObj(t) && typeof t.t === 'string' && isNum(t.a) && isNum(t.d)) u.tx.push({ id: 'tx_' + rid(10), label: t.t, amount: t.a, at: t.d }); });
    persist();
  }

  global.MockBackend = { request, ApiError, importLegacy, _scenarios: scenarios };
  global.SetareMock = {
    set(key, value) { scenarios[key] = String(value); persistScenarios(); },
    once(key, value) { scenarios[key] = String(value) + '-once'; persistScenarios(); },
    clear(key) { if (key) delete scenarios[key]; else Object.keys(scenarios).forEach((k) => delete scenarios[k]); priceBump = null; Object.keys(stock).forEach((k) => delete stock[k]); persistScenarios(); },
    state() { return Object.assign({}, scenarios); },
    resetDatabase() { db = blankDb(); persist(); },
  };
})(window);
