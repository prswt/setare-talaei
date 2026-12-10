/* Sign-in with mobile number and a one-time SMS code (demo code shown on screen). */
(function (App) {
  'use strict';
  const { $, $$, fa, toEn, icon, pad, state, save, toast } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const open = (...a) => App.open(...a);
  const pay = (...a) => App.pay(...a);

  let afterAuth = null;
  function requireUser(cb) { if (state.user) cb(); else { afterAuth = cb; renderAuth(1); open('auth'); } }
  function normMobile(v) { v = toEn(v).replace(/\D/g, ''); if (v.startsWith('98')) v = '0' + v.slice(2); if (v.length === 10 && v[0] === '9') v = '0' + v; return v; }
  function renderAuth(step, mobile) {
    const el = $('#auth');
    if (step === 1) {
      el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
        <form class="auth" id="auth-1"><svg class="auth__logo"><use href="#i-logo"/></svg><h2>ورود یا ثبت‌نام</h2>
        <p>فقط شماره موبایل. رمز عبور لازم نیست.</p>
        <label class="field"><span class="sr">شماره موبایل</span><input id="auth-m" inputmode="numeric" autocomplete="tel" placeholder="۰۹۱۲ ۳۴۵ ۶۷۸۹" class="ltr-input" required autofocus><small id="auth-err"></small></label>
        <button class="btn btn--navy btn--block" type="submit">دریافت کد تأیید</button>
        <p class="timer-line">با ورود، <a class="link" href="#pay" data-close>شرایط استفاده</a> را می‌پذیرید.</p></form>`;
      $('#auth-1').addEventListener('submit', (e) => {
        e.preventDefault();
        const m = normMobile($('#auth-m').value);
        if (!/^09\d{9}$/.test(m)) { $('#auth-err').textContent = 'شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود.'; return; }
        renderAuth(2, m);
      });
    } else {
      const code = String(10000 + Math.floor(Math.random() * 89999));
      el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
        <form class="auth" id="auth-2"><svg class="auth__logo"><use href="#i-logo"/></svg><h2>کد تأیید</h2>
        <p>کد پنج‌رقمی به <span dir="ltr">${fa(mobile)}</span> پیامک شد. <button type="button" class="link" id="auth-back">ویرایش شماره</button></p>
        <div class="otp">${[0, 1, 2, 3, 4].map((i) => `<input inputmode="numeric" maxlength="1" aria-label="رقم ${fa(i + 1)}" autocomplete="${i ? 'off' : 'one-time-code'}">`).join('')}</div>
        <p class="demo-code">نسخه نمایشی: کد شما ${fa(code)} است</p>
        <small id="otp-err" style="color:var(--lacquer)"></small>
        <button class="btn btn--navy btn--block" type="submit">ورود</button>
        <p class="timer-line" id="otp-timer"></p></form>`;
      const ins = $$('.otp input', el);
      ins[0].focus();
      ins.forEach((inp, i) => {
        inp.addEventListener('input', () => {
          inp.value = toEn(inp.value).replace(/\D/g, '').slice(-1);
          if (inp.value && i < 4) ins[i + 1].focus();
          if (ins.every((x) => x.value)) $('#auth-2').requestSubmit();
        });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !inp.value && i) ins[i - 1].focus(); });
        inp.addEventListener('paste', (e) => {
          const t = toEn((e.clipboardData || window.clipboardData).getData('text')).replace(/\D/g, '').slice(0, 5);
          if (t.length) { e.preventDefault(); t.split('').forEach((d, k) => { if (ins[k]) ins[k].value = d; }); if (t.length === 5) $('#auth-2').requestSubmit(); }
        });
      });
      let left = 45;
      const tl = $('#otp-timer');
      const iv = setInterval(() => {
        if (!document.body.contains(tl)) return clearInterval(iv);
        left--;
        if (left <= 0) { clearInterval(iv); tl.innerHTML = '<button type="button" class="link" id="otp-resend">ارسال دوباره کد</button>'; $('#otp-resend').addEventListener('click', () => renderAuth(2, mobile)); }
        else tl.textContent = `ارسال دوباره کد تا ${fa('0:' + pad(left))}`;
      }, 1000);
      tl.textContent = `ارسال دوباره کد تا ${fa('0:45')}`;
      $('#auth-back').addEventListener('click', () => renderAuth(1));
      $('#auth-2').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = ins.map((x) => x.value).join('');
        if (v !== code) { $('#otp-err').textContent = 'کد درست نیست. دوباره امتحان کنید.'; ins.forEach((x) => { x.value = ''; }); ins[0].focus(); return; }
        clearInterval(iv);
        state.user = { mobile, name: '', address: null };
        if (!state.tx.length) { state.wallet += 250000; state.tx.unshift({ t: 'هدیه عضویت در باشگاه', a: 250000, d: Date.now() }); }
        save(); close('auth');
        toast('خوش آمدید! ۲۵۰ هزار تومان هدیه عضویت به کیف پول‌تان اضافه شد', 'gift');
        const cb = afterAuth; afterAuth = null; if (cb) setTimeout(cb, 380);
      });
    }
  }

  Object.assign(App, { normMobile, renderAuth, requireUser });
})(window.App);
