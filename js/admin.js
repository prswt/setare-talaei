/* Admin dashboard demo: KPI tiles, weekly sales chart, live event feed, orders, popup/banner switches, funnel, low stock. */
(function () {
  const { fa, toman, products } = window.ST;
  const $ = (s) => document.querySelector(s);
  // weekly sales, one series → one hue, no legend, hover tooltip per bar
  const days = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  const vals = [132, 148, 121, 165, 172, 210, 184];
  const svg = $('#bars'), W = 600, H = 260, pad = { t: 16, r: 8, b: 30, l: 36 };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const max = 240, bw = (W - pad.l - pad.r) / vals.length;
  let g = '';
  [0, 60, 120, 180, 240].forEach((v) => { const y = H - pad.b - (v / max) * (H - pad.t - pad.b); g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="rgba(23,26,51,.08)"/><text x="${pad.l - 8}" y="${y + 4}" font-size="11" fill="#868aa0" text-anchor="end">${fa(v)}</text>`; });
  vals.forEach((v, i) => {
    // RTL: Saturday on the right
    const x = W - pad.r - (i + 1) * bw + bw * 0.22, w = bw * 0.56, h = (v / max) * (H - pad.t - pad.b), y = H - pad.b - h;
    const last = i === vals.length - 1;
    g += `<path d="M${x} ${H - pad.b} V${y + 4} q0 -4 4 -4 h${w - 8} q4 0 4 4 V${H - pad.b} Z" fill="${last ? '#d4a84b' : '#1b2148'}"/>`;
    g += `<rect x="${x - bw * 0.2}" y="${pad.t}" width="${bw}" height="${H - pad.t - pad.b}" fill="transparent" data-i="${i}" style="cursor:pointer"/>`;
    g += `<text x="${x + w / 2}" y="${H - 10}" font-size="12" fill="#4f546d" text-anchor="middle">${days[i]}</text>`;
  });
  g += `<text x="${W - pad.r - 7 * bw + bw / 2}" y="${H - pad.b - (vals[6] / max) * (H - pad.t - pad.b) - 8}" font-size="12" font-weight="700" fill="#171a33" text-anchor="middle">${fa(vals[6])}</text>`;
  svg.innerHTML = g;
  const tip = $('#tip');
  svg.querySelectorAll('[data-i]').forEach((r) => {
    r.addEventListener('pointerenter', () => { const i = +r.dataset.i; const b = r.getBoundingClientRect(), c = $('#chart').getBoundingClientRect(); tip.innerHTML = `${days[i]}: <b>${fa(vals[i])} میلیون</b>`; tip.style.right = (c.right - b.right + b.width / 2) + 'px'; tip.style.top = (b.top - c.top + b.height * (1 - vals[i] / max)) + 'px'; tip.style.opacity = 1; });
    r.addEventListener('pointerleave', () => { tip.style.opacity = 0; });
  });

  const P = (id) => products.find((p) => p.id === id);
  const names = ['سارا محمدی', 'علی رضایی', 'مریم کاظمی', 'حسین نوری', 'نرگس احمدی', 'رضا کریمی', 'زهرا موسوی'];
  const gates = ['درگاه بانکی', 'اسنپ‌پی', 'کیف پول', 'دی‌جی‌پی', 'ترکیبی'];
  const ST = { new: ['st-new', 'a-dot', 'جدید'], ship: ['st-ship', 'a-truck', 'در راه'], done: ['st-done', 'a-check', 'تحویل شد'], ret: ['st-ret', 'a-ret', 'مرجوعی'] };
  const orders = [];
  for (let i = 0; i < 6; i++) { const p = products[(i * 5) % products.length]; orders.push({ id: 'ST-' + (711200 + i * 37), n: names[i], p, s: ['new', 'ship', 'done', 'ship', 'done', 'ret'][i], g: gates[i % 5] }); }
  function renderOrders() {
    $('#orders').innerHTML = orders.slice(0, 7).map((o) => { const st = ST[o.s]; return `<tr><td class="num">${fa(o.id)}</td><td>${o.n}</td><td>${o.p.title} ${o.p.sizes[o.p.defaultSize].label}</td><td class="num">${toman(o.p.finalPrice())}</td><td>${o.g}</td><td><span class="status ${st[0]}"><svg><use href="#${st[1]}"/></svg>${st[2]}</span></td></tr>`; }).join('');
  }
  renderOrders();

  const EV = [
    ['a-bag', () => { const p = products[Math.floor(Math.random() * products.length)]; orders.unshift({ id: 'ST-' + (711500 + Math.floor(Math.random() * 400)), n: names[Math.floor(Math.random() * names.length)], p, s: 'new', g: gates[Math.floor(Math.random() * 5)] }); renderOrders(); return `سفارش جدید: ${p.title} ${p.sizes[p.defaultSize].label}`; }],
    ['a-card', () => `پرداخت موفق از ${gates[Math.floor(Math.random() * 5)]}`],
    ['a-box', () => 'موجودی کناره ۸۰×۳۰۰ هراتی رو به اتمام است'],
    ['a-users', () => `${fa(2 + Math.floor(Math.random() * 6))} عضو جدید در باشگاه مشتریان`],
    ['a-mega', () => 'پاپ‌آپ «هدیه اولین خرید» ۱۲ بار دیده شد'],
  ];
  const feed = $('#feed');
  function pushEvent(k, when) {
    const e = EV[k]; const li = document.createElement('li');
    li.innerHTML = `<svg><use href="#${e[0]}"/></svg><span>${e[1]()}</span><small>${when || 'همین حالا'}</small>`;
    feed.prepend(li); while (feed.children.length > 12) feed.lastChild.remove();
  }
  [[2, '۱۱ دقیقه پیش'], [1, '۴ دقیقه پیش'], [3, 'امروز'], [4, 'امروز']].forEach((x) => pushEvent(x[0], x[1]));
  let sales = 184, ord = 62;
  setInterval(() => {
    const k = Math.floor(Math.random() * EV.length); pushEvent(k);
    if (k === 0) { ord++; sales += 6 + Math.floor(Math.random() * 20); $('#k-orders').textContent = fa(ord); $('#k-sales').textContent = fa(sales); }
    $('#k-online').textContent = fa((1180 + Math.floor(Math.random() * 120)).toLocaleString('en-US').replace(/,/g, '٬'));
  }, 4200);

  const sched = [
    ['پاپ‌آپ هدیه اولین خرید', '۱۶ ثانیه پس از ورود، یک بار در هر بازدید', true],
    ['پاپ‌آپ هنگام خروج', 'فقط دسکتاپ، وقتی موس از صفحه بیرون می‌رود', true],
    ['بنر «شب‌های کویر»', 'اسلاید اول، تا ۳۰ آبان', true],
    ['نوار حراج پاییزه', 'تا جمعه ۲۳:۵۹، با شمارش معکوس', true],
    ['کمپین یلدا', 'زمان‌بندی: ۲۵ آذر تا ۱ دی', false],
  ];
  $('#sched').innerHTML = sched.map((s, i) => `<div class="sched__row"><div><b>${s[0]}</b><small>${s[1]}</small></div><span class="status ${s[2] ? 'st-done' : 'st-new'}" id="ss${i}">${s[2] ? 'فعال' : 'زمان‌بندی شده'}</span><button class="switch" type="button" role="switch" aria-checked="${s[2]}" aria-label="${s[0]}" data-i="${i}"></button></div>`).join('');
  document.querySelectorAll('.switch').forEach((b) => b.addEventListener('click', () => { const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on); const st = $('#ss' + b.dataset.i); st.className = 'status ' + (on ? 'st-done' : 'st-new'); st.textContent = on ? 'فعال' : 'غیرفعال'; }));

  const fun = [['بازدید', 12400], ['دیدن محصول', 5210], ['افزودن به سبد', 1180], ['ورود با موبایل', 610], ['پرداخت موفق', 298]];
  $('#funnel').innerHTML = fun.map((f) => `<div><span>${f[0]}</span><i style="width:${Math.max(3, f[1] / fun[0][1] * 100)}%"></i><span>${fa(f[1].toLocaleString('en-US').replace(/,/g, '٬'))}</span></div>`).join('');

  $('#stock').innerHTML = [['st117', 3], ['st100', 5], ['st122', 4], ['st130', 2]].map((s) => { const p = P(s[0]); return `<div class="stock-row"><img alt="" src="${window.Loom.rugURL(window.ST.imgOpts(p, 60))}"><span>${p.title} ${p.sizes[p.defaultSize].label}</span><span class="status st-ret">${fa(s[1])} عدد</span></div>`; }).join('');
})();
