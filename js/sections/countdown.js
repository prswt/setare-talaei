/* Live countdowns for the weekly campaign bar and today's deals. */
(function (App) {
  'use strict';
  const { $, $$, fa, pad } = App;

  function endOfWeek() { const d = new Date(); const add = (5 - d.getDay() + 7) % 7; d.setDate(d.getDate() + add); d.setHours(23, 59, 59, 0); return d; }
  function endOfDay() { const d = new Date(); d.setHours(23, 59, 59, 0); return d; }
  function tick() {
    const now = Date.now();
    $$('[data-countdown]').forEach((el) => {
      const end = el.dataset.countdown === 'campaign' ? endOfWeek() : endOfDay();
      let s = Math.max(0, Math.floor((end - now) / 1000));
      const d = Math.floor(s / 86400); s -= d * 86400;
      const hms = `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
      el.textContent = fa(d > 0 ? `${d} روز و ${hms}` : hms);
    });
  }

  Object.assign(App, { endOfDay, endOfWeek, tick });
  App.init('countdown', () => {
    tick(); setInterval(tick, 1000);
  });
})(window.App);
