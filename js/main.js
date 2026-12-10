/* Boot: every component file only defines things; this runs their start-up code in a fixed order, once all are loaded.
   The parts that don't need products start at once (the hero sky, the countdown, overlays). The rest wait for the
   catalogue from App.api and the saved cart / session (App.store). If the catalogue can't be loaded, the shop shows
   an error with a retry button instead of an empty page. */
(function (App) {
  'use strict';
  const { $, api, store, errorBox } = App;
  App.start(['hero', 'countdown', 'overlays', 'club', 'density']);

  const NEED_CATALOGUE = ['product-card', 'promo', 'rails', 'shop', 'search', 'compare', 'room', 'advisor', 'popups', 'footer', 'journal', 'product-sheet', 'cart', 'account'];
  const grid = $('#shop-grid');
  function boot() {
    grid.innerHTML = '<p class="empty loading-line" role="status"><span class="spinner spinner--inline" aria-hidden="true"></span>در حال بارگذاری فرش‌ها…</p>';
    document.documentElement.classList.add('is-loading-catalog');
    return api.catalog.list()
      .then((list) => { App.setCatalog(list); return store.restore(); })
      .then(() => {
        document.documentElement.classList.remove('is-loading-catalog');
        App.start(NEED_CATALOGUE);
        App.syncBadges();
        App.emit('ready');
      })
      .catch((err) => {
        document.documentElement.classList.remove('is-loading-catalog');
        if (!(err instanceof api.ApiError)) throw err;   // a real bug: let it surface
        grid.innerHTML = '<div class="empty" id="catalog-err"></div>';
        errorBox($('#catalog-err'), 'فهرست فرش‌ها بارگذاری نشد. ' + api.message(err), boot);
      });
  }
  boot();
})(window.App);
