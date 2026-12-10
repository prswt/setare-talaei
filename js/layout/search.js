/* Navigation search with live suggestions and keyboard support. */
(function (App) {
  'use strict';
  const { $, products, reduced, toEn, hydrate, rugImgHTML, filters, searchText } = App;
  // owned by other components; looked up when called, so load order never matters
  const openProduct = (...a) => App.openProduct(...a);
  const renderShop = (...a) => App.renderShop(...a);

  App.init('search', () => {
    const input = $('#search'), pop = $('#search-pop');
    let hot = -1, results = [];
    function render() {
      const q = input.value.trim();
      if (!q) { pop.classList.remove('is-open'); return; }
      results = products.filter((p) => searchText(p).includes(q) || toEn(searchText(p)).includes(toEn(q))).slice(0, 6);
      pop.innerHTML = results.length
        ? results.map((p, i) => `<button type="button" role="option" data-i="${i}" class="${i === hot ? 'is-hot' : ''}">${rugImgHTML(p, 34)}<span><b>${p.title}</b><small>${p.subtitle.join('، ')}</small></span></button>`).join('') + `<button type="button" data-all style="justify-content:center;color:var(--gold-ink);font-size:14px">همه نتایج برای «${q}»</button>`
        : `<p class="empty">برای «${q}» چیزی نداریم. «افشان»، «کناره» یا «سرمه‌ای» را امتحان کنید.</p>`;
      pop.classList.add('is-open'); hydrate(pop);
    }
    function all() { filters.q = input.value.trim(); pop.classList.remove('is-open'); renderShop(true); $('#shop').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }
    input.addEventListener('input', () => { hot = -1; render(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { hot = Math.min(results.length - 1, hot + 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { hot = Math.max(-1, hot - 1); render(); e.preventDefault(); }
      else if (e.key === 'Enter') { if (hot >= 0) { openProduct(results[hot].id); pop.classList.remove('is-open'); } else all(); }
      else if (e.key === 'Escape') pop.classList.remove('is-open');
    });
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-all')) all(); else { openProduct(results[+b.dataset.i].id); pop.classList.remove('is-open'); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.nav__search')) pop.classList.remove('is-open'); });
  });
})(window.App);
