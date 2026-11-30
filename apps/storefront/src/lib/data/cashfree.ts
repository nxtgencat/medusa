"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders, getCartId } from "./cookies"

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
 * Asks the backend to re-check Cashfree and, when the payment landed,
 * complete the cart. Safe to call repeatedly: both sides are idempotent.
 */
export async function syncCashfreePayment(
  cartId?: string
): Promise<StorePayment> {
  const id = cartId ?? (await getCartId())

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
