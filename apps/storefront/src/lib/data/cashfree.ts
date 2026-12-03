"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders, getCacheTag, getCartId, removeCartId } from "./cookies"
import { revalidateTag } from "next/cache"

export type StorePaymentState =
  | "paid"
  | "pending"
  | "failed"
  | "dropped"
  | "expired"
  | "none"

export type StorePayment = {
  state: StorePaymentState
  order_id?: string
  message?: string
  retry_allowed: boolean
}

const EMPTY: StorePayment = { state: "none", retry_allowed: false }

/**
 * A transport failure is not a payment state.
 *
 * The route itself answers `pending` when the gateway is unreachable, which is
 * the right answer for a payment that may already be in flight. This failure is
 * different: the storefront never got an answer at all, so nothing is known
 * about the payment and the review step must still offer a way to pay.
 */
const UNKNOWN: StorePayment = { state: "none", retry_allowed: true }

/**
 * The live payment state for a cart, always from the backend, which asks
 * Cashfree. Never from the return URL or the browser.
 */
export async function retrievePaymentState(
  cartId: string
): Promise<StorePayment> {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.client
    .fetch<{ payment: StorePayment }>(`/store/carts/${cartId}/payment-status`, {
      method: "GET",
      headers,
      cache: "no-store",
    })
    .then(({ payment }) => payment)
    .catch(() => UNKNOWN)
}

/**
 * Drops the cart cookie after an order exists, so the header and cart page stop
 * showing a cart that has already become an order. Mirrors what the COD path
 * does in `placeOrder`.
 */
export async function clearCompletedCart(): Promise<void> {
  const orderCacheTag = await getCacheTag("orders")
  revalidateTag(orderCacheTag, { expire: 0 })
  await removeCartId()
}

/**
 * Asks the backend to re-check Cashfree and, when the payment landed,
 * complete the cart. Safe to call repeatedly: both sides are idempotent.
 */
export async function syncCashfreePayment(
  cartId?: string
): Promise<StorePayment> {  const id = cartId ?? (await getCartId())

  if (!id) {
    return EMPTY
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.client
    .fetch<{ payment: StorePayment }>("/store/cashfree/sync", {
      method: "POST",
      body: { cart_id: id },
      headers,
      cache: "no-store",
    })
    .then(({ payment }) => payment)
    .catch(() => ({ ...EMPTY, state: "pending", retry_allowed: false }))
}
