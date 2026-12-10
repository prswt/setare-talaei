/* Boot: every component file only defines things; this runs their start-up code in a fixed order, once all are loaded. */
(function (App) {
  'use strict';
  App.start(['product-card', 'hero', 'countdown', 'promo', 'rails', 'shop', 'search', 'overlays', 'compare', 'density', 'room', 'advisor', 'popups', 'club', 'footer', 'journal']);
  App.syncBadges();
})(window.App);
