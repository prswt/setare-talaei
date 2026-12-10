/* Loyalty club section: the star background with one small constellation per tier. */
(function (App) {
  'use strict';
  const { $, DPR } = App;

  App.init('club', () => {
    const cv = $('#club-sky'), ctx = cv.getContext('2d');
    function draw() {
      const w = cv.clientWidth, h = cv.clientHeight; cv.width = w * DPR; cv.height = h * DPR; ctx.scale(DPR, DPR);
      let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let i = 0; i < w * h / 2600; i++) { ctx.fillStyle = `rgba(255,246,225,${0.15 + r() * 0.6})`; const z = r() < 0.08 ? 1.6 : 0.9; ctx.beginPath(); ctx.arc(r() * w, r() * h, z, 0, Math.PI * 2); ctx.fill(); }
      // three little constellations, one per tier
      ctx.strokeStyle = 'rgba(236,208,147,.35)'; ctx.lineWidth = 1;
      [[0.82, 0.18, 3], [0.5, 0.12, 5], [0.16, 0.2, 8]].forEach((c) => {
        const cx = c[0] * w, cy = c[1] * h, n = c[2], R = 26 + n * 2; ctx.beginPath();
        for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.7; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
        for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; ctx.fillStyle = 'rgba(255,240,205,.9)'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.7, 1.8, 0, Math.PI * 2); ctx.fill(); }
      });
    }
    draw(); addEventListener('resize', () => { ctx.setTransform(1, 0, 0, 1, 0, 0); draw(); });
  });
})(window.App);
