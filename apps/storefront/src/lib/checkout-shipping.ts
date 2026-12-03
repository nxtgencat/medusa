import type { HttpTypes } from "@medusajs/types"

/**
 * How a calculated shipping option resolved for this cart.
 *
 * `amount: null` means "no price for this destination". It is deliberately not
 * 0: Medusa reads 0 as free shipping, so a missing amount is the only way to
 * disable the option without letting the cart through.
 */
export type PriceQuote = {
  amount: number | null
  fallback: boolean
  unserviceable: boolean
  reason: string | null
  /** Transit days from the carrier, when it gave one. */
  estimatedDays: number | null
  /** Exact promised date, `YYYY-MM-DD`, when the carrier gave one. */
  expectedDeliveryDate: string | null
}

export type DeliveryAvailability = {
  /** Every offered option lacks a price: the destination is not deliverable. */
  nothingAvailable: boolean
  /** At least one option priced and at least one did not. */
  oneUnavailable: boolean
  /** A price came from the flat fallback rather than a live quote. */
  usedFallback: boolean
  /** Why the first unavailable option failed, for the message. */
  reason: string | null
}

/** A 6-digit PIN is the only thing Delhivery can rate against. */
export const isDeliveryPincode = (value: string | null): boolean =>
  /^\d{6}$/.test((value ?? "").trim())

/**
 * Reads a quote out of the response Medusa builds for
 * `POST /store/shipping-options/:id/calculate`. The provider's extra fields
 * (`fallback`, `unserviceable`, `reason`) are passed through on
 * `calculated_price`; Medusa's own `amount` mirrors `calculated_amount`.
 */
export function toPriceQuote(
  option: HttpTypes.StoreCartShippingOption
): PriceQuote {
  const detail = option.calculated_price as
    | {
        calculated_amount?: number | null
        reason?: string
        fallback?: boolean
        estimated_days?: number
        expected_delivery_date?: string
      }
    | null
    | undefined

  const amount =
    typeof detail?.calculated_amount === "number"
      ? detail.calculated_amount
      : typeof option.amount === "number"
        ? option.amount
        : null

  return {
    amount,
    fallback: detail?.fallback === true,
    unserviceable: amount === null,
    reason: detail?.reason ?? null,
    estimatedDays:
      typeof detail?.estimated_days === "number"
        ? detail.estimated_days
        : null,
    expectedDeliveryDate: detail?.expected_delivery_date ?? null,
  }
}

/**
 * One short line for the delivery estimate, from whichever figure the carrier
 * gave. Prefers the exact date because it already accounts for Sundays and
 * holidays; falls back to the day count.
 */
export function deliveryEstimateLabel(quote: PriceQuote | undefined): string | null {
  if (!quote || quote.amount == null) {
    return null
  }

  if (quote.expectedDeliveryDate) {
    const date = new Date(`${quote.expectedDeliveryDate}T00:00:00`)

    if (!Number.isNaN(date.getTime())) {
      // en-IN keeps the Indian date order the rest of the store uses.
      const formatted = date.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
      })

      return `Arrives by ${formatted}`
    }
  }

  if (quote.estimatedDays != null) {
    const plural = quote.estimatedDays === 1 ? "day" : "days"
    return `Arrives in ${quote.estimatedDays} ${plural}`
  }

  return null
}

/**
 * Classifies the quotes for every offered option.
 *
 * Counted over the offered options rather than over the quotes received: a
 * rejected request leaves an option with no quote at all, which is just as
 * unavailable as one the carrier declined to price.
 */
export function classifyAvailability(
  options: HttpTypes.StoreCartShippingOption[],
  quotes: Record<string, PriceQuote>,
  isLoading: boolean,
  /** When the address has no usable PIN, no request is made, so the reason
   * cannot come from the provider and has to be supplied by the caller. */
  missingPincode = false
): DeliveryAvailability {
  const deliveryOptions = options ?? []
  const calculated = deliveryOptions.filter(
    (option) => option.price_type === "calculated"
  )
  const unavailable = calculated.filter(
    (option) => quotes[option.id]?.amount == null
  )

  const reason =
    (missingPincode ? "missing_postal_code" : null) ??
    unavailable
      .map((option) => quotes[option.id]?.reason)
      .find((value): value is string => !!value) ??
    null

  return {
    nothingAvailable:
      !isLoading &&
      calculated.length > 0 &&
      unavailable.length === calculated.length,
    oneUnavailable:
      !isLoading &&
      unavailable.length > 0 &&
      unavailable.length < calculated.length,
    usedFallback:
      !isLoading &&
      calculated.some((option) => {
        const quote = quotes[option.id]
        return !!quote && quote.fallback && quote.amount != null
      }),
    reason,
  }
}

/** Customer-facing explanation for an unavailable destination. */
export function unserviceableMessage(
  reason: string | null,
  postalCode?: string | null
): string {
  const pin = (postalCode ?? "").trim()
  const at = pin ? ` to ${pin}` : ""

  switch (reason) {
    case "embargo":
      return `Delhivery has temporarily suspended deliveries${at}. Please enter a different delivery address.`
    case "not_serviceable":
      return `Delhivery does not deliver${at} yet. Please enter a different delivery address, or contact us and we will arrange something.`
    case "missing_postal_code":
      return "Enter a 6-digit PIN code in the delivery address to see delivery charges."
    default:
      return `We cannot deliver${at} yet. Please enter a different delivery address, or contact us and we will arrange something.`
  }
}
