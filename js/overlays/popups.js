/* Welcome (first-purchase code) and exit-intent popups. */
(function (App) {
  'use strict';
  const { $, fa, state, ss, toast, stack } = App;
  // owned by other components; looked up when called, so load order never matters
  const close = (...a) => App.close(...a);
  const normMobile = (...a) => App.normMobile(...a);
  const open = (...a) => App.open(...a);
  const startCheckout = (...a) => App.startCheckout(...a);

  function canPopup() { return !stack.length && $('#popup-welcome').hidden && $('#popup-exit').hidden; }
  function scheduleWelcome() {
    if (ss('st-welcome')) return;
    let fired = false;
    const fire = () => {
      if (fired) return;
      if (!canPopup()) { setTimeout(fire, 4000); return; }
      fired = true; ss('st-welcome', '1'); open('popup-welcome');
    };
    setTimeout(fire, 16000);
    const onS = () => { if (scrollY > document.body.scrollHeight * 0.32) { removeEventListener('scroll', onS); fire(); } };
    addEventListener('scroll', onS, { passive: true });
  }

  Object.assign(App, { canPopup, scheduleWelcome });
  App.init('popups', () => {
    $('#popup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const m = normMobile($('input', e.target).value);
      if (!App.isMobile(m)) { toast('شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود', 'close'); $('input', e.target).focus(); return; }
      // nothing is sent in the prototype, so the code is shown here and the text says so
      e.target.outerHTML = `<div class="code-box">STAR15</div><p>کد تخفیف شما همین است؛ در سبد خرید واردش کنید. <small class="muted">(نسخه نمایشی: پیامکی به ${fa(m)} ارسال نمی‌شود.)</small></p><button class="btn btn--navy" type="button" data-close>شروع خرید</button>`;
      const box = $('#popup-welcome .btn[data-close]'); if (box) box.focus();
    });
    document.addEventListener('mouseout', (e) => {
      if (e.relatedTarget || e.clientY > 0 || !App.isEntered() || innerWidth < 820 || ss('st-exit') || !canPopup()) return;
      ss('st-exit', '1');
      if (state.cart.length) { $('#pe-h').textContent = 'سبد خریدتان را نگه داشتیم'; $('#pe-text').textContent = 'هر وقت برگشتید، فرش‌هایی که انتخاب کرده‌اید سر جایشان است. ارسال اولین سفارش هم رایگان است.'; $('#pe-cta').textContent = 'تکمیل خرید'; $('#pe-cta').onclick = () => setTimeout(startCheckout, 300); }
      open('popup-exit');
    });
  });
})(window.App);
