/* Overlay manager: every modal, drawer, popup, the chat panel and the phone filter sheet are "layers".
   The top modal layer traps focus, everything behind it is made inert (no clicks, no tabbing, hidden from
   screen readers), Escape closes only the top layer, and focus goes back to whatever opened it.
   Also handles the data-open / data-close / data-go buttons. */
(function (App) {
  'use strict';
  const { $, $$, reduced, state, toast, stack } = App;
  // owned by other components; looked up when called, so load order never matters
  const openChat = (...a) => App.openChat(...a);
  const renderAccount = (...a) => App.renderAccount(...a);
  const renderCart = (...a) => App.renderCart(...a);
  const renderCompare = (...a) => App.renderCompare(...a);
  const renderWish = (...a) => App.renderWish(...a);
  const requireUser = (...a) => App.requireUser(...a);

  const layers = [];   // { id, el, modal, hide, returnTo }, top last; `stack` mirrors the ids for older readers
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  let scrimCb = null;
  function showScrim(on, cb) {
    const s = $('#scrim');
    if (on) { scrimCb = cb || null; s.hidden = false; requestAnimationFrame(() => s.classList.add('is-open')); document.documentElement.style.overflow = 'hidden'; }
    else { s.classList.remove('is-open'); setTimeout(() => { if (!s.classList.contains('is-open')) s.hidden = true; }, 350); document.documentElement.style.overflow = ''; scrimCb = null; }
  }
  const isModal = (id) => id !== 'chat' || innerWidth <= 820;
  const topModal = () => { for (let i = layers.length - 1; i >= 0; i--) if (layers[i].modal) return layers[i]; return null; };

  // everything except the top modal layer (plus the toasts and scrim) becomes inert
  function syncInert() {
    const top = topModal();
    Array.from(document.body.children).forEach((el) => {
      // toasts, the scrim and the compare tray stay usable over an open sheet, as they were before layers existed
      if (el.tagName === 'SCRIPT' || el.id === 'toasts' || el.id === 'scrim' || el.id === 'compare-tray' || (el.tagName === 'svg')) return;
      const shouldBeInert = !!top && el !== top.el;
      if (shouldBeInert) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    });
  }
  function focusables(el) { return $$(FOCUSABLE, el).filter((f) => f.offsetParent !== null || f === document.activeElement); }
  function focusFirst(layer) {
    const el = layer.el;
    const f = el.querySelector('[autofocus]') || (layer.id === 'product' ? null : focusables(el).find((x) => !x.matches('.modal__x, [data-close]')));
    if (f) f.focus({ preventScroll: true }); else { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
  }

  function push(layer) {
    if (layers.some((l) => l.id === layer.id)) return false;
    layer.returnTo = layer.returnTo || document.activeElement;
    layers.push(layer); stack.push(layer.id);
    if (layer.modal) { showScrim(true); }
    syncInert();
    setTimeout(() => { if (layers.includes(layer)) focusFirst(layer); }, 60);
    return true;
  }
  function pop(id) {
    const i = layers.findIndex((l) => l.id === id);
    if (i < 0) return;
    const layer = layers[i];
    layers.splice(i, 1); stack.splice(stack.indexOf(id), 1);
    layer.hide();
    if (!layers.some((l) => l.modal)) showScrim(false);
    syncInert();
    // back to what opened it; if that was re-rendered away, the layer below, else the page
    const r = layer.returnTo;
    const below = topModal();
    if (r && r.isConnected && !r.closest('[inert]') && r !== document.body) r.focus({ preventScroll: true });
    else if (below) focusFirst(below);
    else { const main = $('#main'); main.setAttribute('tabindex', '-1'); main.focus({ preventScroll: true }); }
  }

  function open(id, opts) {
    const el = document.getElementById(id);
    if (!el) return;
    const ok = push({
      id, el, modal: isModal(id), returnTo: opts && opts.returnTo,
      hide: () => { el.classList.remove('is-open'); setTimeout(() => { if (!el.classList.contains('is-open')) el.hidden = true; }, 420); },
    });
    if (!ok) return;
    el.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-open')));
  }
  function close(id) { pop(id); }
  // a layer whose showing/hiding is handled by its owner (the phone filter sheet)
  function pushLayer(layer) { return push(Object.assign({ modal: true }, layer)); }
  const isOpen = (id) => layers.some((l) => l.id === id);

  Object.assign(App, { close, open, showScrim, pushLayer, isOpen, syncInert });
  App.init('overlays', () => {
    $('#scrim').addEventListener('click', () => { if (layers.length) pop(layers[layers.length - 1].id); else if (scrimCb) { scrimCb(); showScrim(false); } });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && layers.length) { e.preventDefault(); pop(layers[layers.length - 1].id); return; }
      if (e.key !== 'Tab') return;
      const top = topModal(); if (!top) return;
      const f = focusables(top.el); if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1];
      if (!top.el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    // the chat panel is a modal only on phones; keep that right if the window is resized while it's open
    addEventListener('resize', () => { const c = layers.find((l) => l.id === 'chat'); if (c && c.modal !== isModal('chat')) { c.modal = isModal('chat'); showScrim(layers.some((l) => l.modal)); syncInert(); } });
    document.addEventListener('click', (e) => {
      const c = e.target.closest('[data-close]');
      if (c) { const host = c.closest('.modal, .drawer, .popup, .chat-panel'); if (host) close(host.id); return; }
      const o = e.target.closest('[data-open]');
      if (!o) return;
      e.preventDefault();
      const what = o.dataset.open;
      if (what === 'cart') { renderCart(); open('cart', { returnTo: o }); }
      else if (what === 'wish') { renderWish(); open('wish', { returnTo: o }); }
      else if (what === 'compare') { if (state.compare.length) { renderCompare(); open('compare', { returnTo: o }); } else toast('هنوز محصولی برای مقایسه انتخاب نکرده‌اید', 'compare'); }
      else if (what === 'account') requireUser(() => { renderAccount(o.dataset.tab || 'home'); open('account', { returnTo: o }); }, o);
      else if (what === 'chat') openChat(o);
    });
    $$('[data-go]').forEach((b) => b.addEventListener('click', () => document.getElementById(b.dataset.go).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })));
  });
})(window.App);
