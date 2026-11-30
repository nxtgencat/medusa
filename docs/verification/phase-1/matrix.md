# Phase 1 verification matrix — Cashfree

Every row was driven against the live Cashfree sandbox with the store running:
a real card payment in the storefront UI, real UPI simulator outcomes, real
webhooks through a Cloudflare tunnel, and the admin API/panel for refunds.
"Admin" means what the Medusa admin API returned, which is what the panel renders.

## Payment outcomes

| # | Scenario | Gateway state | Storefront | Order created | Admin | Evidence |
|---|---|---|---|---|---|---|
| 1 | Success (card, full UI) | `PAID`, attempt `SUCCESS` | Confirmation page, "₹1,378.00 paid" | Yes, #4, #5 | Payment captured, cart cleared | Card flow, 3DS simulator |
| 2 | Failure, then retry | `ACTIVE`, attempt `FAILED` | "insufficient funds", retry allowed | No | No payment | Order not created; cart editable |
| 3 | User dropped | `ACTIVE`, attempt `USER_DROPPED` | "Payment was not completed. Your cart is saved", retry allowed | No | No payment | Cart editable again |
| 4 | Pending → success | `PAID` after settlement | `pending`, retry disabled, then confirmation | Yes, created by the webhook | Payment captured | Order #6 |
| 5 | Pending that never resolves | `ACTIVE`, attempt `PENDING` | `pending`, retry disabled, "we will email you" | No | No payment | Sandbox PENDING is terminal |
| 6 | Webhook never arrives | `PAID`, session `pending` | `paid`, no order yet | **Yes, after the job** | Payment captured | Order #10, tunnel stopped |
| 7 | Duplicate webhooks | `PAID` | One order | One order | One payment | Cashfree delivered 3+ times |
| 8 | Invalid signature | — | — | No change | No change | `Invalid Cashfree webhook signature` |
| 9 | Offer applied | `PAID`, `payment_amount` ₹1,978 | Confirmation, ₹2,078 total | Yes, #7 | ₹2,078 captured, refund cap ₹1,978 | ₹100 funded by offer |

## Refunds

| # | Scenario | Requested | Result | Refunded after |
|---|---|---|---|---|
| 10 | Full refund, no offer | ₹2,078 | OK | ₹2,078 / cap ₹0 |
| 11 | Partial refund | ₹700 | OK | ₹700 / cap ₹1,378 |
| 12 | Second partial to the cap | ₹1,378 | OK | ₹2,078 / cap ₹0 |
| 13 | Over the captured amount | ₹2,000 | Rejected by Medusa's captured-amount guard | unchanged |
| 14 | Offer order, over the collected amount | ₹1,978 | Rejected: "Cashfree recorded ₹1,978.00 … refund up to ₹1,878.00" | unchanged |
| 15 | Offer order, exactly the cap | ₹1,878 | OK | ₹1,978 / cap ₹0 |
| 16 | Prepaid cancellation | cancel, then ₹2,078 | Order `canceled`, exactly one refund | ₹2,078 / cap ₹0 |

The offer order's admin card reads: order total ₹2,078, collected ₹1,978,
already refunded ₹1,978, refundable ₹0, plus "₹100.00 of this order was funded
by a Cashfree offer. Cashfree settles that part, so it cannot be refunded
through the payment gateway."

## Cart protection

| # | Scenario | Result |
|---|---|---|
| 17 | Edit items while a payment may settle | Blocked: "A payment for this cart is still being confirmed…" |
| 18 | Edit after a failed attempt | Allowed |
| 19 | COD checkout | Unaffected |

## Known behaviour worth knowing

- **Sandbox `PENDING` never settles.** The simulator leaves the attempt at
  `PENDING` permanently, so "pending → success" was proven through a real
  webhook on a paid order (row 4) rather than by waiting for the simulator.
- **Order status stays `pending` after payment.** That is Medusa's
  *fulfillment* status (nothing shipped yet), not the payment. Payment state is
  `completed` on the payment collection and "Captured" on the payment.
- **Offer orders show "Partially refunded".** Medusa compares refunds against
  the order total (₹2,078), while only ₹1,978 can ever be refunded through
  Cashfree. The admin card shows the real numbers; the badge is Medusa's
  built-in summary.
- **`cancelOrderWorkflow` does not refund.** Cancelling a paid order is
  followed by an explicit refund, which is why `cancelPayment` never moves
  money on its own.
