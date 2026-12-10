/* Hero: starts the night-desert scene (js/sky.js), handles skip/replay and the scroll hand-off to the store. */
(function (App) {
  'use strict';
  const { $ } = App;
  // owned by other components; looked up when called, so load order never matters
  const scheduleWelcome = (...a) => App.scheduleWelcome(...a);

  const heroEl = $('#hero'), sky = $('.hero__sky'), nav = $('#nav');
  let hero = null;
  let entered = false;
  function enter() {
    if (entered) return; entered = true;
    document.body.classList.add('is-entered');
    scheduleWelcome();
  }
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scrollY, h = heroEl.offsetHeight;
      const k = Math.min(1, y / h);
      sky.style.transform = `scale(${1 + k * 0.06}) translateY(${k * -4}%)`;
      sky.style.opacity = String(1 - k * 0.65);
      nav.classList.toggle('nav--light', y > h - 70);
      if (y > 40 && !entered) { hero.skip(); enter(); }
    });
  }
  // the exit-intent popup only shows once the visitor is past the intro
  App.isEntered = () => entered;

  Object.assign(App, { enter, onScroll });
  App.init('hero', () => {
    hero = new window.SetareHero({ root: heroEl, glCanvas: $('#hero-gl'), overlay: $('#hero-stars'), onTitle: enter });
    $('#hero-skip').addEventListener('click', () => { hero.skip(); enter(); });
    $('#hero-stars').addEventListener('dblclick', () => hero.replay());
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    // A reload mid-page restores the scroll position a moment after load, without a scroll event,
    // so keep checking briefly; stops as soon as the store is shown.
    addEventListener('load', () => {
      let n = 0;
      const iv = setInterval(() => { onScroll(); if (entered || ++n > 15) clearInterval(iv); }, 200);
    });
    addEventListener('pageshow', onScroll);
  });
})(window.App);
