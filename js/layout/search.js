/* Navigation search with live suggestions and keyboard support.
   Suggestions and the final results use the same matching (App.matchesQuery), so they always agree. */
(function (App) {
  'use strict';
  const { $, products, reduced, hydrate, rugImgHTML, filters, matchesQuery } = App;
  // owned by other components; looked up when called, so load order never matters
  const openProduct = (...a) => App.openProduct(...a);
  const renderShop = (...a) => App.renderShop(...a);

  App.init('search', () => {
    const input = $('#search'), pop = $('#search-pop');
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-controls', 'search-pop'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-autocomplete', 'list');
    let hot = -1, results = [];
    const hide = () => { pop.classList.remove('is-open'); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    function render() {
      const q = input.value.trim();
      if (!q) { hide(); return; }
      results = products.filter((p) => matchesQuery(p, q)).slice(0, 6);
      pop.textContent = '';
      if (results.length) {
        results.forEach((p, i) => {
          const b = document.createElement('button');
          b.type = 'button'; b.setAttribute('role', 'option'); b.id = 'sr-' + i; b.dataset.i = i;
          b.setAttribute('aria-selected', i === hot);
          if (i === hot) b.className = 'is-hot';
          b.innerHTML = rugImgHTML(p, 34) + '<span><b></b><small></small></span>';
          b.querySelector('b').textContent = p.title;
          b.querySelector('small').textContent = p.subtitle.join('، ');
          pop.appendChild(b);
        });
        const all = document.createElement('button');
        all.type = 'button'; all.dataset.all = ''; all.style.cssText = 'justify-content:center;color:var(--gold-ink);font-size:14px';
        all.textContent = `همه نتایج برای «${q}»`;
        pop.appendChild(all);
      } else {
        const p = document.createElement('p'); p.className = 'empty';
        p.textContent = `برای «${q}» چیزی نداریم. «افشان»، «کناره» یا «سرمه‌ای» را امتحان کنید.`;
        pop.appendChild(p);
      }
      pop.classList.add('is-open'); input.setAttribute('aria-expanded', 'true');
      if (hot >= 0) input.setAttribute('aria-activedescendant', 'sr-' + hot); else input.removeAttribute('aria-activedescendant');
      hydrate(pop);
    }
    function all() { filters.q = input.value.trim(); hide(); renderShop(true); $('#shop').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }
    input.addEventListener('input', () => { hot = -1; render(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { hot = Math.min(results.length - 1, hot + 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { hot = Math.max(-1, hot - 1); render(); e.preventDefault(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (hot >= 0 && results[hot]) { openProduct(results[hot].id); hide(); } else all(); }
      else if (e.key === 'Escape' && pop.classList.contains('is-open')) { e.stopPropagation(); hide(); }
    });
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-all')) all(); else { openProduct(results[+b.dataset.i].id); hide(); }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.nav__search')) hide(); });
  });
})(window.App);
