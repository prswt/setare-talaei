/* Service layer: the only way components talk to "the server". Every call returns a Promise and rejects with
   an ApiError { code, status, message, retryable, details }. Today the transport is the in-browser mock
   (js/services/mock-backend.js); to go live, replace `transport` with a fetch to the real API — the routes,
   inputs and responses are documented in docs/api-contract.md, and no component needs to change. */
(function (App) {
  'use strict';
  const { CATS, DESIGNS, PAL, fa } = App;

  // the one line to change when the real API exists:
  // const transport = (method, path, body, token) => fetch(API + path, {...}).then(toJsonOrApiError);
  const transport = (method, path, body, token) => window.MockBackend.request(method, path, body, token);
  const ApiError = window.MockBackend.ApiError;

  let token = null;  // set by the store from the saved session
  const call = (method, path, body) => transport(method, path, body, token);

  /* ---------------- catalogue ---------------- */
  // The API sends plain JSON with a price per size option; the client adds small read-only helpers.
  function toProduct(dto) {
    const p = Object.assign({}, dto);
    // numbers stay numbers, so they're always safe to print
    ['seed', 'shaneh', 'density', 'vintage', 'sold', 'rating', 'reviews', 'off', 'defaultSize'].forEach((k) => { p[k] = Number(p[k]) || 0; });
    if (!p.shaneh) p.shaneh = null;
    if (!p.sizes[p.defaultSize]) p.defaultSize = 0;
    p.price = (i) => p.sizes[i == null ? p.defaultSize : i].price;
    p.finalPrice = (i) => p.sizes[i == null ? p.defaultSize : i].finalPrice;
    p.subtitle = [p.shaneh ? fa(p.shaneh) + ' شانه' : null, 'طرح ' + (DESIGNS[p.design] || ''), PAL[p.palette] ? PAL[p.palette].name : ''].filter(Boolean);
    return p;
  }
  function validProductDto(d) {
    return d && typeof d.id === 'string' && CATS[d.cat] && Array.isArray(d.sizes) && d.sizes.length && Array.isArray(d.colors) && d.colors.length &&
      d.sizes.every((s) => typeof s.finalPrice === 'number' && typeof s.price === 'number' && s.w > 0 && s.l > 0) && PAL[d.palette];
  }
  const catalog = {
    list: () => call('GET', '/catalog/products').then((r) => {
      const ok = r.products.filter(validProductDto);
      if (ok.length < r.products.length) console.warn('[api] skipped', r.products.length - ok.length, 'malformed products');
      return ok.map(toProduct);
    }),
    quote: (items) => call('POST', '/catalog/quote', { items }),
  };

  /* ---------------- auth ---------------- */
  const auth = {
    requestOtp: (mobile) => call('POST', '/auth/otp', { mobile }),
    verifyOtp: (requestId, code) => call('POST', '/auth/verify', { requestId, code }),
    session: () => call('GET', '/auth/session'),
    logout: () => call('POST', '/auth/logout'),
    setToken: (t) => { token = t || null; },
    hasToken: () => !!token,
  };

  /* ---------------- account, wallet, gift cards ---------------- */
  const account = {
    get: () => call('GET', '/account'),
    saveAddress: (address) => call('PUT', '/account/address', { address }),
    transactions: () => call('GET', '/account/transactions').then((r) => r.transactions),
    topUp: (amount, idempotencyKey) => call('POST', '/wallet/topup', { amount, idempotencyKey }),
    sendGift: (amount, recipientMobile) => call('POST', '/gift-cards', { amount, recipientMobile }),
    redeemGift: (code) => call('POST', '/gift-cards/redeem', { code }),
  };

  /* ---------------- orders and payment ---------------- */
  const toItems = (cart) => cart.map((i) => ({ productId: i.id, size: i.size, palette: i.pal, qty: i.qty }));
  const orders = {
    list: () => call('GET', '/orders').then((r) => r.orders),
    quote: (cart, opts) => call('POST', '/orders/quote', { items: toItems(cart), couponCode: opts.couponCode || null, shipping: opts.shipping, city: opts.city }),
    create: (cart, opts) => call('POST', '/orders', {
      items: toItems(cart), address: opts.address, shipping: opts.shipping, couponCode: opts.couponCode || null,
      expectedTotal: opts.expectedTotal, idempotencyKey: opts.idempotencyKey,
    }),
    pay: (orderId, method) => call('POST', '/orders/' + encodeURIComponent(orderId) + '/pay', { method }),
    requestReturn: (orderId) => call('POST', '/orders/' + encodeURIComponent(orderId) + '/returns'),
  };

  const coupons = { validate: (code, cart) => call('POST', '/coupons/validate', { code, items: toItems(cart) }) };
  const newsletter = { subscribe: (mobile) => call('POST', '/newsletter', { mobile }) };

  /* ---------------- cart, wishlist, compare: per-browser, per-account storage ---------------- */
  // Kept on the device for now (guest and per signed-in account, never shared between them).
  // With a real API, the signed-in half becomes GET/PUT /cart; the guest half stays local.
  const SCOPE = (id) => 'setare-v2:scope:' + id;
  const cart = {
    load: (scopeId) => new Promise((resolve) => {
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(SCOPE(scopeId)) || 'null'); } catch (e) { console.warn('[cart] saved data for', scopeId, 'was not valid JSON; ignoring it'); }
      resolve(raw);
    }),
    save: (scopeId, data) => new Promise((resolve) => {
      try { localStorage.setItem(SCOPE(scopeId), JSON.stringify(data)); } catch (e) { console.warn('[cart] could not save', e); }
      resolve();
    }),
    clear: (scopeId) => new Promise((resolve) => { try { localStorage.removeItem(SCOPE(scopeId)); } catch (e) { /* nothing to clear */ } resolve(); }),
  };

  // a fresh key per attempt at an action; reusing it makes the server treat a retry as the same request
  const idempotencyKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  // a message for any failure, so components never show a raw code
  function message(err, fallback) {
    if (err instanceof ApiError) return err.message;
    console.error(err);
    return fallback || 'مشکلی پیش آمد. دوباره امتحان کنید.';
  }

  App.api = { catalog, auth, account, orders, coupons, newsletter, cart, idempotencyKey, message, ApiError, toProduct };
})(window.App);
