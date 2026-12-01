# India-only Medusa store: Cashfree + Delhivery + transactional email

Branch: `feature/india-cashfree-delhivery-email` (never merged to `main`).

## Decisions (made from docs and verified sandbox calls, not assumption)

| # | Decision | Evidence |
|---|---|---|
| D1 | Delhivery rating is charged at **actual Delhivery cost** (`total_amount`), not a markup. | Delhivery charges API returns `total_amount` incl. GST; the cart's shipping price is what the merchant passes through. Configurable via `DELHIVERY_RATE_MARKUP_PERCENT` (default 0). |
| D2 | Delhivery fallback: **flat rate**, never hide the option or throw. | `fulfillmentModuleService.calculateShippingOptionsPrices` uses `promiseAll`, so a throw fails *every* option for that cart and blocks checkout. A flat fallback keeps checkout alive. Flat rate comes from env (`DELHIVERY_FALLBACK_SURFACE_AMOUNT` / `_EXPRESS_`), surfaced in the API response so the storefront can label it. |
| D3 | Pending-payment recovery: **return-URL reconciliation** + **one bounded scheduled job** (`jobs/reconcile-pending-cashfree-payments.ts`) + webhook. | Buying item: no custom order state. Medusa v2.23 natively models "order created, payment not yet authorized" (`pending_authorization`), so there is no need for a custom state. |
| D4 | **Orders are created on `pending_authorization`, never blocked on "pending".** | `authorizePaymentSessionStep` returns `null` for `pending_authorization` and `completeCartWorkflow` proceeds to create the order; the native `processPaymentWorkflow` later authorizes + captures when the webhook lands. This satisfies "cart completion must be idempotent, webhook and return page may both try" with far less custom code than blocking the cart. |
| D5 | Cart editing while pending is **blocked by a workflow hook**, not a new state. | Adding `refreshPaymentCollectionForCartWorkflow`'s `validate` hook: if the cart's payment collection has a session whose Cashfree order is PAID or still ACTIVE (pending), throw a `MedusaError` telling the customer to finish or let the attempt expire. Guards items, shipping, address and promotions at once because every one of those workflows refreshes the payment collection. |
| D6 | One Cashfree order per Medusa payment session, id = `mds_<paymentSessionId>`. | `createPaymentSession` passes `context.idempotency_key = paymentSession.id`; `initiatePayment` also receives `data.session_id`. Both are deterministic, so a retried/duplicated call reuses the same Cashfree order. Verified: Cashfree accepts `order_id`+`order_tags`. |
| D7 | Webhook signature: HMAC-SHA256 over `timestamp + rawBody`, base64, compared in constant time; **reject** on failure. | Cashfree docs. Uses `express` raw body (`req.rawBody`), which Medusa's `/hooks/payment/[provider]` route already forwards. |
| D8 | Refund cap = Cashfree's **collected** amount (`order_amount` minus Cashfree offers) minus refunds already issued/pending, read live from Cashfree. | Cashfree rejects `refund_amount` > collected. Verified: `GET /pg/orders/{id}` returns `order_amount`; payments carry `payment_amount`. |
| D9 | Refunds are created `STANDARD`; `PENDING` is recorded, `SUCCESS` flips Medusa's refund to succeeded, `FAILED`/`CANCELLED` surfaces as a failed refund. | Cashfree refund statuses. Medusa's `refundPayment` marks the refund succeeded when the provider call returns, so the provider must resolve the outcome before returning where possible. |
| D10 | Tax: `tp_system` (flat-rate) with a **0% default rate** for `in`, because Indian GST is destination-state based and the brief excludes GST breakdown logic. | Region metadata drives what the storefront shows; no GST split. |
| D11 | Calculated weight = `max(actual_weight, volumetric_weight)` per item, summed; volumetric divisor **5000** cmÂ³/kg (Delhivery's own divisor, returned in the rate response). | Verified: rate API returns `"divisor": 5000`. |
| D12 | Delhivery cached 5 min via Medusa's Cache Module (`Modules.CACHE`), keyed by mode + PIN + destination PIN + chargeable grams + payment mode. | Delhivery's rate API is metered; the 5-minute TTL keeps a checkout session's prices stable. |
| D13 | Email transport: minimal custom SMTP notification provider on **Nodemailer**, registered for `email` only. | No maintained Medusa v2 SMTP provider exists on npm; `@medusajs/notification-local` only logs. Swappable by changing `providers[]` in `medusa-config.ts`. |
| D14 | Emails are triggered from **subscribers** only, and are de-duplicated on `(template, resource_id)` via the notification module's `idempotency_key`. | Medusa notifications take an idempotency key, so webhook retries never duplicate a mail. |
| D15 | Cashfree offers: Medusa records the **full cart total** as captured; Cashfree's `order_amount` (net of offer) is stored only as provider metadata and used solely for the refund cap. | Brief requirement. No shortfall states. |
| D16 | **One shipping mode per serviceability answer.** "One mode unavailable" is never produced by Delhivery: across 40+ PIN codes and two weight slabs, `md=S` and `md=E` always agreed (both priced or both refused). Serviceability is per PIN, not per mode. | Live API probes against `track.delhivery.com`. The UI still distinguishes both-unavailable from one-unavailable, because "one" can legitimately arise when a single request fails; see `availability.ts`. |
| D17 | **Delhivery throttles with HTTP 200 + an XML body**, not 429. | Live API: `<?xml ...><root><detail>Request was throttled. Expected available in 5 seconds.</detail></root>` returned with status 200. The client detects the text before parsing JSON, otherwise a throttle reads as an empty quote. |
| D18 | Unserviceable/missing PIN returns **no `calculated_amount`**, never `0`. | Medusa's provider contract: a result without `calculated_amount` means "price can't be resolved" and the option is disabled. `0` would be read as free shipping and let an undeliverable cart through. |
| D19 | Shipping is always quoted as **`pt=Pre-paid`**. Delhivery bills COD with a handling charge (â‚¹40 on a â‚¹52 base), but Medusa prices shipping at the delivery step, before a payment method exists, and the pricing context carries no payment collection, so a COD rate can never be requested. | `cartFieldsForCalculateShippingOptionsPrices` contains no payment fields. Partly recovered by the flat packaging amount (D32); the remainder is absorbed. See "Deviations" below. |
| D20 | Manual fulfilment only; the **AWB is a native Medusa `FulfillmentLabel`** created by the admin's shipment step, not provider data. | `POST /admin/orders/:id/fulfillments` then `/shipments` with `labels[{tracking_number, tracking_url, label_url}]`; verified the admin order page renders it as a tracking link. |
| D21 | Delivery dates come from Delhivery's **Expected TAT API**, cached like the rate, and are shown under each shipping option. The exact `expected_delivery_date` is preferred over the day count because Delhivery has already excluded Sundays and holidays. | Live: `tat: 4, expected_delivery_date: "2026-12-05"` for Surface to `560001`; `tat: 3` for Express. A failed TAT call never withholds the price. |
| D22 | An ACTIVE Cashfree order with **no payment attempt is `idle`**, not `pending_authorization`. | Verified live: the order the payment step creates has `order_status: ACTIVE` and `payments: []`. Treating that as in-flight locked the cart and broke "go back and fix the address". `updatePayment` re-prices the gateway order to the cart, so no stale amount can be paid. |
| D23 | Email is sent from **subscribers** via `sendEmail`, which owns the idempotency key and swallows send errors. | A replayed webhook never duplicates a mail (the notification module skips an existing key), and an SMTP failure can never roll back an order or payment. Verified: repeated events produced one email. |
| D24 | **No payment-failed email.** Medusa emits no event when a checkout payment fails, because no order exists yet. | Checked the event reference: only `payment.captured` and `payment.refunded` exist. The failure is shown in the checkout UI with the friendly reason from Phase 1. Documented rather than wired to an event that never fires. |
| D25 | Summary lines use **`item_total`**, not `subtotal`. | In Medusa v2 `subtotal` includes shipping, so printing it beside a shipping line made items look like they already contained shipping and the total looked wrong. Verified against a real order: â‚¹1,299.00 + â‚¹45.68 = â‚¹1,344.68. |
| D32 | **Retail shipping = carrier + packaging + express premium, marked up, then rounded UP to the nearest â‚¹x9.** | Delhivery bills transport only, so its quote is not a sellable price. Packaging (â‚¹30, same for both modes) recovers the box and packing time. Rounding last means a carrier price change can never produce loose paise. Rounding **up**, never to nearest, because rounding a cost down sells below cost. |
| D33 | **Express carries its own premium (â‚¹40) before rounding.** | Delhivery's express gap on a short lane is only â‚¹2.36 (Bengaluru 45.68 / 48.04). With â‚¹30 packaging and x9 rounding both options became **â‚¹79**, which reads as a bug and gives no reason to choose the faster service. Verified after the fix: â‚¹79 and â‚¹119. |
| D34 | **Fallbacks are carrier-equivalent (â‚¹69 / â‚¹169), not retail figures**, and get no express premium. | The pipeline applies packaging and rounding to them, so an outage quotes **â‚¹99 / â‚¹199** â€” the same shape and the same two prices the customer otherwise sees. Verified live with an invalid token: both options priced and were labelled as estimates. |
| D35 | **Shipping is displayed with no paise**; item prices and totals keep them. | `formatINRShipping` (backend email) and `maximumFractionDigits: 0` (storefront shipping lines, collapsed summary, review, order page). A whole-rupee price with `.00` reads like a billed cost rather than a price. |

## Cashfree status mapping (verified against docs + sandbox)

| Cashfree `order_status` | Cashfree `payment_status` | Provider `authorizePayment` | Provider webhook action (`getWebhookActionAndData`) | Medusa result |
|---|---|---|---|---|
| `PAID` | `SUCCESS` | `captured` (data marks `captured: true`) | `captured` | Payment authorized + captured, cart completes, order created |
| `ACTIVE` | none yet | `pending_authorization` | `pending` | Order created with `pending_authorization`; email "payment processing" |
| `ACTIVE` | `PENDING` (UPI/bank late auth) | `pending_authorization` | `pending` | Same; webhook later promotes |
| `EXPIRED` | â€” | `canceled` when re-checked | `canceled` | Session cancelable, customer retries |
| `TERMINATED` | â€” | `canceled` | `canceled` | Retry allowed |
| `PAID` via refund fully reversed | â€” | `captured` stays | â€” | Refund flow, not payment flow |
| â€” | `FAILED` | `error`/throws on authorize | `failed` | Cart stays open, retry allowed |
| â€” | `USER_DROPPED` | `pending_authorization` (may still settle) | `pending` | Cart stays open, retry allowed after `TERMINATED` |
| webhook `REFUND_STATUS_WEBHOOK` | refund `SUCCESS` | â€” | `not_supported` (handled by subscriber) | Medusa refund marked succeeded |
| webhook `REFUND_STATUS_WEBHOOK` | refund `FAILED`/`CANCELLED` | â€” | `not_supported` | Refund marked failed, admin sees it |

Medusa `PaymentSessionStatus`: `pending` â†’ `requires_more` â†’ `authorized` â†’ `captured`, plus `canceled`, `error`, `pending_authorization`.

## Custom code inventory (everything else is a Medusa primitive)

| File | Why no primitive exists |
|---|---|
| `src/modules/cashfree/{service,client}.ts` | Payment provider interface, no maintained v2 Cashfree provider (npm's `medusa-payment-cashfree` is Medusa v1, 2022) |
| `src/modules/delhivery/{service,client}.ts` | Fulfillment provider interface, no Delhivery provider on npm at all |
| `src/lib/delhivery/weight.ts` | Chargeable-weight rule (max of actual vs volumetric, summed per line). Pure function so it can be unit-tested; no primitive exists because weight rules are carrier-specific |
| Storefront `checkout/components/shipping/availability.ts` | Classifies the quote responses into "nothing available / one unavailable / fallback" and supplies the customer-facing message. Kept out of the component so the rule is readable and testable; Medusa only reports "the option has no price" |
| `src/modules/notification-smtp/service.ts` + email layout | Notification provider interface; no maintained v2 SMTP provider |
| `src/subscribers/*.ts` (one per event class) | Medusa ships no customer emails |
| `src/jobs/reconcile-pending-cashfree-payments.ts` | Medusa ships no reconciliation for a provider's lost webhooks |
| `src/workflows/validate-cart-not-awaiting-payment.ts` (hook on `refreshPaymentCollectionForCartWorkflow`) | Medusa has no "cart locked while a gateway attempt may settle" rule |
| `src/api/store/carts/[id]/payment-status/route.ts` | Storefront needs live gateway status for the pending/pay screens; no store route exposes a provider's live status |
| `src/api/store/cashfree/return/route.ts` | Cashfree's browser return needs a server-side source-of-truth check; Medusa's webhook route only accepts POST from the gateway |
| Admin widget `src/admin/widgets/order-cashfree-refund-cap.tsx` | Surfaces the refund cap and the non-refundable offer difference in the order screen |
| Storefront: `modules/checkout/components/cashfree-payment` + payment-state handling in `payment-button`/`review`/`payment` | Checkout UI for the new provider and its states |
| Phase 0 seed + env edits | Brief explicitly asks to edit the seed in place |

## Phase 0: India baseline

### Seed (edit `apps/backend/src/migration-scripts/initial-data-seed.ts` in place)
- [ ] Store: `supported_currencies: [{ inr, is_default: true }]` only; name "Kurnool Store" is *not* required â€” keep "Default Store".
- [ ] Region: `India`, `inr`, countries `["in"]`, `payment_providers: ["pp_system_default"]` (Cashfree added in Phase 1), metadata = `DEFAULT_REGION_STORE_POLICIES` with INR-realistic values (`shipping_rate: 79`).
- [ ] Tax region: `in` â†’ `tp_system`; the default rate is created at 0% (documented trade-off).
- [ ] Stock location: `Hyderabad Warehouse` (`Plot No 42, 3rd Floor, Cyber Towers`, `HITEC City, Madhapur`, Hyderabad, Telangana 500081, India`, `country_code: "IN"`, `province: "Telangana"`, `postal_code: "500081"`, phone `+91 90000 00000`).
- [ ] Fulfillment set `Hyderabad Warehouse delivery`, service zone `India` with geo zone `in` only.
- [ ] Shipping options: one placeholder **flat** INR option `Standard Shipping` (`â‚¹79`), `manual_manual`, replaced by Delhivery in Phase 2. Express removed (Delhivery will add it).
- [ ] Categories/options/handles unchanged (storefront routes rely on them).
- [ ] Prices: whole rupees, realistic Indian DTC values. `T-Shirt â‚¹1,299`, `Sweatshirt â‚¹2,499`, `Sweatpants â‚¹1,999`, `Shorts â‚¹1,499` â€” all variants of a product share its price.
- [ ] Every variant: `weight: 300` (grams â€” Medusa stores weight in grams), `length: 20`, `width: 15`, `height: 5` (cm).
- [ ] Inventory levels unchanged.
- [ ] `seed-demo-products.ts`: prices become INR whole rupees (`199 + 50*n` range), weights stay 300 g, add the same default dimensions.

### Env / storefront
- [ ] `apps/storefront/.env.template`: `NEXT_PUBLIC_DEFAULT_REGION=in`; keep other vars.
- [ ] `apps/storefront/src/middleware.ts` fallback default `in` instead of `dk`.
- [ ] `src/lib/data/regions.ts` fallback `regionMap.get("in")` instead of `"us"`.
- [ ] `src/lib/util/money.ts`: default locale `en-IN` so `â‚¹1,299` renders Indian-style.
- [ ] `src/lib/constants.tsx`: Cashfree provider entry (Phase 1) and INR in `noDivisionCurrencies`? **No** â€” INR has paise; Medusa stores rupees as-is, so no division. Leave the list alone.
- [ ] Confirm country selector renders a single option and checkout address form works with `in` only (Playwright).
- [ ] `apps/backend/.env.template`: add `CASHFREE_*`, `DELHIVERY_*`, `SMTP_*` placeholders in later phases (each phase adds its own).

### Scenarios / edge cases (Phase 0)
1. Fresh `db:migrate` + seed succeeds from an empty database.
2. Storefront shows â‚¹ prices, India only, no EUR/USD anywhere.
3. Country selector shows only India.
4. COD checkout completes end to end; admin shows the order.
5. Cart totals in INR at every step.
6. Product/variant pages still work (handles preserved).
7. Admin region tax/provider lists show India/INR only.
8. Admin product edit form shows weight/dimensions (needed by Phase 2).
9. `/store/regions` returns exactly one region with one country.
10. Baseline test suite still passes.

## Phase 1: Cashfree

### Files
- `src/modules/cashfree/client.ts` â€” fetch wrapper: base URL by env, `x-api-version: 2026-01-01` (2026-01-01 per skills; verified live), timeouts (10 s), bounded retries with backoff on 429/5xx, `RETRY` on network only.
- `src/modules/cashfree/service.ts` â€” `AbstractPaymentProvider<CashfreeOptions>`.
- `src/modules/cashfree/index.ts`.
- `src/lib/cashfree-status.ts` â€” one source of truth for status mapping and for `isTerminalPaymentStatus`.
- `medusa-config.ts` â€” register both providers.
- Env: `CASHFREE_ENVIRONMENT`, `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET`, `CASHFREE_RETURN_URL`, `CASHFREE_WEBHOOK_URL` (derived), `CASHFREE_API_VERSION` default `2026-01-01`.

### Method mapping
| Medusa method | Cashfree call |
|---|---|
| `initiatePayment` | `POST /pg/orders` (deterministic `order_id`, `order_tags.session_id`, `order_meta.return_url` + `notify_url`), returns `{ id: order_id, data: { cashfree_order_id, payment_session_id, order_amount, ...} }` |
| `updatePayment` | `GET /pg/orders/{id}`; if `ACTIVE` and amount changed â†’ `PATCH /pg/orders/{id}`; if `PAID` return captured data; if terminal â†’ new order id |
| `deletePayment` | `PATCH /pg/orders/{id}` `order_status: TERMINATED` (only if `ACTIVE`) |
| `authorizePayment` | `GET /pg/orders/{id}` â†’ map to `captured` / `pending_authorization` / `canceled` / throw on failure |
| `capturePayment` | No-op (Cashfree captures on success) â†’ returns stored data |
| `cancelPayment` | `GET` then `PATCH â€¦ TERMINATED` when `ACTIVE`; refund if `PAID` |
| `refundPayment` | Collected-amount cap check â†’ `POST /pg/orders/{id}/refunds` with `refund_id = idempotency_key` |
| `retrievePayment` | `GET /pg/orders/{id}` â†’ `{ data }` |
| `getPaymentStatus` | `GET /pg/orders/{id}` â†’ `PaymentSessionStatus` |
| `getWebhookActionAndData` | verify â†’ `GET` order â†’ action + `session_id` (from `order_tags.session_id`) |

### Storefront
- `modules/checkout/components/cashfree-payment/index.tsx` â€” mounts Cashfree Drop-in v3 with `paymentSessionId` from the session data; on resolve calls a server action that re-checks status and completes the cart.
- `lib/data/cashfree.ts` â€” server actions: `retrieveCashfreeSessionData`, `syncCashfreePayment`, `retrievePaymentState`.
- `components/payment-button/index.tsx` â€” `CashfreePaymentButton` branch.
- `components/payment/index.tsx` â€” Cashfree needs no "enter details" step.
- `components/review/index.tsx` â€” render the payment state panel (pending / failed / expired / success).
- `lib/constants.tsx` â€” `isCashfree`, provider title/icon.

### Scenarios / edge cases (Phase 1)
1. Success (UPI `testsuccess@gocash`) â†’ order, captured payment, confirmation page.
2. Failure (UPI `testfailure@gocash`) then retry succeeds â†’ one order, one payment.
3. User closes the modal without paying â†’ cart open, retry allowed, no order.
4. Pending â†’ success (simulated slow UPI via `testsuccess@gocash` on a bank flow).
5. Pending â†’ failure.
6. Webhook never arrives â†’ return-URL sync completes; if the browser is also closed, the scheduled job completes it within its window.
7. Duplicate webhook â†’ one order; out-of-order (FAILED after SUCCESS) â†’ no regression; invalid signature â†’ 400 and no state change.
8. Offer applied at Cashfree (â‚¹1000 cart, â‚¹900 collected) â†’ order `paid`, payment amount â‚¹1000, metadata carries â‚¹900.
9. Full refund; partial refund; failed refund; two partial refunds summing to the cap.
10. Offer case: â‚¹900 succeeds, â‚¹900.01 rejected with the admin message, cumulative partials respect the cap.
11. Admin cancels a prepaid order with refund (normal and offer-discounted).
12. Admin screens: payment state, capture, refund list, order status after each scenario.
13. Refresh / back / reopen at every stage: never a duplicate charge.
14. Two tabs on one cart: second tab sees the pending state, no second Cashfree order.
15. Cart edit while pending â†’ blocked with a clear message.
16. Browser closed after paying â†’ webhook creates the order.
17. Every state in the storefront message table renders its message + action.
18. COD unchanged.

## Phase 2: Delhivery

### Files
- `src/modules/delhivery/client.ts` â€” token auth (`Authorization: Token â€¦`), 6 s timeout, bounded retries (2) with backoff, strict response parsing.
- `src/modules/delhivery/service.ts` â€” `AbstractFulfillmentProviderService`.
- `src/modules/delhivery/index.ts` â€” `ModuleProvider(Modules.FULFILLMENT, â€¦)`.
- `src/lib/delhivery/weight.ts` â€” chargeable weight (pure function, unit-tested).
- Storefront `checkout/components/shipping/availability.ts` â€” quote classification + message, used by the shipping step.
- Seed: two calculated options (Surface `S`, Express `E`), `provider_id: delhivery_delhivery`.
- Env: `DELHIVERY_TOKEN`, `DELHIVERY_BASE_URL`, `DELHIVERY_PICKUP_PINCODE`, `DELHIVERY_FALLBACK_SURFACE_AMOUNT`, `DELHIVERY_FALLBACK_EXPRESS_AMOUNT`, `DELHIVERY_RATE_MARKUP_PERCENT`.

### Behavior
- `getFulfillmentOptions` â†’ Surface + Express descriptors (`md: S|E`).
- `canCalculate` â†’ true for both.
- `validateOption` â†’ requires `md` âˆˆ {S, E}.
- `calculatePrice` â†’ PIN serviceability (`/c/api/pin-codes/json/`), then rate (`/api/kinko/v1/invoice/charges/.json`), cache 5 min, flat fallback with `fallback: true` in the response. **Never throws**, because one throw removes both options.
- Response parsing treats **HTTP 200 + XML as a throttle** and retries; a 400/401/5xx is a final "unavailable" for that request.
- `validateFulfillmentData` â†’ passes the shipping method's data through.
- `createFulfillment` â†’ no Delhivery API call (manual fulfilment); stores the method's mode only.
- `cancelFulfillment` / returns / documents â†’ no carrier call, empty results.
- Storefront: no price â†’ radio disabled with "Unavailable" + a reason-specific message; both vs one unavailable are distinguished.

### Scenarios / edge cases
1. Surface and Express both priced from Hyderabad â†’ Bengaluru.
2. Light cart (1 Ã— 300 g).
3. Heavy cart (10 Ã— 300 g).
4. Volumetric-dominant cart (variant dimensions edited via admin to 60Ã—40Ã—30 â†’ 14.4 kg volumetric).
5. Unserviceable PIN `999999` â†’ no price, message, no crash.
6. Delhivery timeout (`DELHIVERY_BASE_URL` pointed at a black hole) â†’ fallback price.
7. Throttle / 5xx â†’ fallback after bounded retries.
8. COD checkout with Delhivery rates.
9. Cashfree checkout with Delhivery rates.
10. Admin creates a fulfillment, enters AWB, marks shipped and delivered.
11. Missing or non-numeric PIN â†’ no request, "enter a 6-digit PIN" message.
12. Embargo PIN (`remarks: "Embargo"`) â†’ treated as not serviceable, distinct message.

## Phase 3: Email

### Files
- `src/modules/notification-smtp/{index,service}.ts` â€” Nodemailer transport, verify at boot (log only).
- `src/lib/email/{layout,render,types,templates/*}.ts` â€” one base layout, plain-text alternative.
- `src/subscribers/email-order-placed.ts`, `email-payment-state.ts`, `email-order-canceled.ts`, `email-fulfillment.ts`, `email-return.ts`, `email-refund.ts`.
- `medusa-config.ts` â€” notification module with the SMTP provider for `email` and the local provider for `feed`.
- Env: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.

### Templates
`order-placed`, `payment-pending`, `payment-failed`, `order-canceled`, `shipment-created`, `order-delivered`, `return-requested`, `return-received`, `refund-issued`.

### Scenarios
1. Order placed (COD) â†’ one email with items, totals, address, method, status.
2. Order placed (Cashfree success) â†’ same, payment status "Paid".
3. Pending payment â†’ "processing" email, no "failed" email.
4. Failed payment â†’ failure email with retry link; no "pending" and "failed" both for one attempt.
5. Cancelled â†’ email with refund note when prepaid.
6. Shipped with AWB â†’ tracking link; partial shipment lists only its items.
7. Delivered â†’ confirmation + help text.
8. Return requested and received.
9. Refund issued â†’ amount, method, timeline; offer case states the collected amount clearly.
10. Webhook replay â†’ no duplicate email.
11. SMTP failure â†’ order/payment/fulfilment unaffected, error logged.

## Phase 4: Customer account recovery

Not in the original brief. Found during review: signup, signin and signout worked
(starter template), but **reset was missing entirely** and the "change password"
form was a stub that only called `console.info`.

### Decisions

| # | Decision | Why |
|---|---|---|
| D26 | Reset uses Medusa's native routes (`POST /auth/customer/emailpass/reset-password` and `/update`), no custom backend route. | Both are shipped and the token rules (purpose `reset`, `jti` single-use, 15 min) are already enforced in `validate-token.js`. Re-implementing would be strictly worse. |
| D27 | One subscriber, `auth.password_reset`, sends the link. | That is the only event Medusa emits for this; nothing sends the email itself. |
| D28 | Every "send me a link" answer is identical whether or not the address exists. | Medusa's route already never throws on an unknown identity (`throwOnError: false`); the form must not undo that, or it becomes an account-existence oracle. Verified: unknown address â†’ same `201`, no email. |
| D29 | No "your password changed" email. | `auth.password_updated` **does not exist** in 2.23.1. `AuthWorkflowEvents` contains only `PASSWORD_RESET` and `VERIFICATION_REQUESTED`. A subscriber on it could never fire, so it was removed rather than shipped dead. |
| D30 | Changing a password from the profile verifies the current password by logging in, then starts the same emailed reset. | Medusa's `update` route accepts only a reset-purpose token, so an in-session change cannot reuse it. The login proves intent; the emailed link still has to be opened, so this cannot set a password without inbox access. |
| D31 | Reset link is `/in/reset-password?token=...`. | The token is a JWT; dots and padding do not belong in a path segment. |

### Files
- **Backend:** `src/subscribers/email-password-reset.ts`, `src/lib/email/urls.ts` (shared `storefrontBase()` + `resetPasswordUrl()`), `passwordResetEmail()` in `src/lib/email/templates.ts`. `order.ts` now uses the shared base helper instead of its own copy.
- **Storefront:** `lib/data/customer.ts` (`requestPasswordReset`, `resetPassword`, real `updatePassword`), `modules/account/templates/reset-password-template.tsx`, `app/[countryCode]/(main)/reset-password/page.tsx`, `profile-password` rewritten, "Forgot your password?" link on sign-in, `ProfilePassword` un-commented on the profile page.

### Verification (real flows, not claims)

| Check | Result |
|---|---|
| Signup â†’ signin â†’ signout | Works (`signup@example.com`, logged in as "Hello Signup") |
| Forgot-password link â†’ request | `/in/reset-password`, "Check your email" |
| Email delivered | Subject `Reset your password` in Mailpit, link present |
| Link â†’ set new password | "Password updated" |
| New password works | `HTTP 200` |
| Old password rejected | `HTTP 401` |
| Token reuse | `HTTP 401` (single-use enforced) |
| Unknown address | Same `201`, **no email sent** (no leak) |
| Profile change with wrong current password | "That password is not correct" |
| Profile change with correct password | Second independent reset email delivered |
| Same change completed via that link | Login with the new password `HTTP 200`; the two earlier passwords both `401` |

### Not done
- No "password changed" notice (see D29 â€” no event exists).
- A customer who is signed in and changes their password stays signed in; Medusa does not revoke existing sessions on password change, and this work does not add that.

## Phase 5: Shipping price presentation

Not in the original brief. Requested after review: the customer was seeing
Delhivery's raw cost (â‚¹45.68), with no packaging recovered and no control over
how the number looked.

### Verified prices

| Destination | Carrier quote (S / E) | Charged (S / E) |
|---|---|---|
| Bengaluru `560001` | 45.68 / 48.04 | **â‚¹79 / â‚¹119** |
| Delhi | 68.94 / 96.99 | **â‚¹99 / â‚¹169** |
| 10 Ã— 300 g | 233.76 / 477.94 | **â‚¹269 / â‚¹549** |
| Volumetric 60Ã—40Ã—30 (14.4 kg) | 430.08 / â€” | **â‚¹469 / â€”** |
| Delhivery unreachable (fallback) | â€” | **â‚¹99 / â‚¹199**, labelled "estimated" |

### Verified in the running store

- Delivery step shows **â‚¹79 / â‚¹119** with no decimals.
- Selecting Surface collapses to "Delhivery Surface â‚¹79".
- Review step shows "Delhivery Surface â‚¹79" (it used a different render path and
  still showed `â‚¹79.00` until fixed).
- COD order #13 completed: total **â‚¹1,378.00** = 1,299.00 items + 79 shipping.
- Confirmation email raw MIME contains `Shipping: =E2=82=B979` â€” the correct
  UTF-8 â‚¹, with the item and total lines keeping their paise.
- With an invalid Delhivery token, both options still price at **â‚¹99 / â‚¹199**,
  show no arrival dates, and carry "Delivery charges for this address are
  estimated."

### Bugs found while building this

| Bug | Cause | Fix |
|---|---|---|
| `roundUpToNineEnding(69.5)` returned **69** | Rounded to nearest, which is *below* the input and below cost | `Math.ceil` before adjusting to the x9, with a 1e-9 tolerance so float dust (69.0000000001) does not escalate to â‚¹79 |
| Surface and Express both priced **â‚¹79** | A â‚¹2.36 carrier gap is erased by â‚¹30 packaging and x9 rounding | Per-mode express premium, applied before rounding |
| Fallback quoted **â‚¹239** for express | The premium was applied to the operator's own configured figure | Premium applies only to live carrier quotes |
| `â‚¹79.00` in the review step and collapsed summary | `convertToLocale` defaults to 2 fraction digits; only the option list was fixed first | `maximumFractionDigits: 0` on every shipping display, plus a shipping-only `formatINRShipping` for email |
| Test asserted "packaging before rounding" with arithmetic that passed either way | The chosen numbers happened to agree under both orders | Replaced with a case where rounding first leaves a non-x9 figure |

96 unit tests pass (77 before this work). Build and lint clean apart from the
pre-existing `import.meta` admin-widget error and 4 pre-existing warnings.

## Phase 6: shipping caps, re-quote on cart edit, and per-product weights

### Decisions

| # | Decision | Why |
|---|---|---|
| D36 | **Surface is capped at â‚¹499, Express at â‚¹799.** | A heavy or bulky cart otherwise quotes a shipping price that looks like a mistake and loses the order. The cap is charged as-is, so it need not end in 9: a limit is not a price. Configurable, `0` disables. |
| D37 | **The delivery step re-quotes when `cart.items` changes.** | A calculated rate depends on chargeable weight. The re-quote effect depended only on the method list and the PIN, neither of which changes when a quantity does, so the option list kept prices fetched before the edit. |
| D38 | **Each product seeds its own weight and dimensions.** | Every variant previously shared 300 g / 20Ã—15Ã—5. Because the rate is derived from chargeable weight, every product and every variant quoted the same shipping price, which reads as "shipping is not calculated at all". |

Seeded weights now: t-shirt 300 g (25Ã—20Ã—4), sweatshirt 550 g (30Ã—24Ã—6),
sweatpants 650 g (32Ã—26Ã—7), shorts/merch 200 g (20Ã—15Ã—10).

### Verified against the live API

All to `560001`, one unit unless stated:

| Cart | Surface | Express |
|---|---|---|
| T-shirt (300 g) | â‚¹79 | â‚¹119 |
| Sweatshirt (550 g) | â‚¹119 | â‚¹169 |
| Shorts (200 g) | â‚¹119 | â‚¹169 |
| Sweatpants (650 g) | â‚¹159 | â‚¹209 |
| Sweatpants Ã— 2 | â‚¹209 | â‚¹289 |
| Sweatpants Ã— 5 | â‚¹309 | â‚¹579 |
| Sweatpants Ã— 10 | â‚¹419 | **â‚¹799** (capped) |
| Sweatpants Ã— 15 / 25 / 40 | **â‚¹499** | **â‚¹799** |

And in the browser, the cart-edit path that was reported:

| Step | Shipping shown |
|---|---|
| T-shirt only, qty 1 | â‚¹79 |
| + 1 Ã— sweatpants | â‚¹169 |
| Sweatpants qty â†’ 4 (cart total 2.9 kg) | **â‚¹309** |
| Checkout totals after that edit | shipping â‚¹309.00, total â‚¹9,604.00 |

The cart total agreed with the option list, so the re-quote reaches the total and
not just the display.

### What was NOT a bug

The price for a *given* weight was already correct, and quantity already reached
the backend correctly (verified from the provider's own input: qty 1 â†’ 300 g,
qty 3 â†’ 900 g, qty 6 â†’ 1800 g). The two real causes were the stale re-quote
(D37) and the uniform seed weights (D38), which together made shipping look
broken and identical.

## Phase 7: India-only audit

Everything the storefront, dashboard, seed and search index can render is now
Indian. No alternative region, currency or warehouse remains.

### Fixed

| Item | Was | Now |
|---|---|---|
| Search index currencies | `["eur", "usd"]` (backend) and storefront copy | `["inr"]` in both |
| Storefront default country | `"dk"` | `"in"` |
| Warehouse | Kurnool, Andhra Pradesh 518001 | **Hyderabad, Telangana 500081** |
| Fulfillment set | `Kurnool Warehouse delivery` | `Hyderabad Warehouse delivery` |
| Delhivery rate origin | `518001` (env + template + tests) | `500081` |

The address forms are deliberately left as the starter ships them: the country
select is driven by the region (so it already offers only `in`) and the state is
a free-text "State / Province" input. A closed Indian state list was tried and
removed on request — merchants preferred the plain text field.

### Verified after a clean re-seed

| Check | Result |
|---|---|
| Regions | exactly one: `India` / `inr` / `in` |
| Store currencies | exactly one: `inr`, default |
| Stock location | `Hyderabad Warehouse`, Telangana, 500081, IN |
| Shipping options | both attached to Hyderabad Warehouse |
| Country dropdown in checkout | options: `in` only |
| Live rates from the new origin | Surface ₹79, Express ₹119 to 500081 |
| Admin | 200 |

### Left alone deliberately

- `noDivisionCurrencies` in the storefront constants lists KRW/JPY/VND and
  similar. It is a correctness guard for zero-decimal currencies, not a region
  list, and is unused; removing it would add risk for no benefit.
- The store name stays `Default Store` (the storefront displays `STORE_NAME`).

## Baseline record (before Phase 0)

| Check | Result |
|---|---|
| Backend test suite | No test files exist yet (`test:unit`, `test:integration:*` match nothing). Adding unit tests in Phase 1/2 means the suite becomes meaningful. |
| Storefront test suite | None by design. |
| Click-through | Deferred until the seed runs (DB was empty â€” container was absent, recreated fresh). Behaviour recorded per phase. |

## Verification status

| Phase | Delivered | Verified | Remaining |
|---|---|---|---|
| 0 | India seed, INR pricing, storefront defaults | Fresh reset, COD order #1 at â‚¹1,378, â‚¹ formatting, single-region API | Browser click-through of every page |
| 1 | Cashfree provider, webhook signature gate, sync route, pending states, cart lock, reconciliation job, refund cap, admin widget | **Card payment end to end through the storefront UI**; **real webhooks delivered through a Cloudflare tunnel** created order #6; **failure** (insufficient funds) shows the friendly reason, retry allowed, no order; **USER_DROPPED** shows "not completed", retry allowed, no order; **PENDING** shows "do not pay again", retry disabled, no order; **offer applied** (cart â‚¹2,078, charged â‚¹1,978) records â‚¹2,078 captured and caps refunds at â‚¹1,978, shown in the admin widget; **cart edit blocked** while pending; **webhook never arrives** recovered by the reconciliation job into order #10 | Scenario 7's out-of-order variant; two-tab; browser-closed-after-pay |
| 2 | Delhivery fulfillment provider (Surface + Express calculated options), chargeable weight, 5-min cache, flat fallback, unserviceable handling, storefront messages, manual AWB fulfilment, **delivery-date estimates** | **Both modes priced in the browser with arrival dates** ("Arrives by Sat, 5 Dec" / "Fri, 4 Dec" to Bengaluru â€” identical to Delhivery's TAT API); **heavy cart** 10 Ã— 300 g scaled to â‚¹263.76/â‚¹527.94; **volumetric-dominant** 60Ã—40Ã—30 cm (14.4 kg) quoted â‚¹460.08, matching Delhivery for 14,400 g; **unserviceable PIN 999999** â†’ both radios disabled, "Unavailable", clear message, no crash; **missing/non-numeric PIN** â†’ "enter a 6-digit PIN"; **API unreachable** â†’ flat â‚¹79/â‚¹149 fallback labelled as estimated, checkout still completes; **COD order #1** placed with Delhivery Surface at â‚¹45.68 in the total; **admin fulfilment** created, AWB `1234567890123` typed in, shipped and delivered, shown in the admin order page with a tracking link; **Cashfree order #2** with Delhivery Express â‚¹48.04 charged â‚¹1,347.04 via the real Drop-in and webhook; **full checkout walked forwards and backwards** with an unpaid order â€” address, item, shipping method and quantity changes all allowed and the gateway amount tracked every change; 60 unit tests pass; build + lint clean | Nothing outstanding for this phase |
| 3 | SMTP notification provider (Nodemailer, swappable), one base layout with HTML + plain text, subscribers for order placed / payment captured / cancelled / shipped with AWB / delivered / returns / refunds, per-resource idempotency | **Six emails produced by real flows and read from Mailpit**: order confirmed (COD), shipped with AWB and tracking link, delivered, partial refund, cancelled. **Gmail transport verified** with a real send (`VERIFY OK`, message sent). Raw MIME is `multipart/alternative` with correct UTF-8 quoted-printable â‚¹. A repeated event produced one email. 77 unit tests pass; build + lint clean | Returns and late payment capture are wired but not exercised (see the matrix) |

### Bugs found and fixed during Phase 1 verification

| Bug | Cause | Fix |
|---|---|---|
| Completion compensation refunded a paid order | `cancelPayment` refunded any PAID gateway order; Medusa calls it as compensation when cart completion loses a race | `cancelPayment` only terminates an ACTIVE order and never moves money; refunds happen only through the explicit admin flow |
| Reconciliation could re-authorize an authorized session | The job did not check for an existing Payment record | It now skips sessions that already have a payment |
| Refund failed with `refund_amount: should be numeric` | Medusa passes the refund's raw big-number `{ value, precision }`, so `Number(...)` was `NaN` | `toMajorUnits` normalises number, numeric string, and `{ value, precision }` |
| The payment record lost its Cashfree order id after a refund | Medusa replaces `payment.data` with the provider's response wholesale | The refund response spreads the previous data back in |
| A paid order was classified as still settling | `GET /orders/{id}` omits the `payments` array, so "no successful attempt" was indistinguishable from "not loaded" | A PAID order with unloaded attempts is captured; the client now also loads attempts so a genuinely pending one stays pending |
| The cart survived a successful Cashfree payment | The return page redirected to the confirmation without clearing the cart cookie, so the header still showed "Cart (1)" and the cart page showed a purchased item | The return page and the pay button now clear the cart cookie and revalidate the order cache, exactly as the COD `placeOrder` path does |
| The cart guard never blocked anything | `refreshPaymentCollectionForCartWorkflow` loads a cart with only payment-session **ids**, so the guard's `provider_id` lookup found nothing and every edit was allowed. An edit deletes the session, losing a payment that may still settle | The guard now loads the session rows itself before deciding |
| A never-attempted UPI link looked like a payment in flight | `NOT_ATTEMPTED` was treated as "still settling", so a customer who never submitted anything saw "do not pay again" | No submitted attempt on an ACTIVE order is now `failed`, which is retryable |
| The offer-funded refund cap was wrong | Cashfree keeps `order_amount` at the cart total and records the real charge in `payment_amount`; the cap read `order_amount`, so an admin could refund more than was ever collected | `collectedFrom` reads `payment_amount` from the successful attempt and reports the offer difference separately |

### Bugs found and fixed during Phase 2 verification

| Bug | Cause | Fix |
|---|---|---|
| A rejected Delhivery request was retried three times | The client retried every `DelhiveryUnavailableError`, but a 400 (invalid PIN/shipment) and a 401 (bad token) are final for that request | `DelhiveryUnavailableError` carries `retryable`; only throttles, 5xx and transport failures retry, and a final failure still falls back to the flat charge |
| A missing PIN told the customer "we cannot deliver" | With no 6-digit PIN the storefront skips the request, so no `reason` came back and the generic unserviceable text was shown | The component passes `missingPincode` into the classifier, which now returns the "enter a 6-digit PIN" message |
| Unserviceable options rendered as a blank price | The provider returns no `calculated_amount` (correct: `0` would mean free shipping), and the old UI printed `-` | The row reads "Unavailable", the radio is disabled, and a reason-specific message explains why |
| Going back to the address step failed with "A payment for this cart is still being confirmed" | The Cashfree order created when the payment step opens is `ACTIVE` with zero attempts. `toSessionStatus` treated "no attempts" as an asynchronous debit in flight, so the cart guard locked the cart | A new `idle` state covers "ACTIVE, nothing attempted". It maps to session `pending` (payable, re-priceable) and leaves the cart editable; only a genuine unsettled attempt still locks it |
| No delivery date shown in checkout | The TAT API was not used at all | `expected_tat` is fetched per lane, cached, returned on the quote and rendered as "Arrives by Sat, 5 Dec" |

### Bugs found and fixed during Phase 3 verification

| Bug | Cause | Fix |
|---|---|---|
| The email summary double-counted shipping | Medusa v2's `subtotal` **includes** shipping, so printing it beside a shipping line made items look like they already contained it and the total looked wrong | The summary uses `item_total` (goods only), so items + shipping âˆ’ discount = total |
| Shipment and delivery emails never sent | `shipment.created` / `delivery.created` carry only `{ id }`, a fulfillment id, with no `order_id` | The order is resolved from the fulfillment through the order-fulfillment link |
| Refund emails never sent | `payment.refunded` carries only `{ id }`, which is the **payment** id: no order, no refund, no amount | Order and amount are resolved payment â†’ collection â†’ order, with the latest refund supplying the figure |
| A partial refund was described as offer-funded | The note compared the refund amount to the order total, so any partial refund looked like a shortfall | It compares what was actually collected (`data.order_amount`) to the order total |

### Card testing note

Cashfree's sandbox card flow works end to end in a real Chrome profile: test card `4706131211212123`, expiry `03/28`, CVV `123`, holder `Test`, OTP `111000`. Choosing "Pay without saving the card" opens Cashfree's 3DS simulator in a second tab; selecting `SUCCESS` there returns to the storefront and creates the order. The card number must be typed in a single pass into Cashfree's iframe â€” re-clicking the field resets it.

## Open items to report at the end
- The Cashfree payment sheet must be driven in a real Chrome profile; the default headless profile only offers UPI QR there. Card, UPI and netbanking all work in the real browser.
- Cashfree does not document a way to simulate "pending UPI that later succeeds"; the status mapping covers it and the unit tests pin it.
- Delhivery rate limits are not published numerically; bounded retries, a 5-minute cache and a flat fallback are the mitigation.
- The offer-funded difference is not refundable through the gateway, by design.
