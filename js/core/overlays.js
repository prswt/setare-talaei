/* Overlay manager: scrim, open/close with focus return, Escape, and the data-open / data-close / data-go buttons. */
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

  let scrimCb = null;
  function showScrim(on, cb) {
    const s = $('#scrim');
    if (on) { scrimCb = cb || null; s.hidden = false; requestAnimationFrame(() => s.classList.add('is-open')); document.documentElement.style.overflow = 'hidden'; }
    else { s.classList.remove('is-open'); setTimeout(() => { if (!s.classList.contains('is-open')) s.hidden = true; }, 350); document.documentElement.style.overflow = ''; scrimCb = null; }
  }
  function open(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (stack.includes(id)) return;
    const prev = document.activeElement;
    el._return = prev;
    el.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-open')));
    stack.push(id);
    const modalish = id !== 'chat' || innerWidth <= 820;
    if (modalish) showScrim(true);
    setTimeout(() => { const f = el.querySelector('[autofocus], input:not([type=hidden]), button:not(.modal__x):not([data-close])'); if (f && id !== 'product') f.focus({ preventScroll: true }); else el.setAttribute('tabindex', '-1'), el.focus({ preventScroll: true }); }, 60);
  }
  function close(id) {
    const el = document.getElementById(id);
    if (!el || el.hidden) return;
    el.classList.remove('is-open');
    const i = stack.indexOf(id); if (i >= 0) stack.splice(i, 1);
    setTimeout(() => { if (!el.classList.contains('is-open')) el.hidden = true; }, 420);
    if (!stack.some((s) => s !== 'chat' || innerWidth <= 820)) showScrim(false);
    if (el._return && el._return.focus) el._return.focus({ preventScroll: true });
  }

  Object.assign(App, { close, open, showScrim });
  App.init('overlays', () => {
    $('#scrim').addEventListener('click', () => { if (stack.length) close(stack[stack.length - 1]); else if (scrimCb) { scrimCb(); showScrim(false); } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) close(stack[stack.length - 1]); });
    document.addEventListener('click', (e) => {
      const c = e.target.closest('[data-close]');
      if (c) { const host = c.closest('.modal, .drawer, .popup, .chat-panel'); if (host) close(host.id); return; }
      const o = e.target.closest('[data-open]');
      if (!o) return;
      e.preventDefault();
      const what = o.dataset.open;
      if (what === 'cart') { renderCart(); open('cart'); }
      else if (what === 'wish') { renderWish(); open('wish'); }
      else if (what === 'compare') { if (state.compare.length) { renderCompare(); open('compare'); } else toast('هنوز محصولی برای مقایسه انتخاب نکرده‌اید', 'compare'); }
      else if (what === 'account') requireUser(() => { renderAccount(o.dataset.tab || 'home'); open('account'); });
      else if (what === 'chat') openChat();
    });
    $$('[data-go]').forEach((b) => b.addEventListener('click', () => document.getElementById(b.dataset.go).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })));
  });
})(window.App);
