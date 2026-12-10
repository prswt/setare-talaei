/* Buying-guide cards: each jumps to the matching tool (size finder, density lens, advisor). */
(function (App) {
  'use strict';
  const { $, $$ } = App;

  App.init('journal', () => {
    $$('.post').forEach((p) => p.addEventListener('click', () => { const q = p.querySelector('h3').textContent.includes('اندازه') ? 'size' : null; if (q) { $('#room').scrollIntoView({ behavior: 'smooth' }); $('#room-tabs [data-room=size]').click(); } else if (p.querySelector('h3').textContent.includes('شانه')) $('#density').scrollIntoView({ behavior: 'smooth' }); else App.askInPanel('فرش ماشینی رو چطور بشورم؟'); }));
  });
})(window.App);
