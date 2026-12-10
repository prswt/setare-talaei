/* Core: the shared App namespace, helpers, persisted state, toasts, rug images, and pieces several components use. */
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

  const { fa, toman, CATS, DESIGNS, SHANEH, products } = window.ST;
  const PAL = window.Loom.PALETTES;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toEn = (s) => String(s).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const icon = (id, cls) => `<svg${cls ? ` class="${cls}"` : ''}><use href="#i-${id}"/></svg>`;
  const T = (n) => `${toman(n)} <small>تومان</small>`;

  /* ---------------- state ---------------- */
  const KEY = 'setare-v1';
  const state = Object.assign({ cart: [], wish: [], compare: [], user: null, wallet: 0, tx: [], orders: [], stars: 0, coupon: null }, load());
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable: keep in memory */ } syncBadges(); }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }

  function syncBadges() {
    const n = { cart: state.cart.reduce((a, i) => a + i.qty, 0), wish: state.wish.length, compare: state.compare.length };
    $$('[data-count]').forEach((b) => { const v = n[b.dataset.count]; b.textContent = v ? fa(v) : ''; b.classList.toggle('is-on', !!v); });
    $$('[data-wallet]').forEach((el) => { el.textContent = toman(state.wallet); });
  }
  function bump(kind) { $$(`[data-count="${kind}"]`).forEach((b) => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); }

  function toast(msg, ic) {
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = icon(ic || 'check') + `<span>${msg}</span>`;
    $('#toasts').appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 320); }, 2600);
  }
  const pad = (n) => String(n).padStart(2, '0');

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
  function rugImgHTML(p, w, palette, cls) { return `<img alt="${p.title}" data-rug="${p.id}" data-w="${w}"${palette ? ` data-pal="${palette}"` : ''}${cls ? ` class="${cls}"` : ''}>`; }

  /* ---------------- shared UI and data ---------------- */
  function seg(el, onPick) {
    const pill = document.createElement('span'); pill.className = 'seg__pill'; el.prepend(pill);
    const btns = $$('button', el);
    function place(b) { pill.style.left = b.offsetLeft + 'px'; pill.style.width = b.offsetWidth + 'px'; }
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((x) => { x.classList.toggle('is-active', x === b); x.setAttribute('aria-selected', x === b); });
      place(b); onPick(b);
    }));
    const init = () => place(btns.find((b) => b.classList.contains('is-active')) || btns[0]);
    requestAnimationFrame(init); document.fonts && document.fonts.ready.then(init); addEventListener('resize', init);
  }
  // the catalogue filters: changed by the shop, search, promo slides, density lens and size finder
  const filters = { cat: new Set(), size: new Set(), shaneh: new Set(), design: new Set(), palette: new Set(), priceMax: 60, off: false, collection: null, q: '' };
  // open overlays, top last (owned by js/core/overlays.js, read by popups)
  const stack = [];
  function minPrice(p) { return Math.min.apply(null, p.sizes.map((s, i) => p.finalPrice(i))); }
  function searchText(p) { return [p.title, p.name, CATS[p.cat].name, DESIGNS[p.design], PAL[p.palette].name, p.shaneh ? fa(p.shaneh) : '', p.collection || ''].join(' '); }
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

  Object.assign(App, { $, $$, fa, toman, CATS, DESIGNS, SHANEH, products, PAL, byId, DPR, reduced, toEn, icon, T, pad, state, save, ss, syncBadges, bump, toast, rugOpts, hydrate, rugImgHTML, seg, filters, stack, minPrice, searchText, STD, STD_LABEL, STD_NICK, recommend });
})(window);
