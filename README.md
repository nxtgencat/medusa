# DTC Starter — India, Cashfree, Delhivery, transactional email

A Medusa v2 DTC store for **India only**: one region, INR, Cashfree payments,
Delhivery shipping rates, and transactional email. Built on the Medusa DTC
Starter with a Next.js storefront.

There is exactly one region (`India`, `inr`, country `in`), one store currency
and one warehouse — **Hyderabad, Telangana 500081**, which is also the Delhivery
rate origin. The product search index holds INR prices only. The country select
offers India alone, because it is built from the region.

- Branch: `feature/india-cashfree-delhivery-email` (not merged)
- Backend: Medusa 2.23.x, Node 22, PostgreSQL 15
- Storefront: Next.js App Router

---

## Quick start

```bash
pnpm install

# backend env
cp apps/backend/.env.template apps/backend/.env
# fill DATABASE_URL, CASHFREE_*, DELHIVERY_*, SMTP_*

cd apps/backend
pnpm exec medusa db:migrate     # migrations + the India seed + demo data
pnpm exec medusa user -e you@example.com -p supersecret
pnpm run dev                    # :9000, admin at /app

cd apps/storefront
pnpm run dev                    # :8000
```

A local mail catcher keeps development email off the network:

```bash
docker run -d --name medusa-mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit
# inbox: http://localhost:8025
```

Webhooks need a public HTTPS URL while developing:

```bash
cloudflared tunnel --url http://localhost:9000
# put the URL in CASHFREE_WEBHOOK_URL, then restart the backend
```

---

## What the store does

| Area | Behaviour |
|---|---|
| Currency | INR everywhere, `₹1,499.00` with Indian digit grouping |
| Region | India, country `in` only — no other regions, currencies or countries |
| Payments | **Cashfree** (cards, UPI, netbanking) and **cash on delivery** |
| Shipping | **Delhivery Surface / Express**, priced live per PIN code, with an arrival date |
| Email | Order confirmed, payment confirmed, cancelled, shipped (AWB + tracking), delivered, refunded, returns |

---

## File map

```text
apps/backend/src/
├── modules/
│   ├── cashfree/                   Cashfree payment provider
│   │   ├── index.ts                ModuleProvider registration
│   │   ├── client.ts               HTTP client: timeouts, retries, refunds
│   │   └── service.ts              AbstractPaymentProvider lifecycle
│   ├── delhivery/                  Delhivery fulfillment provider
│   │   ├── index.ts                ModuleProvider registration
│   │   ├── client.ts               Rate, serviceability and TAT calls
│   │   └── service.ts              calculatePrice + manual fulfilment
│   └── notification-smtp/          SMTP email transport
│       ├── index.ts
│       └── service.ts              Nodemailer transport, one send path
│
├── lib/
│   ├── cashfree/
│   │   ├── status.ts               THE status mapping (single source of truth)
│   │   ├── signature.ts            Webhook HMAC + constant-time compare
│   │   └── resolve-payment-state.ts  What the storefront may know
│   ├── delhivery/
│   │   └── weight.ts               Chargeable weight = max(actual, volumetric)
│   └── email/
│       ├── layout.ts               One base layout; HTML + plain text
│       ├── templates.ts            Every message, built from shared blocks
│       ├── order.ts                One way to read an order for email
│       └── send.ts                 Idempotency key + swallowed errors
│
├── api/
│   ├── store/carts/[id]/payment-status/route.ts   Live payment state
│   ├── store/cashfree/sync/route.ts               Server-side status sync
│   └── admin/orders/[id]/cashfree-refund-cap/route.ts  Cap + offer figures
│
├── subscribers/
│   ├── email-order-placed.ts       order.placed
│   ├── email-payment-settled.ts    payment.captured (late settlement)
│   ├── email-order-canceled.ts     order.canceled
│   ├── email-shipment-created.ts   shipment.created
│   ├── email-delivery-created.ts   delivery.created
│   ├── email-return.ts             order.return_requested / _received
│   ├── email-refund-issued.ts      payment.refunded
│   ├── email-password-reset.ts     auth.password_reset
│   └── payment-guards.ts           Keeps the cart guard registered
│
├── workflows/
│   └── lock-cart-while-payment-pending.ts   Cart guard on the payment refresh
│
├── jobs/
│   └── reconcile-pending-cashfree-payments.ts   Lost-webhook recovery
│
├── admin/widgets/
│   └── order-cashfree-refunds.tsx  "Cashfree refunds" card on the order screen
│
├── migration-scripts/
│   └── initial-data-seed.ts        Store, region, warehouse, shipping, catalog
│
└── scripts/
    └── seed-demo-products.ts       Optional 50-product demo catalogue
```

Storefront:

