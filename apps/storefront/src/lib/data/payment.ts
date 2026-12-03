"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { HttpTypes } from "@medusajs/types"
import { CASHFREE_PROVIDER_ID } from "@lib/constants"

/**
 * Whether this deployment actually has a Cashfree account wired up.
 *
 * Medusa registers the provider from `medusa-config.ts`, so it appears in the
 * list even when the client id and secret are empty. Offering it then gives the
 * customer a checkout button that fails at the gateway. A deployment without
 * the keys should simply not show it.
 *
 * This is a server-side check of the backend's own environment, not a
 * NEXT_PUBLIC_* flag, because the secret must never reach the browser.
 */
const cashfreeConfigured = (): boolean => {
  const id = process.env.CASHFREE_CLIENT_ID
  const secret = process.env.CASHFREE_CLIENT_SECRET
  return Boolean(id && secret && id.trim() && secret.trim())
}

export const listCartPaymentMethods = async (regionId: string) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("payment_providers")),
    revalidate: 60,
  }

  return sdk.client
    .fetch<HttpTypes.StorePaymentProviderListResponse>(
      `/store/payment-providers`,
      {
        method: "GET",
        query: { region_id: regionId },
        headers,
        next,
      }
    )
    .then(({ payment_providers }) =>
      payment_providers
        .filter(
          (provider) =>
            provider.id !== CASHFREE_PROVIDER_ID || cashfreeConfigured()
        )
        .sort((a, b) => {
          return a.id > b.id ? 1 : -1
        })
    )
    .catch(() => {
      return null
    })
}
