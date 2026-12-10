/* Buying-guide cards: each jumps to the matching tool (size finder, density lens, advisor).
   The cards work with a mouse, Enter or Space. */
(function (App) {
  'use strict';
  const { $, $$, reduced } = App;

  App.init('journal', () => {
    const go = (p) => {
      const h = p.querySelector('h3').textContent;
      const behavior = reduced ? 'auto' : 'smooth';
      if (h.includes('اندازه')) { $('#room').scrollIntoView({ behavior }); $('#room-tabs [data-room=size]').click(); }
      else if (h.includes('شانه')) $('#density').scrollIntoView({ behavior });
      else App.askInPanel('فرش ماشینی رو چطور بشورم؟');
    };
    $$('.post').forEach((p) => {
      p.setAttribute('role', 'button'); p.tabIndex = 0;
      p.setAttribute('aria-label', p.querySelector('h3').textContent);
      p.addEventListener('click', () => go(p));
      p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(p); } });
    });
  });
})(window.App);
