# Phase 2 verification matrix — Delhivery shipping

Every rate below was produced by the running store against Delhivery's live API
(`track.delhivery.com`), then cross-checked against the same quote requested
directly from Delhivery. Origin is the Kurnool warehouse, PIN `518001`.

## Rates

| # | Scenario | Cart | Destination | Surface | Express | Delhivery API agrees |
|---|---|---|---|---|---|---|
| 1 | Two modes, one unit | 1 × 300 g | Bengaluru `560001` | ₹45.68 | ₹48.04 | yes |
| 2 | Two modes, heavier | 1 × 300 g | Delhi `110053` | ₹68.94 | ₹96.99 | yes |
| 3 | Heavy cart | 10 × 300 g | Delhi `110053` | ₹263.76 | ₹527.94 | yes |
| 4 | Volumetric-dominant | 1 × 300 g, 60×40×30 cm | Bengaluru `560001` | ₹460.08 | ₹1170.83 | yes — Delhivery bills 14,400 g |

The volumetric case is the important one: the parcel weighs 300 g but occupies
72,000 cm³, so the chargeable weight is `max(300, 72000/5000 × 1000) = 14,400 g`.
The store quoted exactly Delhivery's rate for 14,400 g, which proves the
`max(actual, volumetric)` rule and the 5000 divisor are wired correctly.

## Failure and edge cases

| # | Scenario | Storefront | API | Checkout |
|---|---|---|---|---|
| 5 | Unserviceable PIN `999999` | Both options "Unavailable", disabled, "We cannot deliver to this PIN code yet…" | `calculated_amount` absent, `unserviceable: true`, `reason: not_serviceable` | Continue disabled; no crash |
| 6 | Non-numeric PIN (e.g. city typed in the PIN field) | "Enter a 6-digit PIN code…" | `reason: missing_postal_code` | Continue disabled |
| 7 | No PIN yet | Same message; no request is sent | — | Continue disabled |
| 8 | Delhivery host unreachable | Both options priced ₹79 / ₹149 with "charges are estimated" | `fallback: true`, `reason: delhivery_unavailable` | Checkout completes |
| 9 | Delhivery throttle (HTTP 200 + XML) | Falls back after two retries instead of quoting nothing | `fallback: true` | Checkout completes |
| 10 | One mode priced, the other not | "One delivery method could not be priced…" and the priced one stays selectable | — | Can continue |

Cases 5 and 10 are different code paths. Case 5 is "both unavailable"; case 10
would only happen if a single request failed. Delhivery's own API never produced
case 10 in testing — serviceability is per PIN, not per mode (see below).

## Serviceability is per PIN, not per mode

Across 40+ PIN codes (`110053`, `560001`, `400001`, `190001`, `194101`, `744101`,
`790001`, `793001`, `781001`, `737101`, `682001`, `682551`, `833101`, `480001`,
`481001`, `494661`, `246443`, `835222`, `172114`, …) and two weight slabs
(300 g and 40 kg), the Surface and Express endpoints always agreed: both priced,
or both refused. A PIN Delhivery marks `NSZ` or `Embargo` stops both modes at
once.

That is why "one of them unavailable" is handled as a *request-level* failure
rather than a carrier-level state.

## Order and fulfillment

| # | Step | Result |
|---|---|---|
| 11 | COD checkout with a Delhivery rate | Order #1, shipping ₹45.68, total ₹1,344.68 (₹1,299 + ₹45.68) |
| 12 | Order carries the mode | `order_shipping_method.name = "Delhivery Surface"`, `amount = 45.68`, option `data = {"md":"S"}` |
| 13 | Admin creates a fulfilment | Manual provider, no carrier call |
| 14 | Admin enters the AWB | `tracking_number = 1234567890123`, `label_url` and `tracking_url` stored on a native `FulfillmentLabel` |
| 15 | Admin marks shipped | `shipped_at` set; admin order page shows the AWB as a tracking link |
| 16 | Admin marks delivered | `delivered_at` set; order page shows "Delivered" |
| 17 | Cashfree checkout with a Delhivery rate | Order #2, Delhivery Express ₹48.04, Cashfree charged ₹1,347.04, payment `completed`, exactly one payment |

Order #2 was driven end to end in Chrome: address → Delhivery Express selected
→ Cashfree Drop-in opened at **₹1,347.04** (proving the shipping charge reaches
the gateway) → card `4706131211212123` → "pay without saving" → OTP `111000` →
confirmation page showing ₹1,347.04 paid. The real webhook delivered through the
Cloudflare tunnel completed the payment.

Medusa requires `label_url` alongside `tracking_number` when creating a
shipment — omitting it is rejected with `Field 'labels, 0, label_url' is
required`. The admin UI supplies it; an API caller must too.

## Known limitations

- **Always quoted prepaid.** Delhivery bills COD with an extra handling charge
  (₹40 on a ₹52 base). Medusa prices shipping at the delivery step, before a
  payment method is chosen, and its pricing context contains no payment
  collection, so a COD rate cannot be requested. The store absorbs that
  difference. Fixing it properly needs a payment-aware pricing step, which is
  outside this phase.
- **Sandbox staging host is down.** `staging-express.delhivery.com` returns
  `502` for both endpoints, so these tests ran against the live host with the
  provided token.
- **Rate limiting is real but undocumented numerically.** The rate endpoint
  throttles with HTTP 200 + XML; a 5-minute cache and bounded retries absorb it.
  The serviceability endpoint is far more generous.
- **No shipment creation, manifest or pickup.** By design for this phase: the
  admin creates the fulfilment and types the AWB.

## Delivery estimates

Delhivery's **Expected TAT API** (`/api/dc/expected_tat`) supplies the transit
time for a lane, and the storefront shows it under each option.

| Lane (from Kurnool `518001`) | Surface | Express |
|---|---|---|
| Bengaluru `560001` | 4 days, "Arrives by Sat, 5 Dec" | 3 days, "Arrives by Fri, 4 Dec" |
| Delhi `110053` | 6 days | 3 days |

- Both the day count and the exact date are requested; the date is preferred
  because Delhivery has already skipped Sundays and holidays.
- The promised date is computed from the next pickup window: same day before
  15:00, otherwise the next day.
- The estimate is an extra, never a condition: if the TAT call fails the price
  still stands and the option simply shows no date.
- `mot` must match the mode (`S`/`E`), and unserviceable PINs answer
  `success: false`, which is treated as "no estimate" rather than an error.

## Checkout walk-through

Every step was driven forwards and backwards against the running store, with
the Cashfree order open but unpaid:

| # | Step | Result |
|---|---|---|
| 1 | Set address | allowed |
| 2 | Add an item | allowed |
| 3 | Change address (back to step 1) | allowed |
| 4 | Choose a shipping method | allowed |
| 5 | Open the payment step | session `pending`, not `pending_authorization` |
| 6 | Go back and change the address again | **allowed** (previously blocked) |
| 7 | Change the shipping method | allowed |
| 8 | Change the quantity | allowed |
| 9 | Gateway order after all that | Cashfree amount matched the new cart total exactly (₹2,688.16) |

