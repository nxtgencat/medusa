# Phase 3 verification matrix — transactional email

Every email below was produced by driving a real flow against the running store
and read back from a local mail catcher (Mailpit), not from unit tests. The
Gmail transport was verified separately with a real send.

## What was sent

| # | Flow | Trigger event | Subject received | Pass |
|---|---|---|---|---|
| 1 | Cash-on-delivery order placed | `order.placed` | `Order #3 confirmed` | yes |
| 2 | Order placed again (fresh cart) | `order.placed` | `Order #4 confirmed` | yes |
| 3 | Parcel shipped with AWB | `shipment.created` | `Order #5 is on its way` | yes |
| 4 | Parcel delivered | `delivery.created` | `Order #3 was delivered` | yes |
| 5 | Partial refund issued | `payment.refunded` | `Refund issued for order #2` | yes |
| 6 | Order cancelled | `order.canceled` | `Order #6 has been cancelled` | yes |

Idempotency was exercised by sending the same event more than once: the
notification module's `idempotency_key` (derived from the order and, for
refunds and shipments, the resource) rejected the repeats, so no duplicate
emails were delivered.

## What each email contains

Order confirmed (order #4, read from the raw MIME):

```
Items: ₹1,299.00
Shipping: ₹45.68
Total: ₹1,344.68
Medusa T-Shirt (S / Black) x1 — ₹1,299.00
Method: Delhivery Surface
Payment: Cash on delivery
Delivery address
  Email Buyer
  12 Mail Road
  560001 Bengaluru
  Karnataka, IN
```

Items + shipping equals the total exactly. That caught a real bug (below).

Shipped (order #5):

```
Carrier: Delhivery
Tracking number: 5556667778889
These are the items in this shipment:
Medusa T-Shirt (S / Black) x1 — ₹1,299.00
Track your parcel: https://www.delhivery.com/track/package/5556667778889
```

Refund (order #2, a partial refund):

```
We have issued a refund of ₹50.00 for order #2.
Refunded: ₹50.00
Back to: your original payment method
Expected: 5–7 working days
```

No offer note appears for a plain partial refund — the note only fires when the
payment actually collected less than the order total.

## Gmail transport

Verified with a real send through `smtp.gmail.com:587` using an App Password:

```
VERIFY OK
SENT <1d4e226e-8f61-4b9a-e285-b7d40b8ee707@gmail.com>
```

A normal account password is rejected by Google; 2-Step Verification plus an App
Password is required. The password was supplied through a private secret card,
used once, and never written into the project.

## Delivery format

- `multipart/alternative` with **both** `text/plain` and `text/html`.
- Quoted-printable UTF-8, so `₹` travels as `=E2=82=B9` and `–` as `=E2=80=93`.
  These are correct; they only look odd when a console decodes the raw file.
- HTML is table-based with inline styles and a 600px column that shrinks, which
  is what Outlook and Gmail both honour.

## Bugs found and fixed while verifying

| Bug | Cause | Fix |
|---|---|---|
| The summary double-counted shipping, making subtotal equal total | In Medusa v2 `subtotal` **includes** shipping; the email printed it next to a shipping line | The summary uses `item_total` (goods only), labelled "Items", so items + shipping − discount = total |
| Shipment and delivery emails never sent | `shipment.created` and `delivery.created` carry only `{ id }` (a fulfillment id) — no `order_id`, so the subscriber returned early | The order is resolved from the fulfillment through the order-fulfillment link |
| Refund emails never sent | `payment.refunded` carries only `{ id }`, and that id is the **payment** id — no order, no refund, no amount | The order and amount are resolved payment → collection → order, and the latest refund on that payment supplies the figure |
| A partial refund was described as offer-funded | The note compared the refund amount to the order total, so any partial refund looked like a shortfall | The note compares what was actually collected (`data.order_amount`) to the order total |

## Deliberate deviation: no payment-failed email

The brief asks for a "payment failed or dropped" email. Medusa emits **no event
when a payment fails at checkout**: no order exists yet, so there is nothing for
a subscriber to key on. The customer sees the failure immediately in the
checkout UI, with the friendly reason (already built in Phase 1).

Building one on an unemitted event would produce code that looks wired but
silently never runs, so the template was removed instead of left in place.

## Known limits

- **Gmail deliverability** is weaker than a transactional provider, and a
  personal account is capped at roughly 500 recipients a day; passing it returns
  `550 5.4.5` and blocks sending for up to 24 hours. Move to Resend/Postmark/SES
  before real volume — that is one `providers[]` entry, no template change.
- **Returns** (`order.return_requested` / `order.return_received`) are wired but
  were not exercised, because no return flow was driven in this phase.
- **Late payment capture** (`payment.captured` on an order that was `awaiting`)
  is wired but not exercised, because the sandbox never leaves a Cashfree
  payment in a state that settles after checkout.
