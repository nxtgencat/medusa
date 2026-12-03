import "server-only"

import { sdk } from "@lib/config"
import { formatMoney } from "@lib/brand"
import { getCacheOptions } from "@lib/data/cookies"

/**
 * An offer as the storefront renders it. Built from the promotion the backend
 * actually applies, never from a number typed into a template, so the banner
 * and the charge cannot drift apart.
 */
export type StoreOffer = {
  kind: "free_shipping"
  /** In paise, or null when the promotion has no minimum. */
  thresholdPaise: number | null
  code: string | null
  automatic: boolean
  /** The full sentence, for policy pages. */
  label: string
  /** The one-line form for the announcement bar. */
  shortLabel: string
}

type OfferResponse = {
  offers: Array<{
    kind: "free_shipping"
    threshold: number | null
    code: string | null
    automatic: boolean
  }>
}

const OFFER_TAG = "offers"

const buildLabel = (thresholdPaise: number | null): { label: string; shortLabel: string } => {
  if (thresholdPaise === null) {
    return {
      label: "Free standard delivery on every order.",
      shortLabel: "Free delivery on every order.",
    }
  }

  const amount = formatMoney(thresholdPaise)

  return {
    label: `Free standard delivery on orders over ${amount}. Insured pan-India shipping.`,
    shortLabel: `Free delivery over ${amount}.`,
  }
}

/**
 * The store's live free-shipping offer, or null when none is active.
 *
 * Cached for a minute: the copy is not worth a request per page view, and a
 * minute is short enough that an admin edit shows up while the owner is still
 * looking at the storefront.
 */
export const freeShippingOffer = async (): Promise<StoreOffer | null> => {
  const response = await sdk.client
    .fetch<OfferResponse>("/store/offers", {
      method: "GET",
      next: { ...(await getCacheOptions(OFFER_TAG)), revalidate: 60 },
    })
    .catch(() => null)

  const offer = response?.offers?.[0]

  if (!offer) {
    return null
  }

  return {
    kind: offer.kind,
    thresholdPaise: offer.threshold,
    code: offer.code,
    automatic: offer.automatic,
    ...buildLabel(offer.threshold),
  }
}
