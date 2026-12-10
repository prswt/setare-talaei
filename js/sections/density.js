/* Knot-density lens: shows a 10 cm patch of the medallion at 700–1500 shaneh. */
(function (App) {
  'use strict';
  const { $, fa, SHANEH, DPR, filters } = App;
  // owned by other components; looked up when called, so load order never matters
  const renderShop = (...a) => App.renderShop(...a);

  App.init('density', () => {
    const cv = $('#den-canvas'), ctx = cv.getContext('2d');
    const S = 440 * DPR; cv.width = cv.height = S;
    const src = window.Loom.weaveRug({ design: 'toranj', palette: 'laki', seed: 11, width: 600, height: 900, texture: false, fringe: false });
    const levels = [700, 1000, 1200, 1500];
    const small = document.createElement('canvas'), sc = small.getContext('2d');
    function draw(idx) {
      const sh = levels[idx], n = Math.round(sh / 35);
      small.width = small.height = n;
      sc.imageSmoothingEnabled = true; sc.imageSmoothingQuality = 'high';
      // a 10×10 cm window onto the medallion's edge
      sc.drawImage(src, 215, 255, 170, 170, 0, 0, n, n);
      const d = sc.getImageData(0, 0, n, n).data;
      ctx.fillStyle = '#2a1c14'; ctx.fillRect(0, 0, S, S);
      const k = S / n, r = k * 0.28;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        const j = ((x * 7 + y * 13) % 9) - 4;
        ctx.fillStyle = `rgb(${d[i] + j},${d[i + 1] + j},${d[i + 2] + j})`;
        const px = x * k + k * 0.06, py = y * k + k * 0.06, w = k * 0.88;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px, py, w, w, r) : ctx.rect(px, py, w, w); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.fillRect(px + w * 0.2, py + w * 0.12, w * 0.6, w * 0.12);
        ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(px + w * 0.1, py + w * 0.78, w * 0.8, w * 0.1);
      }
      const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.52);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
      $('#den-shaneh').textContent = fa(sh); $('#den-tarakom').textContent = fa(SHANEH[sh]); $('#den-knots').textContent = fa(n);
      $('#den-shop').textContent = `فرش‌های ${fa(sh)} شانه`; $('#den-shop').dataset.sh = sh;
    }
    const range = $('#den-range');
    range.addEventListener('input', () => draw(+range.value));
    $('#den-shop').addEventListener('click', () => { filters.shaneh.clear(); filters.shaneh.add(+$('#den-shop').dataset.sh); filters.cat.clear(); renderShop(true); });
    draw(2);
  });
})(window.App);
