# ستاره طلایی | Setare Talaei

Prototype storefront for the Setare Talaei rug brand (فرش، کناره، پادری، روفرشی، گلیم), built from the executive proposal deck.

- **Hero:** a raymarched WebGL night desert; stars gather into a rug constellation that waves when you hover it.
- **Shop:** popups, banner slider, timed deals, category and bestseller sliders, rug-specific filters, search, compare, wishlist.
- **Product:** zoom lens, colour and size variants, installment price, and a jump to the room visualizer.
- **See it at home:** sample room, your own room photo, and a size finder.
- **AI advisor** (rule-based demo), mobile + OTP login, checkout with gateway / wallet / split / اسنپ‌پی / دی‌جی‌پی.
- **Account:** wallet, gift cards, returns to wallet, loyalty club. **Admin panel demo:** `admin.html`.

All rug images are generated procedurally in `js/rugs.js`. Prices, reviews and payments are demo data.

## How the code is organised

Plain HTML, CSS and JavaScript with no build step, so the folder can be served as-is (GitHub Pages does exactly that). The markup stays in `index.html`; each section there carries a comment naming its CSS and JS files.

```
index.html            the store (every section, overlay and the SVG icon set)
admin.html            admin dashboard demo        → css/admin.css, js/admin.js

css/main.css          stylesheet entry: imports everything below, in this order
  base/               tokens.css (colours, type, radius, motion, reset), glass.css, controls.css (buttons, inputs)
  layout/             hero, nav, sheet (content panel + section headings), footer, mobile-nav (tab bar, fab)
  components/         shared pieces: segmented, chips, product-card, chat, wallet-card, order-track, spinner
  sections/           promo, services, deals, collections, shop, density, room, advisor, club, pay, journal
  overlays/           overlay (scrim, modal, drawer), product-sheet, checkout, account, compare, chat-panel, popups, toasts
  responsive.css      all breakpoints (1080px, 820px) and reduced motion; loaded last on purpose

js/                   engines, loaded first
  rugs.js             the procedural rug loom (window.Loom)
  data.js             catalogue: products, sizes, prices (window.ST)
  sky.js              night-desert hero renderer and star-rug constellation (window.SetareHero)
js/core/app.js        the shared App namespace: helpers, saved state, toasts, rug images, filters, size table
js/core/overlays.js   open/close for every modal and drawer, plus data-open / data-close / data-go buttons
js/components/        product-card.js
js/layout/            search.js, footer.js
js/sections/          hero, countdown, promo, rails, shop, density, room, advisor, club, journal
js/overlays/          product-sheet, cart, compare, auth, checkout, account, popups
js/main.js            starts every component, in a fixed order; loaded last
```

**Adding a component:** create its CSS under the right folder and add it to `css/main.css`; create its JS as

```js
(function (App) {
  const { $, state, toast } = App;                         // shared helpers from js/core/app.js
  const openProduct = (...a) => App.openProduct(...a);     // another component's function, looked up when called
  function render() { /* … */ }
  Object.assign(App, { render });                          // what other components may call
  App.init('my-section', () => { /* runs once at start-up */ });
})(window.App);
```

then add a `<script>` tag before `js/main.js` and its name to the list in `js/main.js`. Component files only define things; nothing runs until `main.js` calls the inits, so the order of `<script>` tags between `core` and `main.js` doesn't matter.

## Run locally

Any static server works, for example:

```bash
ruby -run -e httpd . -p 8780
```

Then open http://localhost:8780.
