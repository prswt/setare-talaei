/* Core: the shared App namespace, helpers, active state, toasts, rug images, and pieces several components use. */
(function (global) {
  'use strict';

  const inits = {};
  const App = global.App = {
    // components register their start-up code here; js/main.js runs it in a fixed order
    init(name, fn) { inits[name] = fn; },
    start(order) {
      order.forEach((name) => { if (!inits[name]) throw new Error('No component called ' + name); inits[name](); });
    },
  };

  const { fa, toman, CATS, DESIGNS, SHANEH } = window.ST;
  const PAL = window.Loom.PALETTES;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = (id, cls) => `<svg${cls ? ` class="${cls}"` : ''}><use href="#i-${id}"/></svg>`;
  const T = (n) => `${toman(n)} <small>تومان</small>`;
  const pad = (n) => String(n).padStart(2, '0');

  /* ---------------- text: escaping and one shared normaliser ---------------- */
  // Anything that did not come from our own templates (user input, API data) goes through esc()
  // before it reaches innerHTML, or is set with textContent / .value instead.
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  // Persian and Arabic digits → ASCII (used for numbers people type)
  const toEn = (s) => String(s == null ? '' : s)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  // The one normaliser for search, suggestions, filters and matching:
  // digits in any script, Arabic ي/ى/ك → Persian ی/ک, half-spaces and marks, × as x, case and spacing.
  function normalize(s) {
    return toEn(s)
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ۀة]/g, 'ه').replace(/[أإآ]/g, 'ا')
      .replace(/[ً-ٰٟ]/g, '')
      .replace(/[‌‍‎‏]/g, ' ')
      .replace(/×/g, 'x').replace(/٫/g, '.')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  /* ---------------- catalogue (filled from the catalogue service at boot) ---------------- */
  // Components keep references to these two, so they are filled in place, never replaced.
  const products = [];
  const byId = {};
  function setCatalog(list) {
    products.length = 0; Object.keys(byId).forEach((k) => { delete byId[k]; });
    list.forEach((p) => { products.push(p); byId[p.id] = p; });
    searchIndex.clear();
  }
  const searchIndex = new Map();
  function searchText(p) {
    let t = searchIndex.get(p.id);
    if (!t) {
      t = normalize([p.title, p.name, CATS[p.cat].name, CATS[p.cat].plural, DESIGNS[p.design],
        p.colors.map((c) => PAL[c] ? PAL[c].name : '').join(' '),
        p.shaneh ? p.shaneh + ' شانه' : '', p.collection || '', p.sizes.map((s) => s.label).join(' ')].join(' '));
      searchIndex.set(p.id, t);
    }
    return t;
  }
  // every word of the query must appear (in any order); used by suggestions, results and filters alike
  function matchesQuery(p, q) {
    const words = normalize(q).split(' ').filter(Boolean);
    if (!words.length) return true;
    const t = searchText(p);
    return words.every((w) => t.includes(w));
  }
  // Which of a product's sizes and colours satisfy the current filters. Null when the product doesn't match.
  // Price and colour are judged on options the customer can actually pick, not just the defaults.
  function matchOptions(p, f) {
    if (f.cat.size && !f.cat.has(p.cat)) return null;
    if (f.shaneh.size && !f.shaneh.has(p.shaneh)) return null;
    if (f.design.size && !f.design.has(p.design)) return null;
    if (f.off && !p.off) return null;
    if (f.collection && p.collection !== f.collection) return null;
    if (f.q && !matchesQuery(p, f.q)) return null;
    const colors = f.palette.size ? p.colors.filter((c) => f.palette.has(c)) : p.colors.slice();
    if (!colors.length) return null;
    let sizes = p.sizes.map((s, i) => i).filter((i) => p.sizes[i].available !== false);
    if (f.size.size) sizes = sizes.filter((i) => f.size.has(p.sizes[i].label));
    if (f.priceMax < 60) sizes = sizes.filter((i) => p.finalPrice(i) <= f.priceMax * 1e6);
    if (!sizes.length) return null;
    // the option to show on the card: the default size if it qualifies, otherwise the cheapest one that does
    const size = sizes.includes(p.defaultSize) ? p.defaultSize : sizes.reduce((a, b) => (p.finalPrice(b) < p.finalPrice(a) ? b : a));
    const palette = colors.includes(p.palette) ? p.palette : colors[0];
    return { sizes, colors, size, palette, minPrice: Math.min.apply(null, sizes.map((i) => p.finalPrice(i))) };
  }
  function minPrice(p) { return Math.min.apply(null, p.sizes.map((s, i) => p.finalPrice(i))); }

  /* ---------------- active state ---------------- */
  // The state the UI renders. js/core/store.js owns loading, validating, saving and switching it per account;
  // server-owned parts (wallet, transactions, orders, stars) only change from service responses.
  const state = { cart: [], wish: [], compare: [], coupon: null, user: null, wallet: 0, tx: [], orders: [], stars: 0, accountLoaded: false };
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }

  function syncBadges() {
    const n = { cart: state.cart.reduce((a, i) => a + i.qty, 0), wish: state.wish.length, compare: state.compare.length };
    $$('[data-count]').forEach((b) => { const v = n[b.dataset.count]; b.textContent = v ? fa(v) : ''; b.classList.toggle('is-on', !!v); });
    $$('[data-wallet]').forEach((el) => { el.textContent = toman(state.wallet); });
  }
  function bump(kind) { $$(`[data-count="${kind}"]`).forEach((b) => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); }

  function toast(msg, ic) {
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
    t.innerHTML = icon(ic || 'check');
    const span = document.createElement('span'); span.textContent = msg; t.appendChild(span);
    $('#toasts').appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 320); }, 2600);
  }

  /* ---------------- rug images ---------------- */
  function rugOpts(p, cssW, palette, extra) {
    const o = window.ST.imgOpts(p, Math.round(cssW * DPR), palette);
    return Object.assign(o, extra || {});
  }
  const lazy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const img = e.target; lazy.unobserve(img);
      const p = byId[img.dataset.rug]; if (!p) return;
      window.Loom.weaveInto(img, rugOpts(p, +img.dataset.w || 200, img.dataset.pal || null, img.hasAttribute('data-crop') ? { width: Math.round((+img.dataset.w) * DPR), height: Math.round((+img.dataset.w) * DPR * 1.5) } : null));
    });
  }, { rootMargin: '600px 0px' });
  function hydrate(root) { $$('img[data-rug]:not([src])', root).forEach((img) => lazy.observe(img)); }
  function rugImgHTML(p, w, palette, cls) { return `<img alt="${esc(p.title)}" data-rug="${esc(p.id)}" data-w="${w}"${palette ? ` data-pal="${esc(palette)}"` : ''}${cls ? ` class="${cls}"` : ''}>`; }

  /* ---------------- segmented tabs ---------------- */
  // One resize listener for every segmented control; controls removed from the page drop out of the set.
  const segs = new Set();
  addEventListener('resize', () => segs.forEach((s) => { if (s.el.isConnected) s.place(); else segs.delete(s); }));
  function seg(el, onPick) {
    segs.forEach((s) => { if (!s.el.isConnected) segs.delete(s); });
    const pill = document.createElement('span'); pill.className = 'seg__pill'; pill.setAttribute('aria-hidden', 'true'); el.prepend(pill);
    const btns = $$('button', el);
    const current = () => btns.find((b) => b.classList.contains('is-active')) || btns[0];
    const placeOn = (b) => { pill.style.left = b.offsetLeft + 'px'; pill.style.width = b.offsetWidth + 'px'; };
    const mark = (b) => btns.forEach((x) => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; });
    mark(current());
    btns.forEach((b) => b.addEventListener('click', () => { mark(b); placeOn(b); onPick(b); }));
    // arrow keys move between tabs (right-to-left: ArrowLeft goes forward)
    el.addEventListener('keydown', (e) => {
      const i = btns.indexOf(document.activeElement); if (i < 0) return;
      const step = { ArrowLeft: 1, ArrowRight: -1, Home: -i, End: btns.length - 1 - i }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      // tabs that leave the current view (data-manual) only take focus; Enter or Space opens them
      const b = btns[(i + step + btns.length) % btns.length]; b.focus(); if (!b.hasAttribute('data-manual')) b.click();
    });
    const s = { el, place: () => placeOn(current()) };
    segs.add(s);
    requestAnimationFrame(s.place); if (document.fonts) document.fonts.ready.then(s.place);
  }

  /* ---------------- busy buttons ---------------- */
  // Disables a control while a request is pending, so a double click can't send it twice.
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) {
      if (btn.dataset.busy) return;
      btn.dataset.busy = '1'; btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      btn.innerHTML = '<span class="spinner spinner--inline" aria-hidden="true"></span>';
      if (label) { const s = document.createElement('span'); s.textContent = label; btn.appendChild(s); }
    } else if (btn.dataset.busy) {
      btn.innerHTML = btn.dataset.label; btn.disabled = false; btn.removeAttribute('aria-busy');
      delete btn.dataset.busy; delete btn.dataset.label;
    }
  }
  // An inline error with an optional retry button. Text is set with textContent.
  function errorBox(el, message, onRetry) {
    el.innerHTML = '';
    el.hidden = false;
    const p = document.createElement('p'); p.className = 'form-error'; p.setAttribute('role', 'alert'); p.textContent = message;
    el.appendChild(p);
    if (onRetry) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn--ghost btn--small'; b.textContent = 'تلاش دوباره';
      b.addEventListener('click', onRetry); el.appendChild(b);
    }
  }

  /* ---------------- shared filters and sizes ---------------- */
  // the catalogue filters: changed by the shop, search, promo slides, density lens and size finder
  const filters = { cat: new Set(), size: new Set(), shaneh: new Set(), design: new Set(), palette: new Set(), priceMax: 60, off: false, collection: null, q: '' };
  // open overlays, top last (owned by js/core/overlays.js, read by popups)
  const stack = [];
  // standard rug sizes, shared by the size finder and the advisor
  const STD = [[1, 1.5], [1.5, 2.25], [2, 3], [2.5, 3.5], [3, 4]];
  const STD_LABEL = ['۱×۱٫۵', '۱٫۵×۲٫۲۵', '۲×۳', '۲٫۵×۳٫۵', '۳×۴'];
  const STD_NICK = ['۱٫۵ متری', '۳ متری', '۶ متری', '۹ متری', '۱۲ متری'];
  function recommend(L, W, type) {
    if (L < W) { const t = L; L = W; W = t; }
    if (type === 'hall') { const len = L - 0.6 >= 4 ? 4 : L - 0.6 >= 3 ? 3 : 2; return { kind: 'kenare', l: len, w: 0.8, label: `۸۰×${fa(len * 100)}`, nick: `کناره ${fa(len)} متری`, idx: len === 4 ? 2 : len === 3 ? 1 : 0 }; }
    const margin = type === 'bed' ? [1.4, 1.0] : type === 'dining' ? [0.5, 0.5] : [0.8, 0.8];
    let best = 0;
    STD.forEach((s, i) => { if (s[1] <= L - margin[0] && s[0] <= W - margin[1]) best = i; });
    return { kind: 'farsh', l: STD[best][1], w: STD[best][0], label: STD_LABEL[best], nick: STD_NICK[best], idx: best };
  }
  // mobile numbers people type in any digits/format → 09xxxxxxxxx (or what they typed, for validation to reject)
  function normMobile(v) { v = toEn(v).replace(/\D/g, ''); if (v.startsWith('98')) v = '0' + v.slice(2); if (v.length === 10 && v[0] === '9') v = '0' + v; return v; }
  const isMobile = (m) => /^09\d{9}$/.test(m);

  Object.assign(App, {
    $, $$, fa, toman, CATS, DESIGNS, SHANEH, products, PAL, byId, DPR, reduced, toEn, normalize, esc, icon, T, pad,
    state, ss, syncBadges, bump, toast, rugOpts, hydrate, rugImgHTML, seg, busy, errorBox, filters, stack, setCatalog,
    minPrice, searchText, matchesQuery, matchOptions, STD, STD_LABEL, STD_NICK, recommend, normMobile, isMobile,
  });
})(window);
