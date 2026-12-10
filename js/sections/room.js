/* Room visualizer: sample room, the customer's own photo, and the size finder. */
(function (App) {
  'use strict';
  const DPR = () => App.DPR;
  const { $, $$, fa, esc, byId, PAL, reduced, toEn, rugOpts, hydrate, rugImgHTML, seg, filters, recommend, toast } = App;
  // owned by other components; looked up when called, so load order never matters
  const openProduct = (...a) => App.openProduct(...a);
  const renderShop = (...a) => App.renderShop(...a);

  // the product, size and colour shown in the room; "buy" opens exactly this option
  const room = { pid: 'st100', size: 2, pal: null, mode: 'demo', ph: { x: 0, y: 0 } };
  let roomList = [];   // filled once the catalogue has loaded
  function roomPick(id, size, pal) {
    const p = byId[id]; if (!p) return;
    if (!roomList.includes(p)) roomList.unshift(p);
    room.pid = id;
    room.size = Number.isInteger(size) && p.sizes[size] ? size : p.defaultSize;
    room.pal = p.colors.includes(pal) ? pal : p.palette;
    renderRoomPanel(); placeRug();
  }
  function renderRoomPanel() {
    const box = $('#room-rugs');
    box.innerHTML = roomList.slice(0, 10).map((p) => `<button type="button" data-rp="${esc(p.id)}" class="${p.id === room.pid ? 'is-on' : ''}" aria-pressed="${p.id === room.pid}" aria-label="${esc(p.title)}">${rugImgHTML(p, 40)}</button>`).join('');
    hydrate(box);
    $$('button', box).forEach((b) => b.addEventListener('click', () => roomPick(b.dataset.rp)));
    const p = byId[room.pid];
    const sz = $('#room-sizes');
    sz.innerHTML = p.sizes.map((s, i) => `<button type="button" data-rs="${i}" class="${i === room.size ? 'is-on' : ''}" aria-pressed="${i === room.size}">${esc(s.label)}</button>`).join('');
    $$('button', sz).forEach((b) => b.addEventListener('click', () => { room.size = +b.dataset.rs; renderRoomPanel(); placeRug(); }));
  }
  function placeRug() {
    const p = byId[room.pid], s = p.sizes[room.size];
    // The image follows the chosen option's real width × length (plus the fringe the loom draws at both
    // ends: 6% of the width each), so a 200×300 and a 250×350 look as different as they are.
    const fringe = 0.12, aspect = s.l / s.w + fringe;
    const src = window.Loom.rugURL(rugOpts(p, 300, room.pal, { height: Math.round(300 * DPR() * aspect) }));
    const stage = $('#room-stage');
    const img = $('#scene-rug');
    img.src = src; img.alt = `${p.title}، ${s.label}، ${PAL[room.pal].name}`;
    const Sw = stage.clientWidth;
    const m = Sw * 0.16; // pixels per metre at the back wall
    // the floor plane shares the wall's scale at the skirting line, so metres map straight to pixels
    const bodyW = (s.w / 100) * m, imgH = bodyW * aspect;
    const depthM = 0.4 + s.w / 100 / 2; // laid lengthwise, tucked just under the sofa's front legs
    img.style.setProperty('--rug-w', bodyW + 'px');
    img.style.setProperty('--rug-rot', '90deg');
    img.style.top = (depthM * m - imgH / 2) + 'px';
    $('#photo-rug-img').src = src;
  }
  function applyPhoto() {
    const s = +$('#ph-scale').value / 100, tilt = +$('#ph-tilt').value, rot = +$('#ph-rot').value;
    $('#photo-rug').style.transform = `translate(-50%, -50%) translate(${room.ph.x}px, ${room.ph.y}px) perspective(900px) rotateX(${tilt}deg) rotateZ(${rot + 90}deg) scale(${s})`;
  }
  function setRoomMode(mode) {
    room.mode = mode;
    $('#scene').hidden = mode !== 'demo';
    $('#photo-stage').hidden = mode !== 'photo';
    $('#size-stage').hidden = mode !== 'size';
    $$('#room-panel [data-for]').forEach((g) => { g.hidden = !g.dataset.for.split(' ').includes(mode); });
    if (mode === 'size') sizeFinder();
    if (mode === 'photo') applyPhoto();
  }
  function sizeFinder() {
    let L = parseFloat(toEn($('#room-l').value)) || 5, W = parseFloat(toEn($('#room-w').value)) || 4;
    L = Math.min(12, Math.max(2, L)); W = Math.min(10, Math.max(1.5, W));
    const type = ($('#room-type .is-on') || {}).dataset ? $('#room-type .is-on').dataset.type : 'living';
    const r = recommend(L, W, type);
    const RL = Math.max(L, W), RW = Math.min(L, W);
    const sc = Math.min(360 / RL, 260 / RW), ox = (420 - RL * sc) / 2, oy = (320 - RW * sc) / 2;
    const rx = ox + (RL - r.l) / 2 * sc, ry = oy + (RW - r.w) / 2 * sc + (type === 'living' ? 12 : 0);
    const p = byId[r.kind === 'kenare' ? 'st116' : 'st100'];
    const src = window.Loom.rugURL(Object.assign(rugOpts(p, 120), { fringe: false, width: 240, height: Math.round(240 * r.l / r.w) }));
    const cx = rx + r.l * sc / 2, cy = ry + r.w * sc / 2;
    let furn = '';
    if (type === 'living') furn = `<rect x="${ox + RL * sc / 2 - 1.1 * sc}" y="${oy + 6}" width="${2.2 * sc}" height="${0.85 * sc}" rx="8" fill="#8d9097"/><text x="${ox + RL * sc / 2}" y="${oy + 6 + 0.5 * sc}" fill="#fff" font-size="11" text-anchor="middle">مبل</text>`;
    if (type === 'bed') furn = `<rect x="${ox + 6}" y="${oy + RW * sc / 2 - 0.9 * sc}" width="${2 * sc}" height="${1.8 * sc}" rx="6" fill="#d8cbb3"/><text x="${ox + 6 + sc}" y="${oy + RW * sc / 2 + 4}" font-size="11" text-anchor="middle" fill="#171a33">تخت</text>`;
    if (type === 'dining') furn = `<rect x="${cx - 0.9 * sc}" y="${cy - 0.45 * sc}" width="${1.8 * sc}" height="${0.9 * sc}" rx="4" fill="#7b5236"/>`;
    $('#plan').innerHTML = `
      <rect x="${ox}" y="${oy}" width="${RL * sc}" height="${RW * sc}" fill="#efe7d8" stroke="#ecd093" stroke-width="3" rx="2"/>
      <g transform="translate(${cx} ${cy}) rotate(90) translate(${-r.w * sc / 2} ${-r.l * sc / 2})"><image href="${src}" width="${r.w * sc}" height="${r.l * sc}" preserveAspectRatio="none" opacity=".95"/></g>
      ${furn}
      <text x="${ox + RL * sc / 2}" y="${oy + RW * sc + 20}" fill="#ecd093" font-size="13" text-anchor="middle">${fa(RL)} متر</text>
      <text x="${ox - 10}" y="${oy + RW * sc / 2}" fill="#ecd093" font-size="13" text-anchor="middle" transform="rotate(-90 ${ox - 10} ${oy + RW * sc / 2})">${fa(RW)} متر</text>`;
    $('#size-result').innerHTML = `پیشنهاد ما<b>${r.nick} (${r.label})</b>${type === 'hall' ? 'دو طرف کناره حدود ۳۰ سانت جا می‌ماند.' : type === 'bed' ? 'دو سوم پایینی تخت روی فرش قرار می‌گیرد.' : type === 'dining' ? 'صندلی‌ها حتی وقتی عقب کشیده شوند، روی فرش می‌مانند.' : 'دور تا دور فرش حدود ۴۰ سانت تا دیوار فاصله می‌ماند.'}
      <button class="btn btn--gold btn--small btn--block" type="button" id="size-go">دیدن ${r.kind === 'kenare' ? 'کناره‌های' : 'فرش‌های'} ${r.label}</button>`;
    $('#size-go').addEventListener('click', () => {
      filters.cat.clear(); filters.cat.add(r.kind); filters.size.clear(); filters.size.add(r.kind === 'kenare' ? `۸۰×${fa(r.l * 100)}` : r.label);
      renderShop(true); $('#shop').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });
  }

  Object.assign(App, { applyPhoto, placeRug, renderRoomPanel, roomPick, setRoomMode, sizeFinder });
  App.init('room', () => {
    roomList = ['st100', 'st101', 'st102', 'st103', 'st104', 'st106', 'st107', 'st112', 'st114', 'st116'].map((id) => byId[id]).filter(Boolean);
    if (!byId[room.pid] && roomList[0]) room.pid = roomList[0].id;
    room.pal = byId[room.pid].palette;
    if (!byId[room.pid].sizes[room.size]) room.size = byId[room.pid].defaultSize;
    renderRoomPanel(); placeRug();
    let rz = 0;
    addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(placeRug); });
    $$('#sofa-colors button').forEach((b) => b.addEventListener('click', () => { $$('#sofa-colors button').forEach((x) => x.classList.toggle('is-active', x === b)); $('#scene').style.setProperty('--sofa', b.dataset.sofa); }));
    $$('#floor-types button').forEach((b) => b.addEventListener('click', () => { $$('#floor-types button').forEach((x) => x.classList.toggle('is-on', x === b)); $('#floor').dataset.floor = b.dataset.floor; }));
    seg($('#room-tabs'), (b) => setRoomMode(b.dataset.room));
    $('#room-buy').addEventListener('click', () => openProduct(room.pid, { size: room.size, palette: room.pal }));
    // window sky
    const ws = $('#window-sky'), wc = ws.getContext('2d');
    const g = wc.createLinearGradient(0, 0, 0, 150); g.addColorStop(0, '#060a22'); g.addColorStop(1, '#2a2b52'); wc.fillStyle = g; wc.fillRect(0, 0, 220, 150);
    for (let i = 0; i < 90; i++) { wc.fillStyle = `rgba(255,248,230,${Math.random() * 0.8 + 0.2})`; wc.fillRect(Math.random() * 220, Math.random() * 110, Math.random() < 0.1 ? 2 : 1, Math.random() < 0.1 ? 2 : 1); }
    wc.fillStyle = '#16121f'; wc.beginPath(); wc.moveTo(0, 150); wc.quadraticCurveTo(60, 105, 120, 128); wc.quadraticCurveTo(170, 140, 220, 112); wc.lineTo(220, 150); wc.fill();
    // photo mode
    // the visitor's own photo: images only, at most 15 MB; the previous object URL is released each time
    const MAX = 15 * 1024 * 1024, TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif'];
    const bg = $('#photo-bg');
    let photoURL = null;
    const release = () => { if (photoURL) { URL.revokeObjectURL(photoURL); photoURL = null; } };
    const showEmpty = () => { $('#photo-empty').hidden = false; $('#photo-rug').hidden = true; bg.removeAttribute('src'); };
    bg.addEventListener('load', () => { $('#photo-empty').hidden = true; $('#photo-rug').hidden = false; applyPhoto(); });
    bg.addEventListener('error', () => { if (!photoURL) return; release(); showEmpty(); toast('این عکس باز نشد. یک عکس JPG یا PNG دیگر امتحان کنید.', 'close'); });
    const onFile = (input) => {
      const f = input.files && input.files[0];
      input.value = '';   // choosing the same file again still fires "change"
      if (!f) return;
      if (!TYPES.includes(f.type) && !/^image\//.test(f.type)) { toast('فقط عکس (JPG، PNG یا WebP) را می‌شود گذاشت.', 'close'); return; }
      if (f.size > MAX) { toast('عکس بزرگ‌تر از ۱۵ مگابایت است. عکس کوچک‌تری انتخاب کنید.', 'close'); return; }
      release();
      photoURL = URL.createObjectURL(f);
      bg.src = photoURL;
    };
    $('#photo-input').addEventListener('change', (e) => onFile(e.target));
    $('#photo-input-2').addEventListener('change', (e) => onFile(e.target));
    addEventListener('pagehide', release);
    ['ph-scale', 'ph-tilt', 'ph-rot'].forEach((id) => $('#' + id).addEventListener('input', applyPhoto));
    const pr = $('#photo-rug');
    let drag = null;
    pr.addEventListener('pointerdown', (e) => { drag = { x: e.clientX - room.ph.x, y: e.clientY - room.ph.y }; pr.setPointerCapture(e.pointerId); });
    pr.addEventListener('pointermove', (e) => { if (!drag) return; room.ph.x = e.clientX - drag.x; room.ph.y = e.clientY - drag.y; applyPhoto(); });
    pr.addEventListener('pointerup', () => { drag = null; });
    // size finder
    ['room-l', 'room-w'].forEach((id) => $('#' + id).addEventListener('input', sizeFinder));
    $$('#room-type button').forEach((b) => b.addEventListener('click', () => { $$('#room-type button').forEach((x) => x.classList.toggle('is-on', x === b)); sizeFinder(); }));
    setRoomMode('demo');
  });
})(window.App);
