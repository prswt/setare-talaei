# Setare Talaei: backend contract (draft for agreement)

The storefront talks to the server only through `js/services/api.js` (`App.api`). Today that file's `transport`
calls an in-browser mock (`js/services/mock-backend.js`). To go live, replace `transport` with a `fetch` to the real
API: the routes, request bodies and responses below are what the components already expect, so no component changes.

Everything marked **Decision** is something the backend team and the business still need to agree on.

## General rules

| Topic | Contract |
|---|---|
| Base URL | `https://api.<domain>/v1` (**Decision**: host and version prefix) |
| Format | JSON in, JSON out, UTF-8. Money is an integer number of **toman** (no decimals). Times are Unix milliseconds. |
| Auth | `Authorization: Bearer <token>` from `POST /auth/verify`. Missing, expired or revoked token → `401 UNAUTHENTICATED`; the client then signs out on this device only and keeps the visitor's cart as a guest. |
| Errors | Every non-2xx response has the body `{ "error": { "code": "STRING", "message": "Persian text for the customer", "details": { … } } }`. The client shows `message` as is, so it must be written for customers. |
| Retry | The client offers "تلاش دوباره" when the request never arrived (network, status 0) or the status is ≥ 500. 4xx errors are final for that input. |
| Idempotency | `POST /orders` and `POST /wallet/topup` take an `idempotencyKey` (any string up to 64 chars, unique per attempt). The same key from the same user must return the **first** result, never create a second order or charge. Keep keys at least 24 h. |
| Loading | The client shows a spinner on the pressed button and disables it until the answer arrives. It never sends a second request for the same action while one is pending. Target: p95 under 1 s; anything over 10 s should time out (`504`) so the customer can retry. |
| Server owns | prices, stock, coupons, shipping cost, totals, wallet balance, transactions, club stars, order and payment status, fulfilment step. The client never calculates any of these for real; the cart drawer shows an estimate labelled as such. |

## IDs

| ID | Format in mock | Notes |
|---|---|---|
| user | `u_…` (hash of the mobile) | **Decision**: opaque server id; the client only needs it to be stable per account (it keys the per-account cart on the device). |
| product | `st100` | stable; size option = index in `sizes` (**Decision**: switch to a SKU per size/colour, e.g. `st100-200x300-sormei`, if stock is tracked per SKU). |
| order | `ST-123456AB` | shown to customers; must be short and unique. |
| OTP request | `otp_…` | ties a code to one mobile. |
| transaction | `tx_…` | |

## Catalogue

### `GET /catalog/products`
Public. → `200 { products: Product[] }`

```
Product {
  id, cat: "farsh"|"kenare"|"padari"|"rufarshi", name, title, design, palette, colors: string[],
  seed, shaneh: number|null, density: number|null, vintage, sold, rating, reviews, off, isNew,
  collection: string|null, material, kind, defaultSize: number,
  sizes: [{ w, l, label, nick, area, price, finalPrice, available: boolean }]   // w, l in cm; prices in toman
}
```
Malformed products are skipped by the client (with a console warning) instead of breaking the page.
Errors: `500 SERVER_ERROR` → the shop shows an error with a retry button.

### `POST /catalog/quote` `{ items: [{ productId, size, palette, qty }] }`
Public price check. → `200 { lines, subtotal, listTotal }`.

## Sign-in (mobile + SMS code)

### `POST /auth/otp` `{ mobile: "09xxxxxxxxx" }`
→ `200 { requestId, expiresAt, resendAfter: 45 }`. The real API sends the code by SMS. (The mock also returns
`demoCode` so the demo can show it; the real API must **never** return the code.)
Errors: `422 VALIDATION` (bad number), `429 RATE_LIMITED` (**Decision**: limits per mobile and per IP).

### `POST /auth/verify` `{ requestId, code }`
→ `200 { token, user: { id, mobile, name, address }, isNew, welcomeCredit }`. Creates the account on first sign-in.
Errors: `422 INVALID_OTP { attemptsLeft }`, `410 OTP_EXPIRED` (code older than 2 minutes, or unknown request),
`429 OTP_TOO_MANY` (5 wrong tries; a new code is needed).
**Decision**: session lifetime (mock: 30 days), whether the welcome credit exists in production (it is labelled
"نمایشی" in the demo).

### `GET /auth/session` → `200 { user }` or `401`.
### `POST /auth/logout` → `200 {}`. Revokes the token. The client signs out locally even if this fails.

## Account

| Route | Body | Success | Errors |
|---|---|---|---|
| `GET /account` | | `{ profile, wallet: { balance }, stars }` | 401 |
| `PUT /account/address` | `{ address: { name, province, city, line, postalCode } }` | `{ profile }` | `422 VALIDATION` (province must be one of the 31 provinces; postal code 10 digits) |
| `GET /account/transactions` | | `{ transactions: [{ id, label, amount, at }] }` (newest first, max 50) | 401 |
| `POST /wallet/topup` | `{ amount, idempotencyKey }` | `{ wallet: { balance }, transaction }` | `422`, `402 PAYMENT_FAILED`, `409 PAYMENT_CANCELLED` |
| `POST /gift-cards` | `{ amount, recipientMobile }` | `{ giftCard: { amount, recipientMobile, status } }` | `422`, `402`, `409` |
| `POST /gift-cards/redeem` | `{ code }` | `{ wallet, transaction }` | `404 NOT_FOUND`, `409 ALREADY_REDEEMED` |

