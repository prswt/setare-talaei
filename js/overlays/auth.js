/* Sign-in with a mobile number and a one-time SMS code, through App.api.auth.
   In the demo the code is shown on screen (the mock backend returns it); a real backend only sends it by SMS. */
(function (App) {
  'use strict';
  const { $, $$, fa, toEn, icon, toast, toman, busy, errorBox, normMobile, isMobile, api, store } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const open = (...a) => App.open(...a);

  let afterAuth = null;
  let pending = false;   // one request at a time, however many times the button is pressed
  function requireUser(cb, trigger) {
    if (store.signedIn()) { cb(); return; }
    afterAuth = cb; renderAuth(1); open('auth', { returnTo: trigger });
  }

  function requestCode(mobile, btn, errEl, onSent) {
    if (pending) return;
    pending = true; busy(btn, true); errEl.hidden = true;
    api.auth.requestOtp(mobile)
      .then((r) => onSent(r))
      .catch((err) => { busy(btn, false); errorBox(errEl, api.message(err), err.retryable ? () => requestCode(mobile, btn, errEl, onSent) : null); })
      .finally(() => { pending = false; });
  }

  function renderAuth(step, ctx) {
    const el = $('#auth');
    if (step === 1) {
      el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
        <form class="auth" id="auth-1" novalidate><svg class="auth__logo" aria-hidden="true"><use href="#i-logo"/></svg><h2 id="auth-h">ورود یا ثبت‌نام</h2>
        <p>فقط شماره موبایل. رمز عبور لازم نیست.</p>
        <label class="field"><span class="sr">شماره موبایل</span><input id="auth-m" inputmode="numeric" autocomplete="tel" placeholder="۰۹۱۲ ۳۴۵ ۶۷۸۹" class="ltr-input" required autofocus aria-describedby="auth-err"><small id="auth-err" hidden></small></label>
        <button class="btn btn--navy btn--block" type="submit">دریافت کد تأیید</button>
        <p class="timer-line">با ورود، <a class="link" href="#pay" data-close>شرایط استفاده</a> را می‌پذیرید.</p></form>`;
      el.setAttribute('aria-labelledby', 'auth-h');
      const form = $('#auth-1'), err = $('#auth-err');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const m = normMobile($('#auth-m').value);
        if (!isMobile(m)) { err.hidden = false; err.textContent = 'شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود.'; $('#auth-m').focus(); return; }
        requestCode(m, $('button[type=submit]', form), err, (r) => renderAuth(2, { mobile: m, requestId: r.requestId, resendAfter: r.resendAfter, demoCode: r.demoCode }));
      });
      return;
    }

    el.innerHTML = `<button class="icon-btn modal__x" type="button" data-close aria-label="بستن">${icon('close')}</button>
      <form class="auth" id="auth-2" novalidate><svg class="auth__logo" aria-hidden="true"><use href="#i-logo"/></svg><h2 id="auth-h">کد تأیید</h2>
      <p>کد پنج‌رقمی ورود برای <span dir="ltr" id="auth-to"></span> ساخته شد. <button type="button" class="link" id="auth-back">ویرایش شماره</button></p>
      <div class="otp" role="group" aria-label="کد پنج‌رقمی">${[0, 1, 2, 3, 4].map((i) => `<input inputmode="numeric" maxlength="1" aria-label="رقم ${fa(i + 1)}" autocomplete="${i ? 'off' : 'one-time-code'}">`).join('')}</div>
      <p class="demo-code" id="auth-demo"></p>
      <div id="otp-err" hidden></div>
      <button class="btn btn--navy btn--block" type="submit">ورود</button>
      <p class="timer-line" id="otp-timer" aria-live="polite"></p></form>`;
    $('#auth-to').textContent = fa(ctx.mobile);
    $('#auth-demo').textContent = `نسخه نمایشی: پیامکی ارسال نمی‌شود. کد شما ${fa(ctx.demoCode)} است.`;
    const form = $('#auth-2'), errEl = $('#otp-err'), submit = $('button[type=submit]', form);
    const ins = $$('.otp input', el);
    ins[0].focus();
    const code = () => ins.map((x) => x.value).join('');
    ins.forEach((inp, i) => {
      inp.addEventListener('input', () => {
        inp.value = toEn(inp.value).replace(/\D/g, '').slice(-1);
        if (inp.value && i < 4) ins[i + 1].focus();
        if (ins.every((x) => x.value)) form.requestSubmit();
      });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !inp.value && i) ins[i - 1].focus(); });
      inp.addEventListener('paste', (e) => {
        const t = toEn((e.clipboardData || window.clipboardData).getData('text')).replace(/\D/g, '').slice(0, 5);
        if (t.length) { e.preventDefault(); t.split('').forEach((d, k) => { if (ins[k]) ins[k].value = d; }); if (t.length === 5) form.requestSubmit(); }
      });
    });

    // resend countdown
    let left = ctx.resendAfter || 45;
    const tl = $('#otp-timer');
    const showResend = () => {
      tl.textContent = '';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.id = 'otp-resend'; b.textContent = 'ارسال دوباره کد';
      b.addEventListener('click', () => requestCode(ctx.mobile, b, errEl, (r) => renderAuth(2, { mobile: ctx.mobile, requestId: r.requestId, resendAfter: r.resendAfter, demoCode: r.demoCode })));
      tl.appendChild(b);
    };
    const iv = setInterval(() => {
      if (!document.body.contains(tl)) return clearInterval(iv);
      left--;
      if (left <= 0) { clearInterval(iv); showResend(); }
      else tl.textContent = `ارسال دوباره کد تا ${fa('0:' + App.pad(left))}`;
    }, 1000);
    tl.textContent = `ارسال دوباره کد تا ${fa('0:' + App.pad(left))}`;
    $('#auth-back').addEventListener('click', () => { clearInterval(iv); renderAuth(1); });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (pending) return;
      const v = code();
      if (v.length !== 5) { errorBox(errEl, 'کد پنج‌رقمی را کامل وارد کنید.'); return; }
      pending = true; busy(submit, true); errEl.hidden = true;
      api.auth.verifyOtp(ctx.requestId, v)
        .then((res) => {
          clearInterval(iv);
          // merging the guest cart and loading the account; a slow account load doesn't block signing in
          return store.signIn(res).catch((err) => console.warn('[auth] signed in; account details will load later:', err.message)).then(() => res);
        })
        .then((res) => {
          close('auth');
          toast(res.welcomeCredit ? `خوش آمدید! ${toman(res.welcomeCredit)} تومان هدیه عضویت (نمایشی) به کیف پول‌تان اضافه شد` : 'خوش آمدید', 'gift');
          const cb = afterAuth; afterAuth = null; if (cb) setTimeout(cb, 380);
        })
        .catch((err) => {
          busy(submit, false);
          if (err.code === 'INVALID_OTP') {
            const n = err.details && err.details.attemptsLeft;
            errorBox(errEl, 'کد درست نیست.' + (n ? ` ${fa(n)} بار دیگر می‌توانید امتحان کنید.` : ''));
            ins.forEach((x) => { x.value = ''; }); ins[0].focus();
          } else if (err.code === 'OTP_EXPIRED' || err.code === 'OTP_TOO_MANY') {
            clearInterval(iv);
            errorBox(errEl, api.message(err));
            showResend();
          } else {
            errorBox(errEl, api.message(err), err.retryable ? () => form.requestSubmit() : null);
          }
        })
        .finally(() => { pending = false; });
    });
  }

  Object.assign(App, { renderAuth, requireUser });
})(window.App);
