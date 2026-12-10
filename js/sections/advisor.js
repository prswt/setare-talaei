/* Rug advisor chat (rule-based demo): sizes, colours, budget, shipping, care; inline and floating panel. */
(function (App) {
  'use strict';
  const { $, $$, fa, esc, toman, products, PAL, reduced, toEn, normalize, icon, hydrate, rugImgHTML, STD, STD_LABEL, STD_NICK, recommend } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const open = (...a) => App.open(...a);
  const openProduct = (...a) => App.openProduct(...a);
  const roomPick = (...a) => App.roomPick(...a);
  const setRoomMode = (...a) => App.setRoomMode(...a);

  const SOFA = [
    [/طوسی|خاکستری|نقره/, ['sormei', 'kerem', 'laki'], 'طوسی'],
    [/کرم|بژ|شیری|سفید/, ['laki', 'sormei', 'gerdooi'], 'کرم'],
    [/قهوه|شکلات|گردو/, ['kerem', 'yashmi', 'sormei'], 'قهوه‌ای'],
    [/سرمه|آبی|سورمه/, ['kerem', 'laki', 'toosi'], 'سرمه‌ای'],
    [/سبز|یشم/, ['kerem', 'laki', 'gerdooi'], 'سبز'],
    [/مشکی|سیاه/, ['kerem', 'laki', 'fili'], 'مشکی'],
    [/قرمز|زرشکی|لاکی/, ['kerem', 'sormei', 'toosi'], 'قرمز'],
  ];
  const WANT = [[/سرمه/, 'sormei'], [/لاکی|قرمز|زرشکی/, 'laki'], [/کرم|روشن/, 'kerem'], [/فیلی|طوسی|خاکستری/, 'fili'], [/سبز|یشمی/, 'yashmi'], [/آبی|فیروزه/, 'abi'], [/قهوه|گردویی/, 'gerdooi']];
  function advise(raw) {
    // same digits / ی / ک rules as search; the plain form is kept too so phrases written with a half-space still match
    const q = normalize(raw), plain = toEn(raw).replace(/[يى]/g, 'ی').replace(/ك/g, 'ک');
    const has = (re) => re.test(q) || re.test(plain);
    const out = { text: '', cards: [], chips: [] };
    if (has(/^(سلام|درود|hi|hello)/i) && q.length < 14) { out.text = 'سلام! بگویید فرش را برای کجا می‌خواهید؛ مثلاً «پذیرایی ۲۰ متری با مبل کرم». ابعاد و رنگ هماهنگ را پیشنهاد می‌دهم.'; out.chips = ['پذیرایی ۱۲ متری با مبل طوسی', 'کناره برای راهرو', 'خرید اقساطی چطوره؟']; return out; }
    if (has(/قسط|اقساط|اسنپ|دیجی|دی جی/)) { out.text = 'بله، با <strong>اسنپ‌پی</strong> و <strong>دی‌جی‌پی</strong> می‌توانید چهار قسطی بخرید: قسط اول هنگام خرید و سه قسط بعدی ماهانه، بدون ضامن. در صفحه پرداخت گزینه‌اش را می‌بینید.'; out.chips = ['هزینه ارسال چقدره؟', 'فرش ۶ متری سرمه‌ای']; return out; }
    if (has(/ارسال|پست|تحویل|کی میرسه|کی می‌رسه|پیک/)) { out.text = 'تهران و کرج با پیک ویژه فردا می‌رسد. شهرهای دیگر با پست پیشتاز ۲ تا ۴ روز کاری. ارسال اولین سفارش و همه خریدهای بالای ۵ میلیون تومان رایگان است و هر مرحله را در حساب کاربری می‌بینید.'; out.chips = ['شرایط مرجوعی', 'خرید اقساطی']; return out; }
    if (has(/مرجوع|بازگشت|پس بدم|پس بفرستم|عوض/)) { out.text = 'تا <strong>هفت روز</strong> بعد از تحویل اگر فرش به دل‌تان ننشست، از حساب کاربری درخواست بازگشت بدهید. پس از تأیید، مبلغ به کیف پول‌تان برمی‌گردد و می‌توانید با آن فرش دیگری بخرید.'; return out; }
    if (has(/شست|تمیز|لکه|نگهداری|جارو/)) { out.text = 'سه کار ساده: هفته‌ای یک بار جاروبرقی در جهت خواب پرز، لکه را فوری با دستمال سفید و آب ولرم «فشار دهید» (نمالید)، و سالی یک بار شست‌وشوی کارگاهی. روفرشی‌ها را هم می‌شود در ماشین لباسشویی با آب سرد شست.'; out.chips = ['روفرشی چیه؟', 'فرق شانه‌ها']; return out; }
    if (has(/روفرشی/)) { out.text = 'روفرشی یک رویه پارچه‌ای کش‌دار است که روی فرش قدیمی کشیده می‌شود و ظاهرش را نو می‌کند. قابل شست‌وشو با ماشین است و قیمتش کسری از فرش نو.'; out.cards = products.filter((p) => p.cat === 'rufarshi').slice(0, 3).map((p) => ({ p, size: 1 })); return out; }
    if (has(/شانه|تراکم/) && !has(/متر/)) { out.text = '<strong>شانه</strong> تعداد تارهای عرض فرش است و <strong>تراکم</strong> تعداد گره‌ها در طول. ۱۲۰۰ شانه (تراکم ۳۶۰۰) برای بیشتر خانه‌ها انتخاب متعادلی است؛ ۱۵۰۰ شانه (تراکم ۴۵۰۰) گره‌های ریزتر و نقش‌های دقیق‌تری دارد و کمی گران‌تر است. در بخش «شانه را با چشم خودتان ببینید» فرقش را می‌بینید.'; out.chips = ['فرش ۱۵۰۰ شانه پیشنهاد بده', 'فرش ۱۲۰۰ شانه زیر ۲۵ میلیون']; return out; }
    if (has(/کیف پول|اعتبار/)) { out.text = 'کیف پول ستاره طلایی را از حساب کاربری شارژ می‌کنید. هنگام خرید می‌شود کل مبلغ یا بخشی از آن را از کیف پول داد و بقیه را از درگاه. مرجوعی‌ها هم فوری به همین کیف پول برمی‌گردد.'; return out; }

    // ----- recommendation -----
    let area = null, dims = null;
    const dm = q.match(/(\d+(?:[.\/٫]\d+)?)\s*(?:در|×|x|\*)\s*(\d+(?:[.\/٫]\d+)?)/);
    if (dm) dims = [parseFloat(dm[1].replace(/[\/٫]/, '.')), parseFloat(dm[2].replace(/[\/٫]/, '.'))];
    const am = q.match(/(\d+(?:\.\d+)?)\s*(?:متر|متری)/);
    if (am) area = parseFloat(am[1]);
    let type = 'living';
    if (has(/راهرو|کریدور|هال باریک/)) type = 'hall';
    else if (has(/خواب/)) type = 'bed';
    else if (has(/ناهار/)) type = 'dining';
    else if (has(/آشپزخانه/)) type = 'kitchen';
    else if (has(/ورودی|جلوی در|دم در|پادری/)) type = 'door';
    const sofa = SOFA.find((s) => s[0].test(q) && has(/مبل|کاناپه|دیوار|پرده/));
    let pals = sofa ? sofa[1] : null;
    const want = WANT.filter((w) => w[0].test(q) && !(sofa && sofa[0].test(q))).map((w) => w[1]);
    if (want.length) pals = want;
    const modern = has(/مدرن|ساده|مینیمال|امروزی/), classic = has(/سنتی|کلاسیک|اصیل/), vintage = has(/وینتیج|کهنه|قدیمی/);
    const bm = q.match(/(\d+(?:\.\d+)?)\s*میلیون/);
    const budget = bm ? parseFloat(bm[1]) * 1e6 : null;
    const shM = q.match(/(700|1000|1200|1500)\s*شانه/);
    const sh = shM ? +shM[1] : null;

    let cat = 'farsh', sizeIdx = 2, sizeTxt = '';
    if (type === 'hall') {
      cat = 'kenare';
      const len = dims ? Math.max(dims[0], dims[1]) : area && area < 10 ? area : 3;
      sizeIdx = len - 0.6 >= 4 ? 2 : len - 0.6 >= 3 ? 1 : 0;
      sizeTxt = `برای راهرو، <strong>کناره ${['۸۰×۲۰۰', '۸۰×۳۰۰', '۸۰×۴۰۰'][sizeIdx]}</strong> مناسب است؛ دو سرش حدود ۳۰ سانت جا می‌ماند.`;
    } else if (type === 'door') {
      cat = 'padari'; sizeIdx = 0; sizeTxt = 'برای ورودی، <strong>پادری ۶۰×۹۰</strong> با پشت ضدلغزش کافی است.';
    } else if (type === 'kitchen') {
      cat = 'kenare'; sizeIdx = 0; sizeTxt = 'برای آشپزخانه، یک <strong>کناره ۸۰×۲۰۰</strong> جلوی کابینت‌ها راحت‌تر تمیز می‌شود.';
    } else {
      let idx;
      if (dims) idx = recommend(dims[0], dims[1], type).idx;
      else if (area) { const target = area * (type === 'bed' ? 0.42 : 0.5); idx = 0; STD.forEach((s, i) => { if (s[0] * s[1] <= target + 0.6) idx = i; }); }
      else idx = 2;
      sizeIdx = idx;
      const where = type === 'bed' ? 'اتاق خواب' : type === 'dining' ? 'ناهارخوری' : 'پذیرایی';
      sizeTxt = `${area ? `برای ${where} ${fa(area)} متری` : dims ? `برای ${where} ${fa(dims[0])} در ${fa(dims[1])}` : `برای ${where}`}، <strong>فرش ${STD_NICK[idx]} (${STD_LABEL[idx]})</strong> مناسب است${type === 'living' ? '؛ دور تا دورش حدود ۴۰ سانت تا دیوار فاصله می‌ماند' : ''}.`;
    }
    let pool = products.filter((p) => p.cat === cat && p.sizes[sizeIdx]);
    if (sh) pool = pool.filter((p) => p.shaneh === sh);
    if (budget) pool = pool.filter((p) => p.finalPrice(sizeIdx) <= budget);
    let scored = pool.map((p) => {
      let s = p.sold / 1000 + p.rating;
      if (pals && pals.includes(p.palette)) s += 6 - pals.indexOf(p.palette);
      if (modern && ['khesti', 'moharramat'].includes(p.design)) s += 3;
      if (modern && p.vintage) s += 2;
      if (classic && ['toranj', 'afshan', 'mahi'].includes(p.design)) s += 3;
      if (vintage && p.vintage) s += 5;
      return { p, s };
    }).sort((a, b) => b.s - a.s).slice(0, 3);
    let colorTxt = '';
    if (sofa) colorTxt = ` با مبل ${sofa[2]}، زمینه ${sofa[1].slice(0, 2).map((k) => PAL[k].name).join(' یا ')} خوب می‌نشیند.`;
    else if (want.length) colorTxt = ` از بین طرح‌های ${want.map((k) => PAL[k].name).join(' و ')} انتخاب کردم.`;
    if (!scored.length) {
      out.text = `${sizeTxt} ولی با${budget ? ` بودجه ${fa(budget / 1e6)} میلیون` : ''}${sh ? ` ${fa(sh)} شانه` : ''} در این اندازه چیزی موجود نداریم. بودجه را کمی بیشتر کنید یا شانه پایین‌تری را امتحان کنید.`;
      out.chips = ['فرش ۷۰۰ شانه', 'همه فرش‌های ۶ متری'];
      return out;
    }
    if (!area && !dims && type === 'living' && !pals && !modern && !classic && !budget && !sh && !has(/فرش|کناره|پادری|گلیم/)) {
      out.text = 'متوجه شدم! برای پیشنهاد دقیق‌تر بگویید فرش را برای کجا می‌خواهید، متراژ اتاق چقدر است و رنگ مبل یا پرده چیست. مثلاً: «اتاق خواب ۱۲ متری، دیوار کرم، سبک مدرن».';
      out.chips = ['پذیرایی ۲۰ متری با مبل کرم', 'اتاق خواب ۱۲ متری مدرن', 'زیر ۱۵ میلیون'];
      return out;
    }
    out.text = sizeTxt + colorTxt + ` ${scored.length === 1 ? 'این طرح' : `این ${fa(scored.length)} طرح`} را پیشنهاد می‌کنم:`;
    out.cards = scored.map((x) => ({ p: x.p, size: sizeIdx }));
    out.chips = ['ارزان‌تر هم داری؟', 'فرق شانه‌ها', 'خرید اقساطی'];
    return out;
  }

  const chats = [];
  function mountChat(root, withHead) {
    root.innerHTML = (withHead ? `<div class="chat__head">${icon('spark')}<div><b>دستیار هوشمند ستاره طلایی</b><small>آنلاین</small></div></div>` : '') +
      `<div class="chat__log" role="log"></div><div class="chat__quick"></div><form class="chat__form"><input placeholder="سؤال خود را بپرسید…" aria-label="پیام به مشاور"><button type="submit" aria-label="ارسال">${icon('send')}</button></form>`;
    const c = { root, log: $('.chat__log', root), quick: $('.chat__quick', root), input: $('input', root), last: null };
    $('form', root).addEventListener('submit', (e) => { e.preventDefault(); const v = c.input.value.trim(); if (v) { ask(c, v); c.input.value = ''; } });
    bot(c, { text: 'سلام! من مشاور ستاره طلایی هستم. متراژ اتاق، رنگ مبل و سلیقه‌تان را بگویید تا فرش مناسب را پیدا کنیم.', chips: ['پذیرایی ۱۲ متری با مبل طوسی', 'کناره برای راهروی ۳ متری', 'فرش مدرن زیر ۲۰ میلیون'] }, true);
    chats.push(c);
    return c;
  }
  // the visitor's words are always text; only the advisor's own canned answers may carry <strong>
  function addMsg(c, content, who) { const m = document.createElement('div'); m.className = `msg msg--${who}`; if (who === 'me') m.textContent = content; else m.innerHTML = content; c.log.appendChild(m); c.log.scrollTop = c.log.scrollHeight; }
  function bot(c, r, instant) {
    const show = () => {
      addMsg(c, r.text, 'bot');
      if (r.cards && r.cards.length) {
        const g = document.createElement('div'); g.className = 'msg-cards';
        g.innerHTML = r.cards.map((x) => `<div class="mcard">${rugImgHTML(x.p, 70)}<b>${esc(x.p.title)}</b><span>${toman(x.p.finalPrice(x.size))} ت</span><button type="button" class="link" data-room-try="${esc(x.p.id)}" data-s="${x.size}">دیدن در فضا</button><button type="button" class="link" data-open-p="${esc(x.p.id)}" data-s="${x.size}">مشاهده</button></div>`).join('');
        c.log.appendChild(g); hydrate(g);
        $$('[data-room-try]', g).forEach((b) => b.addEventListener('click', () => { if (!$('#chat').hidden) close('chat'); roomPick(b.dataset.roomTry, +b.dataset.s); setRoomMode('demo'); $('#room').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }));
        $$('[data-open-p]', g).forEach((b) => b.addEventListener('click', () => openProduct(b.dataset.openP, { size: +b.dataset.s })));
      }
      c.quick.innerHTML = (r.chips || []).map((t) => `<button type="button">${esc(t)}</button>`).join('');
      $$('button', c.quick).forEach((b) => b.addEventListener('click', () => ask(c, b.textContent)));
      c.log.scrollTop = c.log.scrollHeight;
    };
    if (instant) return show();
    const t = document.createElement('div'); t.className = 'typing'; t.innerHTML = '<i></i><i></i><i></i>'; c.log.appendChild(t); c.log.scrollTop = c.log.scrollHeight;
    setTimeout(() => { t.remove(); show(); }, 650 + Math.random() * 500);
  }
  function ask(c, text) {
    addMsg(c, text, 'me');
    c.quick.innerHTML = '';
    let r;
    if (/ارزان/.test(text) && c.last) { r = Object.assign({}, c.last); r = advise(c.lastQ + ' زیر ' + Math.max(3, Math.round(Math.min.apply(null, c.last.cards.map((x) => x.p.finalPrice(x.size))) / 1e6) - 1) + ' میلیون'); }
    else r = advise(text);
    if (r.cards && r.cards.length) { c.last = r; c.lastQ = text; }
    bot(c, r);
  }
  let panelChat = null;
  function openChat(trigger) { if (!panelChat) panelChat = mountChat($('#chat-panel-body'), false); open('chat', { returnTo: trigger && trigger.nodeType ? trigger : undefined }); setTimeout(() => panelChat.input.focus(), 100); }
  let inlineChat = null;
  // used by the journal cards: open the floating advisor and ask it something
  function askInPanel(q) { openChat(); setTimeout(() => ask(panelChat, q), 300); }

  Object.assign(App, { addMsg, advise, ask, askInPanel, bot, mountChat, openChat });
  App.init('advisor', () => {
    inlineChat = mountChat($('#chat-inline'), true);
    $$('[data-ask]').forEach((b) => b.addEventListener('click', () => { ask(inlineChat, b.dataset.ask); $('#chat-inline').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }); }));
  });
})(window.App);
