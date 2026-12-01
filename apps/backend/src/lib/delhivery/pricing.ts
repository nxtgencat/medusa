/**
 * What the customer is charged for shipping, derived from what the carrier
 * charges us.
 *
 * Three steps, in this order, and the order matters:
 *
 *  1. `packagingAmount` is added to the carrier's cost. Packing material and the
 *     labour of packing are real costs that Delhivery does not bill, so they
 *     have to be recovered here or they are lost on every order.
 *  2. `markupPercent` is applied to the packaging-inclusive amount.
 *  3. The result is rounded to the nearest whole rupee ending in 9.
 *
 * The rounding is the last step on purpose. Rounding first and adding packaging
 * afterwards would land back on an arbitrary figure, and a carrier price change
 * would then shift the final number to something like ₹79.13 instead of the
 * neighbouring ₹x9.
 *
 * Why prices end in 9: ₹x9 reads as deliberate and considered, while a raw
 * ₹45.68 reads like a cost passed straight through, and ₹70 reads larger than
 * ₹69 for one rupee of difference. The band is narrow, so the customer pays
 * effectively the same amount, presented as a price rather than as an invoice.
 */

export type ShippingPriceInput = {
  /** What Delhivery quoted, in rupees. */
  carrierAmount: number
  /** Packing and handling to add, in rupees. */
  packagingAmount: number
  /** Percentage added on top of carrier + packaging. 0 leaves it unchanged. */
  markupPercent: number
  /**
   * Extra charged for a faster service, in rupees, before rounding.
   *
   * Needed because a courier's express premium is often only a few rupees
   * (₹2.36 on the Bengaluru lane). Once packaging is added and the price is
   * rounded to an x9, both services land on the same number, which reads as a
   * bug and gives the customer no reason to pick the slower one.
   */
  speedPremiumAmount?: number
  /**
   * Ceiling for this service, in rupees. The rounded price never exceeds it.
   *
   * A very bulky or heavy cart can otherwise quote a shipping price that looks
   * like a mistake and loses the order. The cap is charged as-is, so it may not
   * end in 9; that is deliberate, since it is a limit rather than a price.
   */
  maxAmount?: number
}

/**
 * Rounds up to the nearest price ending in 9, in whole rupees.
 *
 * Always up, never to the nearest: rounding a cost down would sell shipping
 * below what it costs to fulfil, and the shortfall would be found only in the
 * carrier invoice. A value already on a price ending in 9 is returned
 * unchanged, so the function is stable under repeated application.
 *
 * Values at or below zero return 0, because a non-price is not a price;
 * callers treat 0 as "cannot quote".
 */
export function roundUpToNineEnding(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0
  }

  // Subtracting a tiny epsilon before rounding up keeps floating-point dust
  // (a sum that lands on 69.0000000001 instead of 69) from escalating a price to
  // the next ten rupees. It cannot mask a real fraction: 69.01 stays 69.01.
  const whole = Math.ceil(value - 1e-9)

  // `whole` is now an integer, so the remainder is exact and no epsilon is
  // needed: any fraction of a rupee already counted as a whole rupee, which is
  // what keeps the result never lower than the input.
  const remainder = whole % 10

  return remainder === 9 ? whole : whole - remainder + 9
}

/**
 * The amount a shipping option is priced at, in whole rupees.
 *
 * Returns a whole rupee figure ending in 9, or 0 when the carrier amount is not
 * a usable cost.
 */
export function retailShippingAmount(input: ShippingPriceInput): number {
  const carrier = Number.isFinite(input.carrierAmount)
    ? input.carrierAmount
    : 0

  if (carrier <= 0) {
    return 0
  }

  const packaging = Number.isFinite(input.packagingAmount)
    ? Math.max(0, input.packagingAmount)
    : 0

  const markup = Number.isFinite(input.markupPercent)
    ? Math.max(0, input.markupPercent)
    : 0

  const premium = Number.isFinite(input.speedPremiumAmount)
    ? Math.max(0, input.speedPremiumAmount ?? 0)
    : 0

  const marked = (carrier + packaging + premium) * (1 + markup / 100)

  const rounded = roundUpToNineEnding(marked)

  if (rounded <= 0) {
    return 0
  }

  const cap = Number.isFinite(input.maxAmount)
    ? Math.max(0, input.maxAmount ?? 0)
    : 0

  // A cap of 0 means "no cap", never "free": 0 in this pipeline already means
  // "cannot quote", so treating it as a ceiling would silently disable the
  // option instead of limiting it.
  return cap > 0 ? Math.min(rounded, cap) : rounded
}
