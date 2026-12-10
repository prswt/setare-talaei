# ستاره طلایی | Setare Talaei

Prototype storefront for the Setare Talaei rug brand (فرش، کناره، پادری، روفرشی، گلیم), built from the executive proposal deck.

- **Hero:** a raymarched WebGL night desert; stars gather into a rug constellation that waves when you hover it.
- **Shop:** popups, banner slider, timed deals, category and bestseller sliders, rug-specific filters, search, compare, wishlist.
- **Product:** zoom lens, colour and size variants, installment price, and a jump to the room visualizer.
- **See it at home:** sample room, your own room photo, and a size finder.
- **AI advisor** (rule-based demo), mobile + OTP login, checkout with gateway / wallet / split / اسنپ‌پی / دی‌جی‌پی.
- **Account:** wallet, gift cards, returns to wallet, loyalty club. **Admin panel demo:** `admin.html`.

All rug images are generated procedurally in `js/rugs.js`. Prices, reviews and payments are demo data: there is no real backend, SMS or payment. A mock server in the browser (`js/services/mock-backend.js`) stands in for the API described in [`docs/api-contract.md`](docs/api-contract.md), and every simulated success on the page says «نمایشی».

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
js/core/app.js        the shared App namespace: helpers, esc(), normalize() for search, filter matching, toasts, rug images
js/services/
  mock-backend.js     in-browser stand-in for the API (accounts, OTP, prices, stock, orders, payments); failure scenarios
  api.js              App.api: the only way components reach "the server"; swap its transport for fetch to go live
js/core/store.js      who is signed in; per-account cart / wishlist / compare; validation and migration of saved data
js/core/overlays.js   layers: focus trap, inert background, Escape, focus return; data-open / data-close / data-go
js/components/        product-card.js
js/layout/            search.js, footer.js
js/sections/          hero, countdown, promo, rails, shop, density, room, advisor, club, journal
js/overlays/          product-sheet, cart, compare, auth, checkout, account, popups
js/main.js            loads the catalogue and saved state, then starts every component in a fixed order; loaded last
tests/                index.html + tests.js (browser test suite), run-headless.sh
docs/api-contract.md  backend routes, errors, IDs, idempotency, and open decisions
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

then add a `<script>` tag before `js/main.js` and its name to one of the two lists in `js/main.js` (the first starts at once; `NEED_CATALOGUE` waits for the products and saved state). Component files only define things; nothing runs until `main.js` calls the inits, so the order of `<script>` tags between `core` and `main.js` doesn't matter.

## Run locally

Any static server works, for example:

```bash
ruby -run -e httpd . -p 8780
```

Then open http://localhost:8780.

## Tests

Open http://localhost:8780/tests/ to run the suite in the browser (it drives the real site in a frame against the
mock backend), or run it headless with Chrome:

```bash
sh tests/run-headless.sh
```

To see a failure on the live page, add a scenario to the URL, for example `/?mock=payment:failed-once` or
`/?mock=slow:all`. The list is at the end of `docs/api-contract.md`.
