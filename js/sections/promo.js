/* Promo banner slider (autoplay, dots, pause, swipe) and collection links. */
(function (App) {
  'use strict';
  const { $, $$, icon, filters } = App;
  // owned by other components; looked up when called, so load order never matters
  const renderShop = (...a) => App.renderShop(...a);

  App.init('promo', () => {
    const slides = $$('.slide'), dots = $$('#promo-dots button'), dotsWrap = $('#promo-dots');
    const MS = 6500; document.documentElement.style.setProperty('--slide-ms', MS + 'ms');
    let i = 0, timer = null, paused = false;
    function go(n) {
      slides[i].classList.remove('is-active'); dots[i].classList.remove('is-active');
      i = (n + slides.length) % slides.length;
      slides[i].classList.add('is-active');
      dots[i].classList.remove('is-active'); void dots[i].offsetWidth; dots[i].classList.add('is-active');
      dots.forEach((d, k) => d.setAttribute('aria-selected', k === i));
      schedule();
    }
    function schedule() { clearTimeout(timer); if (!paused) timer = setTimeout(() => go(i + 1), MS); }
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
    $('#promo-pause').addEventListener('click', (e) => {
      paused = !paused; dotsWrap.classList.toggle('is-paused', paused);
      e.currentTarget.innerHTML = icon(paused ? 'play' : 'pause');
      e.currentTarget.setAttribute('aria-label', paused ? 'پخش اسلایدر' : 'توقف اسلایدر');
      if (paused) clearTimeout(timer); else go(i + 1);
    });
    let sx = null;
    const track = $('#promo-track');
    track.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    track.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(i + (dx > 0 ? 1 : -1)); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else schedule(); });
    schedule();
    $$('[data-collection]').forEach((a) => a.addEventListener('click', () => { filters.collection = a.dataset.collection; renderShop(true); }));
  });
})(window.App);
