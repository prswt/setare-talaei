/* Footer newsletter (SMS sign-up) form. */
(function (App) {
  'use strict';
  const { $, toast } = App;

  App.init('footer', () => {
    $('#news-form').addEventListener('submit', (e) => { e.preventDefault(); e.target.reset(); toast('عضو شدید؛ خبر حراج‌ها را پیامک می‌کنیم'); });
  });
})(window.App);