```text
apps/storefront/src/
├── modules/checkout/components/
│   ├── cashfree-payment/           Cashfree Drop-in button and its states
│   ├── payment-state/              Pending / failed / expired panels
│   └── shipping/
│       ├── index.tsx               Delivery options with prices and dates
│       └── availability.ts         Which options are unavailable, and why
└── lib/data/
    ├── cashfree.ts                 Payment status + sync calls
    └── fulfillment.ts              Shipping option pricing
```

---

## How each piece works

### Money

Medusa stores major units, so **₹1,499 is `1499`**. Nothing is multiplied or
divided by 100 anywhere — Cashfree, Delhivery and the emails all speak rupees.

### Payments (Cashfree)

One Cashfree order per Medusa payment session, id `mds_<sessionId>`, so a
refresh or a retried call reuses it instead of creating a second payable order.

The provider maps Cashfree's state onto Medusa's session states in one place
(`lib/cashfree/status.ts`):

| Cashfree | Medusa | Meaning |
|---|---|---|
| `PAID` | `captured` | Money taken, cart completes |
| `ACTIVE` + a settling attempt | `pending_authorization` | Bank debit may still land |
| `ACTIVE` + no attempt | `pending` (`idle`) | Opened the payment page, never paid |
| `ACTIVE` + every attempt failed | `error` | Retry allowed |
| `EXPIRED` / `TERMINATED` | `canceled` | Retry allowed |

The `idle` row matters: opening the payment step creates a Cashfree order, and
treating that as "in flight" used to lock the cart so a customer could not go
back and fix their address.

**Webhooks** are verified with HMAC-SHA256 over `timestamp + rawBody`, compared
in constant time, and rejected otherwise. They are idempotent, so a retry or an
out-of-order delivery cannot create a second order or a second refund.

**If the webhook never arrives**, two things recover the payment: the return
page asks Cashfree directly, and a scheduled job
(`reconcile-pending-cashfree-payments.ts`) polls old pending sessions. Both go
through Medusa's own `processPaymentWorkflow`, so completion stays idempotent.
Verified by stopping the tunnel, paying, and watching the job create the order.

**Refunds** use Medusa's native flow; the cap is what Cashfree actually
collected, minus refunds already issued. When a Cashfree offer funded part of
the order, the admin sees the collected amount and the non-refundable
difference on the order screen rather than a gateway error.

### Shipping (Delhivery)

Two calculated options, Surface and Express, priced live:

- **Chargeable weight** = the greater of actual and volumetric per item, summed.
  Delhivery's divisor is 5000 (returned by its own API).
- **Serviceability** is checked first; an unserviceable PIN shows a clear message
  and no option, rather than a blank price or a free option.
- **Arrival date** comes from Delhivery's TAT API, cached like the rate, and
  renders as "Arrives by Sat, 5 Dec".
- **If Delhivery is unreachable**, the configured flat rate is shown and labelled
  as an estimate. Checkout never dead-ends on a carrier outage.
- **Responses are parsed strictly**: Delhivery throttles with HTTP **200 plus an
  XML body**, so a status-code check alone would read a throttle as a quote.

#### How the price the customer sees is built

Delhivery bills transport only, so its quote is not the retail price:

```
carrier quote (per PIN, per mode)
  + DELHIVERY_PACKAGING_AMOUNT        packing and handling, same for both modes
  + DELHIVERY_EXPRESS_PREMIUM_AMOUNT  express only
  x (1 + DELHIVERY_RATE_MARKUP_PERCENT / 100)
  -> rounded UP to the nearest whole rupee ending in 9
```

Every shipping price therefore ends in 9 and has no paise: **₹79**, **₹119**,
**₹199**. Two reasons. A raw ₹45.68 reads like a cost passed straight through,
while ₹79 reads like a price; and ₹69 sits just under ₹70, which reads smaller
for one rupee less.

Rounding is **always up**, never to nearest, so shipping is never sold below cost.

The **express premium** exists because Delhivery's own express gap can be ₹2.36
(the Bengaluru lane quotes 45.68 and 48.04). Packaging plus rounding would
flatten both to ₹79, showing two identical prices with no reason to pick the
faster one. The premium keeps them distinct — ₹79 and ₹119.

**Caps.** Surface never exceeds **₹499** and Express never exceeds **₹799**,
however heavy the cart. A very bulky order otherwise quotes a number that looks
like a mistake. A capped price is charged as-is, so it may not end in 9 — a
limit is not a price. Set them with `DELHIVERY_MAX_SURFACE_AMOUNT` and
`DELHIVERY_MAX_EXPRESS_AMOUNT`; `0` means no cap.

**Cart edits re-quote.** The delivery step re-fetches prices when the cart's
items change, because a calculated rate depends on chargeable weight. Editing a
quantity on `/cart` therefore updates the shipping price when you return to
checkout.

The **fallbacks are carrier-equivalent figures**, not retail ones: packaging and
rounding apply to them too, so an outage quotes **₹99 / ₹199** rather than a
different shape of number the customer would notice. They get no speed premium,
since the operator sets the express figure directly.

