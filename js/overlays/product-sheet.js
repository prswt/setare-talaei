/* Product sheet: colour and size variants, zoom loupe, quantity, add to cart, buy now. */
(function (App) {
  'use strict';
  const { $, $$, fa, esc, toman, CATS, DESIGNS, PAL, byId, reduced, icon, T, state, rugOpts, hydrate, rugImgHTML, seg } = App;
  // owned by other components; looked up when called, so load order never matters
  const addToCart = (...a) => App.addToCart(...a);
  const close = (...a) => App.close(...a);
  const open = (...a) => App.open(...a);
  const roomPick = (...a) => App.roomPick(...a);
  const startCheckout = (...a) => App.startCheckout(...a);
  const toggleCompare = (...a) => App.toggleCompare(...a);
  const toggleWish = (...a) => App.toggleWish(...a);

  const REVIEWS = [
    ['مریم، شیراز', 'رنگش دقیقاً همانی بود که در عکس دیدم. پرزها نرم است و بوی نامطبوعی نداشت.'],
    ['حمید، تبریز', 'سه روزه رسید و بسته‌بندی محکم بود. قبلش با «دیدن در فضا» اندازه را امتحان کردیم و درست درآمد.'],
    ['نرگس، تهران', 'برای پذیرایی گرفتم؛ کنار مبل طوسی خیلی خوب نشسته. قسطی خریدم و راحت بود.'],
  ];
  let pdState = null;
  function openProduct(id, o) {
    const p = byId[id]; if (!p) return;
    o = o || {};
    // keep the size and colour the visitor already picked (card, room, advisor), when they're valid for this product
    const size = Number.isInteger(o.size) && p.sizes[o.size] ? o.size : p.defaultSize;
    pdState = { p, size, pal: p.colors.includes(o.palette) ? o.palette : p.palette, qty: 1, tab: o.tab || 'img' };
    renderProduct();
    open('product');
  }
  function renderProduct() {
    const { p, size, pal, tab } = pdState;
    const el = $('#product');
    const s = p.sizes[size];
    const price = p.price(size), fin = p.finalPrice(size);
    const wish = state.wish.includes(p.id), cmp = state.compare.includes(p.id);
    el.innerHTML = `
      <button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <div class="pd">
        <div class="pd__gallery">
          <div class="pd__tabs"><div class="seg" role="tablist" id="pd-tabs">
            <button type="button" role="tab" data-t="img" class="${tab === 'img' ? 'is-active' : ''}">تصویر</button>
            <button type="button" role="tab" data-t="room" data-manual>در اتاق من</button>
          </div></div>
          <div class="pd__view" id="pd-view"></div>
        </div>
        <div class="pd__info">
          <p class="crumbs">${esc(CATS[p.cat].plural)}${p.collection ? ` / کلکسیون ${esc(p.collection)}` : ''}</p>
          <div>
            <h2 class="pd__title" id="pd-title">${esc(p.title)}</h2>
            <div class="pd__line"><span class="rating">${icon('star')}${fa(p.rating)} از ${fa(p.reviews)} نظر</span><span>${fa(p.sold.toLocaleString('en-US').replace(/,/g, '٬'))} خرید موفق</span>${p.shaneh ? `<span>${fa(p.shaneh)} شانه، تراکم ${fa(p.density)}</span>` : ''}</div>
          </div>
          <div><p class="pd__label">رنگ زمینه <span>${esc(PAL[pal].name)}</span></p>
            <div class="variants">${p.colors.map((c) => `<button type="button" data-pal="${esc(c)}" class="${c === pal ? 'is-on' : ''}" aria-label="${esc(PAL[c].name)}" aria-pressed="${c === pal}">${rugImgHTML(p, 50, c)}</button>`).join('')}</div></div>
          <div><p class="pd__label">ابعاد <span>${esc(s.label)} سانتی‌متر${s.nick ? `، ${esc(s.nick)}` : ''}</span></p>
            <div class="sizes">${p.sizes.map((z, i) => `<button type="button" data-size="${i}" class="${i === size ? 'is-on' : ''}" aria-pressed="${i === size}"${z.available === false ? ' disabled' : ''}>${esc(z.label)}<small>${z.available === false ? 'ناموجود' : toman(p.finalPrice(i))}</small></button>`).join('')}</div></div>
          <div class="pd__price">${p.off ? `<span class="tag tag--off">${fa(p.off)}٪</span><s>${toman(price)}</s>` : ''}<b>${T(fin)}</b></div>
          <p class="installment">یا <b>۴ قسط ${toman(Math.ceil(fin / 4 / 1000) * 1000)} تومانی</b> با اسنپ‌پی یا دی‌جی‌پی، بدون ضامن</p>
          <div class="pd__buy">
            <div class="stepper" style="margin:0"><button type="button" data-q="1" aria-label="یکی بیشتر">${icon('plus')}</button><span id="pd-qty">${fa(pdState.qty)}</span><button type="button" data-q="-1" aria-label="یکی کمتر">${icon('minus')}</button></div>
            <button class="btn btn--gold" type="button" id="pd-add"${s.available === false ? ' disabled' : ''}>${icon('bag')}${s.available === false ? 'این اندازه ناموجود است' : 'افزودن به سبد'}</button>
            <button class="icon-btn${wish ? ' is-on' : ''}" type="button" data-wish-btn="${esc(p.id)}" aria-label="علاقه‌مندی" aria-pressed="${wish}">${icon(wish ? 'heart-fill' : 'heart')}</button>
            <button class="icon-btn${cmp ? ' is-on' : ''}" type="button" id="pd-cmp" aria-label="مقایسه" aria-pressed="${cmp}">${icon('compare')}</button>
          </div>
          <button class="btn btn--navy" type="button" id="pd-buy"${s.available === false ? ' disabled' : ''}>خرید فوری</button>
          <p class="ship-note">${icon('truck')}${fin >= 5e6 ? 'ارسال رایگان' : 'ارسال با پست پیشتاز'}؛ تهران فردا، شهرهای دیگر ۲ تا ۴ روز کاری</p>
          <dl class="specs">
            ${p.shaneh ? `<div><dt>شانه</dt><dd>${fa(p.shaneh)}</dd></div><div><dt>تراکم</dt><dd>${fa(p.density)}</dd></div>` : ''}
            <div><dt>طرح</dt><dd>${esc(DESIGNS[p.design])}</dd></div><div><dt>رنگ زمینه</dt><dd>${esc(PAL[pal].name)}</dd></div>
            <div><dt>جنس</dt><dd>${esc(p.material)}</dd></div><div><dt>محل تولید</dt><dd>کاشان</dd></div>
            ${p.cat === 'farsh' || p.cat === 'kenare' ? '<div><dt>ارتفاع پرز</dt><dd>۱۰ میلی‌متر</dd></div><div><dt>پشت فرش</dt><dd>ضدحساسیت</dd></div>' : ''}
            ${p.cat === 'rufarshi' ? '<div><dt>شست‌وشو</dt><dd>ماشین لباسشویی</dd></div>' : ''}
          </dl>
          <div class="reviews"><p class="pd__label">نظر خریداران <span>نمونه</span></p>${REVIEWS.map((r) => `<div class="review"><b>${esc(r[0])}</b> <span class="rating">${icon('star')}${fa(5)}</span><p>${esc(r[1])}</p></div>`).join('')}</div>
        </div>
      </div>`;
    hydrate(el);
    renderView();
    seg($('#pd-tabs', el), (b) => {
      if (b.dataset.t === 'room') { close('product'); roomPick(p.id, pdState.size, pdState.pal); $('#room').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); return; }
      pdState.tab = b.dataset.t; renderView();
    });
    $$('.variants button', el).forEach((b) => b.addEventListener('click', () => { pdState.pal = b.dataset.pal; renderProduct(); }));
    $$('.sizes button', el).forEach((b) => b.addEventListener('click', () => { pdState.size = +b.dataset.size; renderProduct(); }));
    $$('[data-q]', el).forEach((b) => b.addEventListener('click', () => { pdState.qty = Math.max(1, Math.min(9, pdState.qty + +b.dataset.q)); $('#pd-qty').textContent = fa(pdState.qty); }));
    $('[data-wish-btn]', el).addEventListener('click', () => toggleWish(p.id));
    $('#pd-cmp', el).addEventListener('click', () => toggleCompare(p.id));
    App.syncCompareButtons();
    $('#pd-add', el).addEventListener('click', (e) => { addToCart(p.id, pdState.size, pdState.pal, pdState.qty, $('.pd__img', el) || e.currentTarget); });
    $('#pd-buy', el).addEventListener('click', () => { addToCart(p.id, pdState.size, pdState.pal, pdState.qty, null, true); close('product'); startCheckout(); });
  }
  function renderView() {
    const { p, size, pal, tab } = pdState;
    const v = $('#pd-view');
    if (tab === 'img') {
      v.innerHTML = `<img class="pd__img" alt="${esc(p.title)}، ${esc(PAL[pal].name)}"><div class="loupe" id="loupe" aria-hidden="true"></div>`;
      const img = $('.pd__img', v);
      img.src = window.Loom.rugURL(rugOpts(p, 340, pal));
      const big = window.Loom.rugURL(rugOpts(p, 1000, pal));
      const lp = $('#loupe', v);
      const move = (e) => {
        const r = img.getBoundingClientRect(), vr = v.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        if (x < 0 || y < 0 || x > 1 || y > 1) { lp.style.display = 'none'; return; }
        const z = 3.2;
        lp.style.display = 'block'; lp.style.left = (e.clientX - vr.left) + 'px'; lp.style.top = (e.clientY - vr.top) + 'px';
        lp.style.backgroundImage = `url(${big})`; lp.style.backgroundSize = `${r.width * z}px ${r.height * z}px`;
        lp.style.backgroundPosition = `${-(x * r.width * z - 90)}px ${-(y * r.height * z - 90)}px`;
      };
      img.addEventListener('pointermove', move); img.addEventListener('pointerleave', () => { lp.style.display = 'none'; });
    }
  }

  // the product open right now, for other components (e.g. compare) that need to refresh its buttons
  const currentProduct = () => (pdState && App.isOpen('product') ? { id: pdState.p.id, size: pdState.size, palette: pdState.pal } : null);

  Object.assign(App, { openProduct, renderProduct, renderView, currentProduct });
  App.init('product-sheet', () => {
    App.on('account', () => { if (App.isOpen('product')) renderProduct(); });
  });
})(window.App);
