import { MedusaError } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  CashfreeClient,
  type CashfreeOrder,
} from "../../modules/cashfree/client"
import {
  toSessionStatus,
  type CashfreePaymentStatus,
} from "./status"

/** What the storefront is allowed to know about a Cashfree payment. */
export type StorePaymentState =
  | "paid"
  | "pending"
  | "failed"
  | "dropped"
  | "expired"
  | "none"

export type ResolvedStorePayment = {
  state: StorePaymentState
  order_id?: string
  cashfree_order_id?: string
  /** Friendly text for the customer. Never raw gateway codes. */
  message?: string
  /** Present only when the storefront may offer a retry. */
  retry_allowed: boolean
}

export const CASHFREE_PROVIDER_ID = "pp_cashfree_cashfree"

type CashfreeSessionData = {
  cashfree_order_id?: string
  payment_session_id?: string
}

type CartPaymentSession = {
  id: string
  provider_id: string
  status: string
  data?: CashfreeSessionData | null
}

type CartPaymentCollection = {
  payment_sessions?: CartPaymentSession[]
}

export type CartWithPayment = {
  id: string
  completed_at?: string | null
  payment_collection?: CartPaymentCollection | null
}

/**
 * The customer-visible state of a cart's Cashfree payment, always read from
 * the gateway (the source of truth), never from the browser's return URL.
 */
export async function resolveStorePaymentState({
  cart,
  client,
  existingOrderId,
}: {
  cart: CartWithPayment
  client: CashfreeClient
  existingOrderId?: string | null
}): Promise<ResolvedStorePayment> {
  const session = findCashfreeSession(cart)

  if (!session) {
    return { state: "none", retry_allowed: false }
  }

  const cashfreeOrderId = session.data?.cashfree_order_id

  if (!cashfreeOrderId) {
    return {
      state: "pending",
      message: "Preparing your payment.",
      retry_allowed: false,
      order_id: existingOrderId ?? undefined,
    }
  }

  const order = await fetchOrderOrNull(client, cashfreeOrderId)

  if (!order) {
    return {
      state: "pending",
      cashfree_order_id: cashfreeOrderId,
      message: "We could not reach the payment gateway. Try again in a moment.",
      retry_allowed: false,
      order_id: existingOrderId ?? undefined,
    }
  }

  const resolved = toSessionStatus({
    order_status: order.order_status,
    payments: (order.payments ?? []) as Array<{
      payment_status: CashfreePaymentStatus
    }>,
  })

  switch (resolved) {
    case "captured":
      return {
        state: "paid",
        cashfree_order_id: cashfreeOrderId,
        order_id: existingOrderId ?? undefined,
        retry_allowed: false,
      }
    case "canceled":
      return {
        state: "expired",
        cashfree_order_id: cashfreeOrderId,
        order_id: existingOrderId ?? undefined,
        message: "This payment session expired. Start the payment again.",
        retry_allowed: true,
      }
    case "failed":
      return {
        state: "failed",
        cashfree_order_id: cashfreeOrderId,
        order_id: existingOrderId ?? undefined,
        message: friendlyReason(order),
        retry_allowed: true,
      }
    default:
      return {
        state: "pending",
        cashfree_order_id: cashfreeOrderId,
        order_id: existingOrderId ?? undefined,
        message:
          "Your payment is being confirmed. Do not pay again. We will email you the result.",
        retry_allowed: false,
      }
  }
}

/**
 * Cashfree reports the reason inside the failed attempt. Keep the mapping
 * small and never show the raw code.
 */
function friendlyReason(order: CashfreeOrder): string {
  const attempt = (order.payments ?? []).find(
    (payment) => payment.payment_status === "FAILED"
  ) as
    | { error_details?: { error_reason?: string; error_source?: string } }
    | undefined

  const reason = attempt?.error_details?.error_reason?.toLowerCase() ?? ""

  if (reason.includes("insufficient")) {
    return "The payment did not go through because the account had insufficient funds."
  }
  if (reason.includes("declin")) {
    return "The payment was declined by the bank. Try another method."
  }
  if (reason.includes("network") || reason.includes("timeout")) {
    return "The payment did not go through because of a bank or network error."
  }

  return "The payment did not go through. Your cart is saved, so you can try again."
}

export function findCashfreeSession(
  cart: CartWithPayment
): CartPaymentSession | undefined {
  return (cart.payment_collection?.payment_sessions ?? []).find(
    (session) => session.provider_id === CASHFREE_PROVIDER_ID
  )
}

async function fetchOrderOrNull(
  client: CashfreeClient,
  orderId: string
): Promise<CashfreeOrder | null> {
  try {
    return await client.fetchOrder(orderId)
  } catch {
    return null
  }
}

/** Builds the client from the same environment the provider module reads. */
export function createCashfreeClientFromEnv(): CashfreeClient {
  const clientId = process.env.CASHFREE_CLIENT_ID
  const clientSecret = process.env.CASHFREE_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Cashfree credentials are not configured."
    )
  }

  return new CashfreeClient({
    environment:
      process.env.CASHFREE_ENVIRONMENT === "production"
        ? "production"
        : "sandbox",
    clientId,
    clientSecret,
  })
}

/** Loads the cart with the fields the resolver and storefront need. */
export async function loadCartForPaymentState(
  container: MedusaContainer,
  cartId: string
): Promise<CartWithPayment | null> {
  const query = container.resolve("query")
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "completed_at",
      "payment_collection.id",
      "payment_collection.payment_sessions.id",
      "payment_collection.payment_sessions.provider_id",
      "payment_collection.payment_sessions.status",
      "payment_collection.payment_sessions.data",
    ],
    filters: { id: cartId },
  })

  return (data[0] as CartWithPayment | undefined) ?? null
}

/** Finds the order already created from this cart, if any. */
export async function findOrderForCart(
  container: MedusaContainer,
  cartId: string
): Promise<string | null> {
  const query = container.resolve("query")
  const { data } = await query.graph({
    entity: "order_cart",
    fields: ["order_id"],
    filters: { cart_id: cartId },
  })

  return (data[0] as { order_id?: string } | undefined)?.order_id ?? null
}