Prices live in `lib/delhivery/pricing.ts` and are covered by unit tests that
assert the never-below-cost and always-x9 properties.

Fulfilment stays manual: the admin creates the fulfilment and types the AWB in
Medusa, which stores it as a native label and gives the customer a tracking link.

### Email

One base layout renders `html` and a plain-text `text` twin from the same blocks,
so spacing, escaping and the footer exist once. Every send goes through
`lib/email/send.ts`, which:

- sets an **idempotency key** per purpose and resource, so a replayed webhook
  never sends twice;
- **swallows send errors** and logs them, so a mail failure can never roll back
  an order or a payment.

The transport is SMTP: Gmail today, any provider tomorrow by changing
`providers[]` in `medusa-config.ts`. No template changes.

Messages sent: order confirmed, payment settled, cancelled, shipped (with AWB and
tracking link), delivered, return requested/received, refund issued, and
**password reset**.

---

### Accounts and password recovery

Signup, signin and signout come from the starter template and work as-is.
Password recovery was missing and has been added:

```
/in/account            sign in · "Forgot your password?"
/in/reset-password     request a link (no token)
                       set a new password (with ?token=...)
```

- **Reset** uses Medusa's native auth routes. The token is a JWT with purpose
  `reset`, is **single-use**, and expires in **15 minutes**; the backend
  enforces all three.
- **Requesting a link never reveals whether an address has an account.** The
  same message is shown and the same `201` returned either way, and no email is
  sent for an unknown address.
- **Changing a password from the profile** verifies your current password first,
  then sends the same reset link. Medusa's update route accepts only a
  reset-purpose token, so the emailed link is what actually completes the
  change — this keeps inbox access a requirement.

`STOREFRONT_URL` must be set, or no reset link can be built. The subscriber logs
an error rather than sending a link-less email; `CASHFREE_RETURN_URL` is used as
a fallback origin.

There is **no "your password changed" notice**, because Medusa 2.23 emits no
event for it. See `todo.md` D29.

---

## Environment

Every secret is an env var; nothing is committed. See
`apps/backend/.env.template` for the annotated list.

| Variable | Purpose |
|---|---|
| `CASHFREE_ENVIRONMENT` | `sandbox` or `production` |
| `CASHFREE_CLIENT_ID` / `_SECRET` | API credentials |
| `CASHFREE_WEBHOOK_URL` | Public HTTPS webhook endpoint |
| `CASHFREE_RETURN_URL` | Where the customer lands after paying |
| `DELHIVERY_TOKEN` | Delhivery API token |
| `DELHIVERY_BASE_URL` | `https://track.delhivery.com` |
| `DELHIVERY_PICKUP_PINCODE` | Warehouse PIN the rates ship from |
| `DELHIVERY_PACKAGING_AMOUNT` | Packing/handling added to every quote (`30`) |
| `DELHIVERY_EXPRESS_PREMIUM_AMOUNT` | Extra for express before rounding (`40`) |
| `DELHIVERY_FALLBACK_SURFACE_AMOUNT` / `_EXPRESS_` | Carrier-equivalent base when unreachable (`69` / `169` → ₹99 / ₹199) |
| `DELHIVERY_RATE_MARKUP_PERCENT` | `0` passes Delhivery's cost through |
| `DELHIVERY_MAX_SURFACE_AMOUNT` / `_EXPRESS_` | Ceiling per mode (`499` / `799`); `0` disables |
| `SMTP_HOST` / `_PORT` / `_SECURE` | Mail transport |
| `SMTP_USER` / `_PASS` / `_FROM` | Credentials and sender |
| `STOREFRONT_URL` | Used for "view your order" links |

### Gmail

A normal account password is **rejected**. Enable 2-Step Verification, create an
App Password, and use it as `SMTP_PASS` with `smtp.gmail.com:587`.

Known limits before real volume: a personal account is capped at roughly **500
recipients a day**, after which Google returns `550 5.4.5` and blocks sending for
up to 24 hours; and deliverability is weaker than a transactional provider. Move
to Resend, Postmark or SES first.

---

## Testing

```bash
cd apps/backend
$env:TEST_TYPE='unit'; $env:NODE_OPTIONS='--experimental-vm-modules'
pnpm exec jest --runInBand        # 77 unit tests
```

Covered: Cashfree's status mapping (including `idle`), Delhivery's client
(throttling, 401/400/5xx, TAT, unreadable responses), chargeable weight, and the
email layout and templates (escaping, INR grouping, summary arithmetic).

Verification evidence, with what was driven through the real UI:

- `docs/verification/phase-1/matrix.md` — payment outcomes, refunds, cart lock
- `docs/verification/phase-2/matrix.md` — rates, delivery dates, failures, fulfilment
- `docs/verification/phase-3/matrix.md` — every email, read from the mail catcher

Design decisions and every bug found during verification are in `todo.md`.
