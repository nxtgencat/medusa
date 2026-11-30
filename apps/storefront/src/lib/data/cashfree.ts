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
    .catch(() => ({ ...EMPTY, state: "pending", retry_allowed: false }))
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
