import { PaymentSessionStatus } from "@medusajs/framework/utils"

/** Cashfree order lifecycle values, as returned by `GET /pg/orders/{id}`. */
export type CashfreeOrderStatus =
  | "ACTIVE"
  | "PAID"
  | "EXPIRED"
  | "TERMINATED"
  | "TERMINATION_REQUESTED"

/** Values of `data.payment.payment_status` on a Cashfree payment attempt. */
export type CashfreePaymentStatus =
  | "SUCCESS"
  | "FAILED"
  | "PENDING"
  | "USER_DROPPED"
  | "NOT_ATTEMPTED"

export type CashfreePaymentAttempt = {
  payment_status: CashfreePaymentStatus
  payment_amount?: number
  bank_reference?: string | null
  payment_method?: string | null
}

export type CashfreeOrderLike = {
  order_status: CashfreeOrderStatus
  payments?: CashfreePaymentAttempt[]
}

export type ResolvedSessionStatus =
  | "captured"
  | "pending_authorization"
  | "canceled"
  | "failed"
  | "idle"

/**
 * The single source of truth for turning a Cashfree order into Medusa's view
 * of a payment session. Everything (provider, storefront status, cron, cart
 * guard) reads this instead of re-deriving the rules.
 *
 * `idle` is the important distinction: an ACTIVE order that nobody has tried to
 * pay yet. Creating a payment session creates a Cashfree order, so merely
 * opening the payment step leaves one ACTIVE with no attempts. That carries no
 * payment risk — no attempt means Cashfree cannot debit anything — and it must
 * not be treated as a payment in flight, or the customer cannot go back and fix
 * their address. If they later pay, they pay the amount on that order, and
 * `updatePayment` re-prices the order to the cart whenever the cart changes.
 */
export function toSessionStatus(order: CashfreeOrderLike): ResolvedSessionStatus {
  const payments = order.payments ?? []

  if (order.order_status === "PAID") {
    // `GET /orders/{id}` omits the payments array, so an empty list on a PAID
    // order means "no attempt was loaded", not "nothing succeeded". The order
    // status itself is the authoritative signal that money was collected.
    if (!payments.length) {
      return "captured"
    }

    return payments.some((p) => p.payment_status === "SUCCESS")
      ? "captured"
      : "pending_authorization"
  }

  if (
    order.order_status === "EXPIRED" ||
    order.order_status === "TERMINATED" ||
    order.order_status === "TERMINATION_REQUESTED"
  ) {
    return "canceled"
  }

  // ACTIVE: the customer may still be at the gateway, or a bank debit may
  // still be settling. Only call it failed when every attempt so far failed.
  const attempts = payments.filter((p) => p.payment_status !== "NOT_ATTEMPTED")

  // Nothing was ever submitted: no money can move, so this is not in flight.
  if (!payments.length || !attempts.length) {
    return "idle"
  }

  const allFailed = attempts.every(
    (p) => p.payment_status === "FAILED" || p.payment_status === "USER_DROPPED"
  )

  return allFailed ? "failed" : "pending_authorization"
}

/**
 * PAID never changes again, and a terminating or dead order can no longer be
 * paid either.
 */
export function isTerminalOrderStatus(status: CashfreeOrderStatus): boolean {
  return (
    status === "PAID" ||
    status === "EXPIRED" ||
    status === "TERMINATED" ||
    status === "TERMINATION_REQUESTED"
  )
}

/**
 * A new Cashfree order may only be created once the previous one can no
 * longer be paid. ACTIVE and PAID are both unsafe.
 */
export function canStartNewAttempt(status: CashfreeOrderStatus): boolean {
  return (
    status === "EXPIRED" ||
    status === "TERMINATED" ||
    status === "TERMINATION_REQUESTED"
  )
}

/**
 * Maps the resolved status onto Medusa's payment session status enum.
 *
 * `idle` becomes `pending`: the session exists and can be paid or re-priced,
 * but nothing is in flight. It is deliberately NOT `pending_authorization`,
 * which Medusa reads as "an asynchronous debit may still settle".
 */
export function toPaymentSessionStatus(
  status: ResolvedSessionStatus
): PaymentSessionStatus {
  switch (status) {
    case "captured":
      return PaymentSessionStatus.CAPTURED
    case "pending_authorization":
      return PaymentSessionStatus.PENDING_AUTHORIZATION
    case "canceled":
      return PaymentSessionStatus.CANCELED
    case "failed":
      return PaymentSessionStatus.ERROR
    case "idle":
      return PaymentSessionStatus.PENDING
  }
}
