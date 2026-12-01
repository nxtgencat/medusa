import {
  chargeableWeight,
  volumetricGramsPerUnit,
  VOLUMETRIC_DIVISOR_CM3_PER_KG,
} from "../weight"

const variant = (
  weight: number | null,
  length: number | null,
  width: number | null,
  height: number | null
) => ({ weight, length, width, height })

describe("chargeableWeight", () => {
  it("uses the seeded 300 g variant weight for a single unit", () => {
    const result = chargeableWeight([
      { quantity: 1, variant: variant(300, 20, 15, 5) },
    ])

    expect(result.grams).toBe(300)
    expect(result.actualGrams).toBe(300)
    // 20 x 15 x 5 = 1500 cm3 = 300 g volumetric, so neither dominates.
    expect(result.volumetricGrams).toBe(300)
  })

  it("multiplies per unit rather than summing dimensions", () => {
    const result = chargeableWeight([
      { quantity: 3, variant: variant(300, 20, 15, 5) },
    ])

    expect(result.grams).toBe(900)
    expect(result.actualGrams).toBe(900)
  })

  it("bills volumetric weight when a bulky parcel is lighter", () => {
    // 60 x 40 x 30 = 72000 cm3 = 14.4 kg volumetric against 300 g actual.
    const result = chargeableWeight([
      { quantity: 1, variant: variant(300, 60, 40, 30) },
    ])

    expect(result.volumetricGrams).toBe(14400)
    expect(result.grams).toBe(14400)
  })

  it("takes the heavier of the two per line and sums the lines", () => {
    const result = chargeableWeight([
      // bulky and light: volumetric wins for this line
      { quantity: 1, variant: variant(100, 60, 40, 30) },
      // heavy and small: actual wins for this line
      { quantity: 1, variant: variant(5000, 10, 10, 10) },
    ])

    expect(result.volumetricGrams).toBe(14400 + 200)
    expect(result.actualGrams).toBe(100 + 5000)
    expect(result.grams).toBe(14400 + 5000)
  })

  it("falls back to actual weight when dimensions are missing", () => {
    expect(volumetricGramsPerUnit(variant(300, null, null, null))).toBe(0)
    expect(
      chargeableWeight([{ quantity: 1, variant: variant(300, null, 15, 5) }])
        .grams
    ).toBe(300)
  })

  it("ignores zero, negative and non-numeric measurements", () => {
    expect(
      chargeableWeight([
        {
          quantity: 1,
          variant: { weight: 0, length: -5, width: 15, height: 5 },
        },
      ]).grams
    ).toBe(1)
  })

  it("never returns zero grams, so Delhivery still returns its floor slab", () => {
    expect(chargeableWeight([]).grams).toBe(1)
    expect(chargeableWeight([{ quantity: 0 }]).grams).toBe(1)
  })

  it("rounds fractional volumetric weight instead of truncating", () => {
    // 11 x 11 x 11 = 1331 cm3 -> 266.2 g -> 266 g
    expect(volumetricGramsPerUnit(variant(0, 11, 11, 11))).toBe(266)
  })

  it("matches Delhivery's published divisor", () => {
    // The rate API reports divisor 5000 and charges 40x30x20 as 4800 g.
    expect(VOLUMETRIC_DIVISOR_CM3_PER_KG).toBe(5000)
    expect(volumetricGramsPerUnit(variant(0, 40, 30, 20))).toBe(4800)
  })
})
