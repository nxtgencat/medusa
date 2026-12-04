"use server"

import { sdk } from "@lib/config"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { HttpTypes } from "@medusajs/types"

/**
 * The payment providers the backend is willing to offer for a region.
 *
 * This deliberately trusts the backend's list. `medusa-config.ts` registers the
 * Cashfree provider only when its keys are present, so a deployment without them
 * never sees it here and a checkout can never offer a gateway that would fail.
 *
 * An earlier version filtered Cashfree out again based on this process's own
 * environment. That was wrong: the check ran in the storefront while
 * registration happens in the backend, so the two could disagree, and the only
 * thing the extra check could ever do was hide a working option. It also meant
 * the secret had to be configured in two containers instead of one.
 */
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
      payment_providers.sort((a, b) => {
        return a.id > b.id ? 1 : -1
      })
    )
    .catch(() => {
      return null
    })
}