**Decision**: the real top-up and gift-card payment go through the bank gateway (redirect and callback). The
client contract stays the same if the server returns the final result after the callback; otherwise add
`{ redirectUrl }` and a status poll.

## Cart, wishlist, compare

Stored on the device, one record per scope: `setare-v2:scope:guest` and `setare-v2:scope:<userId>`.
- Signed out: picks go to the guest scope.
- Sign-in: the guest cart is merged into the account's (same product + size + colour: quantities add up, max 9;
  others are added), wishlists are combined, compare is combined up to 3, a guest coupon carries over if the account
  has none; the guest scope is then emptied.
- Sign-out: the account's picks stay saved under its id; the page starts an empty guest scope and drops all
  account data (wallet, orders, transactions, stars) from memory.

**Decision**: move the signed-in scope to the server (`GET/PUT /cart`, `GET/PUT /wishlist`) so picks follow the
customer across devices. `App.api.cart.load/save/clear` is the only place to change.

## Coupons and newsletter

- `POST /coupons/validate` `{ code, items }` → `{ code, rate }`; `422 INVALID_COUPON`. (Demo code: `STAR15`, 15 %.)
- `POST /newsletter` `{ mobile }` → `{ subscribed: true }`; `422 VALIDATION`.

## Orders and payment

### `POST /orders/quote` `{ items, couponCode, shipping: "post"|"courier"|"freight", city }`
→ `{ lines, subtotal, listTotal, discount, shipping, total, stars, couponCode }`. This is the only total the
checkout shows and charges.
Rules in the mock (**Decision**: confirm):
- post: free on the first order or when the total after coupon ≥ 5,000,000; else 180,000.
- courier: 250,000, **only** for Tehran and Karaj (spelling with Arabic ي/ك accepted); other cities → `422`.
- freight: cash on delivery, 0 now.
- stars = floor(total after coupon / 100,000).
Errors: `422 INVALID_COUPON` (client drops the coupon and re-quotes), `409 PRODUCT_UNAVAILABLE`.

### `POST /orders` `{ items, address, shipping, couponCode, expectedTotal, idempotencyKey }`
→ `201 { order }` with `status: "awaiting_payment"`. Same key again → the same order (`duplicate: true`).
Errors:
- `409 PRICE_CHANGED { quote }`: `expectedTotal` differs from the server's price. The client shows the new total and
  asks the customer to confirm, then retries with the new `expectedTotal`.
- `409 PRODUCT_UNAVAILABLE { productId, size }`: the client offers to remove that line and continue.
- `422 VALIDATION`, `500 ORDER_FAILED`: retry with the **same** key.

### `POST /orders/:id/pay` `{ method: "gateway"|"wallet"|"mix"|"snapp"|"digi" }`
→ `{ order (status "paid"), payment: { status, method, walletUsed, chargedNow }, wallet: { balance }, stars }`.
Paying an order that is already paid returns it unchanged (safe to retry).
Errors: `402 INSUFFICIENT_WALLET`, `402 PAYMENT_FAILED { order }`, `409 PAYMENT_CANCELLED { order }`. After a failed
or cancelled payment the order stays `awaiting_payment` and the customer can pay again with any method.
**Decision**: real gateway redirect/callback flow; how long an unpaid order holds stock; whether unpaid orders are
cancelled automatically.

### `GET /orders` → `{ orders: Order[] }`, newest first
```
Order { id, status: "awaiting_payment"|"paid"|"cancelled"|"returned", createdAt, paidAt,
        items: [{ productId, size, palette, qty, unitPrice, title, label }],
        subtotal, discount, shippingCost, shipping, total, stars, couponCode, address,
        payment: { status, method, walletUsed, chargedNow, at } | null,
        fulfilment: 0..4 }   // 1 registered, 2 preparing, 3 with the carrier, 4 delivered
```
`fulfilment` comes from the server (in the demo it moves one step every 2 minutes).

### `POST /orders/:id/returns` → `{ order (status "returned"), wallet, transaction }`
Only paid orders; refunds to the wallet. **Decision**: the real return window (copy says 7 days after delivery),
pickup, inspection before refund, refund to card vs wallet.

## Trying failures in the demo

Add `?mock=` to the URL (or call `SetareMock.set(key, value)` in the console). Values ending in `-once` fire once.

```
latency:<ms>            slow:<group|all>        network:<group|all>[-once]
otp:invalid|expired     order:failed|price-changed|unavailable
payment:failed|cancelled  topup:failed|cancelled  catalog:failed
groups: catalog, auth, account, orders, payment, coupons, newsletter
```
Example: `/?mock=slow:payment,payment:failed-once`. `SetareMock.clear()` and `SetareMock.resetDatabase()` reset.
