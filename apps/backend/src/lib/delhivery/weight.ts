/**
 * Chargeable weight for a Delhivery shipment.
 *
 * Delhivery bills the greater of the actual weight and the volumetric weight.
 * Medusa stores a variant's weight and dimensions as plain numbers, so the
 * catalog is grams and centimetres (the seed sets 300 g, 20 x 15 x 5 cm).
 * Verified against Delhivery's calculator: 40 x 30 x 20 cm is charged as
 * 4800 g, i.e. centimetres cubed / 5000 = kilograms (their `divisor: 5000`).
 */
export const VOLUMETRIC_DIVISOR_CM3_PER_KG = 5000

export type ShippableVariant = {
  weight?: number | null
  length?: number | null
  width?: number | null
  height?: number | null
}

export type ShippableItem = {
  quantity?: number | null
  variant?: ShippableVariant | null
}

export type ChargeableWeight = {
  /** What Delhivery should bill for the whole shipment. */
  grams: number
  actualGrams: number
  volumetricGrams: number
}

const asMeasurement = (value: unknown): number => {
  const numeric = typeof value === "number" ? value : Number(value)
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 0
}

/** Volumetric weight of one unit, in grams. Zero when a dimension is missing. */
export function volumetricGramsPerUnit(
  variant?: ShippableVariant | null
): number {
  const length = asMeasurement(variant?.length)
  const width = asMeasurement(variant?.width)
  const height = asMeasurement(variant?.height)

  if (!length || !width || !height) {
    return 0
  }

  return Math.round(
    (length * width * height * 1000) / VOLUMETRIC_DIVISOR_CM3_PER_KG
  )
}

/** Actual weight of one unit, in grams. */
export function actualGramsPerUnit(
  variant?: ShippableVariant | null
): number {
  return asMeasurement(variant?.weight)
}

/**
 * Per line item the heavier of actual and volumetric weight wins, and the lines
 * are summed: a cart mixing a heavy book with a bulky pillowcase is billed for
 * both rather than for whichever single figure is larger.
 *
 * A cart with no usable weights returns 1 g so Delhivery's own slab floor
 * applies instead of a zero-weight request being rejected.
 */
export function chargeableWeight(items: ShippableItem[]): ChargeableWeight {
  let actualGrams = 0
  let volumetricGrams = 0
  let grams = 0

  for (const item of items) {
    const quantity = Math.max(0, Math.floor(asMeasurement(item.quantity)))
    if (!quantity) {
      continue
    }

    const actual = actualGramsPerUnit(item.variant) * quantity
    const volumetric = volumetricGramsPerUnit(item.variant) * quantity

    actualGrams += actual
    volumetricGrams += volumetric
    grams += Math.max(actual, volumetric)
  }

  return {
    grams: Math.max(1, Math.round(grams)),
    actualGrams: Math.round(actualGrams),
    volumetricGrams: Math.round(volumetricGrams),
  }
}
