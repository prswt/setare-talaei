/* Client state: who is signed in, and the cart / wishlist / compare list of whoever that is.

   Scopes. Every browser has a "guest" scope; every signed-in account gets its own scope, keyed by its user id.
   Nothing is shared between scopes, so signing out (or into another number) can never show the previous
   person's cart, wishlist, compare list, wallet, orders or transactions.

   Guest cart rules. While signed out, picks go into the guest scope. On sign-in the guest cart is merged into
   the account's cart (same product + size + colour: quantities add up, capped at 9; anything else is added),
   the guest wishlist and compare list are added to the account's, a guest coupon carries over if the account
   has none, and the guest scope is then emptied. Signing out leaves the account's cart saved for next time and
   starts an empty guest scope.

   Server-owned data (wallet, transactions, orders, stars, profile) is never saved here: it is fetched through
   App.api after sign-in, kept in memory only, and dropped on sign-out.

   Everything read back from storage is validated; invalid pieces are repaired or dropped on their own. */
(function (App) {
  'use strict';
  const { state, byId, PAL, syncBadges, api, isMobile } = App;
  const DEVICE_KEY = 'setare-v2';
  const LEGACY_KEY = 'setare-v1';
  const VERSION = 2;
  const COUPONS = ['STAR15'];

  /* ---------------- tiny event bus ---------------- */
  const handlers = {};
  App.on = (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); };
  App.emit = (name, data) => { (handlers[name] || []).forEach((fn) => fn(data)); };

  /* ---------------- validation ---------------- */
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  // returns a clean cart line, or null if it can't be repaired
  function cleanItem(i, report) {
    if (!isObj(i) || typeof i.id !== 'string' || !byId[i.id]) { report.push('unknown product ' + (i && i.id)); return null; }
    const p = byId[i.id];
    let size = i.size;
    if (typeof size === 'string') { const k = p.sizes.findIndex((s) => s.label === size); size = k >= 0 ? k : NaN; }   // v1 never did this, but tolerate labels
    if (!Number.isInteger(size) || !p.sizes[size]) { report.push('size reset for ' + p.id); size = p.defaultSize; }
    let pal = i.pal;
    if (!p.colors.includes(pal)) { if (pal !== undefined) report.push('colour reset for ' + p.id); pal = p.palette; }
    let qty = Number(i.qty);
    if (!isFinite(qty)) { report.push('dropped line with bad quantity for ' + p.id); return null; }
    qty = Math.max(1, Math.min(9, Math.round(qty)));
    return { id: p.id, size, pal, qty };
  }
  function mergeLines(lines) {
    const out = [];
    lines.forEach((l) => {
      const ex = out.find((o) => o.id === l.id && o.size === l.size && o.pal === l.pal);
      if (ex) ex.qty = Math.min(9, ex.qty + l.qty); else out.push(Object.assign({}, l));
    });
    return out;
  }
  const cleanIds = (arr, max) => (Array.isArray(arr) ? arr : []).filter((id, k, a) => typeof id === 'string' && byId[id] && a.indexOf(id) === k).slice(0, max || 500);
  function cleanScope(raw) {
    const report = [];
    const src = isObj(raw) ? raw : {};
    if (raw !== null && raw !== undefined && !isObj(raw)) report.push('scope was not an object');
    const scope = {
      cart: mergeLines((Array.isArray(src.cart) ? src.cart : []).map((i) => cleanItem(i, report)).filter(Boolean)),
      wish: cleanIds(src.wish),
      compare: cleanIds(src.compare, 3),
      coupon: COUPONS.includes(src.coupon) ? src.coupon : null,
    };
    if (report.length) console.warn('[store] repaired saved state:', report);
    return scope;
  }
  function cleanSession(s) {
    if (!isObj(s) || typeof s.token !== 'string' || !/^[a-z0-9]{16,64}$/.test(s.token) || typeof s.userId !== 'string' || !/^u_[a-z0-9]+$/.test(s.userId) || !isMobile(s.mobile)) return null;
    return { token: s.token, userId: s.userId, mobile: s.mobile };
  }

  /* ---------------- device record ---------------- */
  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); }
    catch (e) { console.warn('[store]', key, 'was not valid JSON; ignoring it'); return null; }
  }
  function writeDevice(session) {
    try { localStorage.setItem(DEVICE_KEY, JSON.stringify({ version: VERSION, session })); } catch (e) { console.warn('[store] could not save session', e); }
  }

  let scopeId = 'guest';
  let session = null;

  function applyScope(sc) { state.cart = sc.cart; state.wish = sc.wish; state.compare = sc.compare; state.coupon = sc.coupon; }
  function clearAccountData() { state.user = null; state.wallet = 0; state.tx = []; state.orders = []; state.stars = 0; state.accountLoaded = false; }
  function save() {
    api.cart.save(scopeId, { version: VERSION, cart: state.cart, wish: state.wish, compare: state.compare, coupon: state.coupon });
    syncBadges();
  }

  // v1 kept one record for everybody. Picks move to the guest scope; the old wallet/transactions go to the mock server.
  function migrateLegacy() {
    const old = readJSON(LEGACY_KEY);
    try { localStorage.removeItem(LEGACY_KEY); } catch (e) { /* ignore */ }
    if (!isObj(old)) return Promise.resolve();
    if (isObj(old.user) && isMobile(old.user.mobile) && window.MockBackend) window.MockBackend.importLegacy(old.user.mobile, { wallet: old.wallet, tx: old.tx, stars: old.stars, name: old.user.name });
    return api.cart.save('guest', Object.assign({ version: VERSION }, cleanScope(old)));
  }

  /* ---------------- account data from the server ---------------- */
  let refreshing = null;
  function refreshAccount() {
    if (!session) return Promise.resolve();
    if (refreshing) return refreshing;
    refreshing = Promise.all([api.account.get(), api.orders.list(), api.account.transactions()])
      .then(([acc, orders, tx]) => {
        state.user = acc.profile; state.wallet = acc.wallet.balance; state.stars = acc.stars;
        state.orders = orders; state.tx = tx; state.accountLoaded = true;
        syncBadges(); App.emit('account');
      })
      .catch((err) => { if (err.code === 'UNAUTHENTICATED') return endSession(); throw err; })
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  function endSession() {
    session = null; api.auth.setToken(null); writeDevice(null);
    clearAccountData(); scopeId = 'guest';
    return api.cart.load('guest').then((raw) => { applyScope(cleanScope(raw)); syncBadges(); App.emit('account'); });
  }

  /* ---------------- lifecycle ---------------- */
  function restore() {
    return migrateLegacy().then(() => {
      const dev = readJSON(DEVICE_KEY);
      session = isObj(dev) ? cleanSession(dev.session) : null;
      if (dev && !session && isObj(dev) && dev.session) console.warn('[store] dropped an invalid saved session');
      if (!session) return api.cart.load('guest').then((raw) => { scopeId = 'guest'; applyScope(cleanScope(raw)); });
      api.auth.setToken(session.token);
      scopeId = session.userId;
      return api.cart.load(scopeId).then((raw) => {
        applyScope(cleanScope(raw));
        state.user = { id: session.userId, mobile: session.mobile, name: '', address: null };
        // the account itself loads in the background; an expired session falls back to guest
        refreshAccount().catch((err) => console.warn('[store] account not loaded yet:', err.message));
      });
    }).then(() => { save(); });
  }

  function signIn(auth) {
    const guest = { cart: state.cart.slice(), wish: state.wish.slice(), compare: state.compare.slice(), coupon: state.coupon };
    session = { token: auth.token, userId: auth.user.id, mobile: auth.user.mobile };
    api.auth.setToken(session.token); writeDevice(session);
    return api.cart.load(session.userId).then((raw) => {
      const mine = cleanScope(raw);
      scopeId = session.userId;
      applyScope({
        cart: mergeLines(mine.cart.concat(guest.cart)),
        wish: cleanIds(mine.wish.concat(guest.wish)),
        compare: cleanIds(mine.compare.concat(guest.compare), 3),
        coupon: mine.coupon || guest.coupon,
      });
      state.user = auth.user;
      save();
      return api.cart.clear('guest');
    }).then(() => refreshAccount());
  }

  function signOut() {
    save();
    const done = api.auth.logout().catch((err) => console.warn('[store] server logout failed; signing out on this device anyway:', err.message));
    return done.then(endSession);
  }

  // a cart line still valid against the (possibly updated) catalogue
  App.store = {
    restore, save, signIn, signOut, refreshAccount, cleanScope, cleanItem, mergeLines, cleanSession,
    scope: () => scopeId, session: () => (session ? Object.assign({}, session) : null), signedIn: () => !!session,
  };
  App.save = save;
})(window.App);
