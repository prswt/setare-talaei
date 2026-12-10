/* Footer newsletter (SMS sign-up) form: checked here, then sent through App.api.newsletter. */
(function (App) {
  'use strict';
  const { $, toast, busy, errorBox, normMobile, isMobile, api } = App;

  App.init('footer', () => {
    const form = $('#news-form'), input = $('input', form), btn = $('button[type=submit]', form);
    form.noValidate = true;
    const err = document.createElement('div'); err.id = 'news-err'; err.hidden = true; form.appendChild(err);
    input.setAttribute('aria-describedby', 'news-err');
    let pending = false;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (pending) return;
      const m = normMobile(input.value);
      if (!isMobile(m)) { input.setAttribute('aria-invalid', 'true'); errorBox(err, 'شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود.'); input.focus(); return; }
      input.removeAttribute('aria-invalid'); err.hidden = true;
      pending = true; busy(btn, true);
      api.newsletter.subscribe(m)
        .then(() => { input.value = ''; toast('عضو شدید (نمایشی: در این نسخه پیامکی ارسال نمی‌شود)'); })
        .catch((x) => errorBox(err, api.message(x), x.retryable ? () => form.requestSubmit() : null))
        .finally(() => { pending = false; busy(btn, false); });
    });
  });
})(window.App);
