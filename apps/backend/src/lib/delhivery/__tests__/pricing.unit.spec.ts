import { retailShippingAmount, roundUpToNineEnding } from "../pricing"

describe("roundUpToNineEnding", () => {
  it("rounds a carrier quote up to the next price ending in 9", () => {
    // The verified Bengaluru surface quote, at flat packaging of ₹30.
    expect(roundUpToNineEnding(75.68)).toBe(79)
    expect(roundUpToNineEnding(78.04)).toBe(79)
  })

  it("leaves a value that is already a bid price unchanged", () => {
    expect(roundUpToNineEnding(69)).toBe(69)
    expect(roundUpToNineEnding(99)).toBe(99)
    expect(roundUpToNineEnding(149)).toBe(149)
    expect(roundUpToNineEnding(199)).toBe(199)
  })

  it("is stable when applied twice", () => {
    for (const value of [75.68, 98.94, 126.99, 293.76, 490.08, 1, 7.2]) {
      const once = roundUpToNineEnding(value)

      expect(roundUpToNineEnding(once)).toBe(once)
    }
  })

  it("never rounds down, so shipping is never sold below cost", () => {
    // The bug this catches: a naive implementer rounds to nearest and returns
    // 69 for 69.5, which is less than the value it was given.
    for (const value of [10.01, 19.5, 20, 30.4, 69.5, 99.01, 100.5, 137.3]) {
      expect(roundUpToNineEnding(value)).toBeGreaterThanOrEqual(value)
    }
  })

  it("moves to the next ten when the value sits above an x9", () => {
    expect(roundUpToNineEnding(69.5)).toBe(79)
    expect(roundUpToNineEnding(149.9)).toBe(159)
  })

  it("ignores floating-point dust just above an x9", () => {
    // Otherwise a price that computes to 69.0000000001 would become ₹79.
    expect(roundUpToNineEnding(69.0000000001)).toBe(69)
    expect(roundUpToNineEnding(69.01)).toBe(79)
  })

  it("returns 0 for a value that is not a usable cost", () => {
    expect(roundUpToNineEnding(0)).toBe(0)
    expect(roundUpToNineEnding(-5)).toBe(0)
    expect(roundUpToNineEnding(Number.NaN)).toBe(0)
    expect(roundUpToNineEnding(Number.POSITIVE_INFINITY)).toBe(0)
  })
})

describe("retailShippingAmount", () => {
  it("charges ₹79 surface at the verified Bengaluru quote", () => {
    expect(
      retailShippingAmount({
        carrierAmount: 45.68,
        packagingAmount: 30,
        markupPercent: 0,
      })
    ).toBe(79)
  })

  it("adds packaging before rounding, not after", () => {
    // Correct pipeline: 45.68 + 24 = 69.68 -> ceil 70 -> 79.
    // Had packaging been added after rounding it would be 49 + 24 = 73, which
    // is not a price ending in 9 at all. 79 proves the order.
    expect(
      retailShippingAmount({
        carrierAmount: 45.68,
        packagingAmount: 24,
        markupPercent: 0,
      })
    ).toBe(79)
  })

  it("turns the documented fallbacks into ₹99 and ₹199", () => {
    // The fallback bases are carrier-equivalent figures, so the same packaging
    // and rounding apply and the customer sees one consistent number.
    expect(
      retailShippingAmount({
        carrierAmount: 69,
        packagingAmount: 30,
        markupPercent: 0,
      })
    ).toBe(99)

    expect(
      retailShippingAmount({
        carrierAmount: 169,
        packagingAmount: 30,
        markupPercent: 0,
      })
    ).toBe(199)
  })

  it("applies the markup to the packaging-inclusive amount", () => {
    // 45.68 + 30 = 75.68, with 10% -> 83.248 -> 89.
    expect(
      retailShippingAmount({
        carrierAmount: 45.68,
        packagingAmount: 30,
        markupPercent: 10,
      })
    ).toBe(89)
  })

  it("keeps express visibly dearer when the carrier gap is a rupee or two", () => {
    // Bengaluru is the trap: Delhivery quotes 45.68 and 48.04, a 2.36 gap that
    // packaging plus rounding would flatten to 79 for both. With the speed
    // premium the two stay distinguishable.
    const surface = retailShippingAmount({
      carrierAmount: 45.68,
      packagingAmount: 30,
      markupPercent: 0,
    })

    const express = retailShippingAmount({
      carrierAmount: 48.04,
      packagingAmount: 30,
      speedPremiumAmount: 40,
      markupPercent: 0,
    })

    expect(surface).toBe(79)
    expect(express).toBe(119)
    expect(express).toBeGreaterThan(surface)
  })

  it("leaves express alone when no premium is configured", () => {
    // Both collapse to 79, which is exactly why the premium option exists.
    expect(
      retailShippingAmount({
        carrierAmount: 48.04,
        packagingAmount: 30,
        speedPremiumAmount: 0,
        markupPercent: 0,
      })
    ).toBe(79)
  })

  it("always returns a whole rupee ending in 9 at or above cost", () => {
    for (const carrier of [12.4, 45.68, 48.04, 98.94, 126.99, 293.76, 490.08]) {
      const charged = retailShippingAmount({
        carrierAmount: carrier,
        packagingAmount: 30,
        markupPercent: 0,
      })

      expect(charged).toBeGreaterThanOrEqual(carrier + 30)
      expect(charged % 10).toBe(9)
      expect(Number.isInteger(charged)).toBe(true)
    }
  })

  it("returns 0 rather than a price when there is no carrier cost", () => {
    expect(
      retailShippingAmount({
        carrierAmount: 0,
        packagingAmount: 30,
        markupPercent: 0,
      })
    ).toBe(0)
  })

  it("ignores a negative packaging amount or markup", () => {
    expect(
      retailShippingAmount({
        carrierAmount: 45.68,
        packagingAmount: -100,
        markupPercent: -10,
      })
    ).toBe(49)
  })

  it("caps a heavy cart at the surface ceiling", () => {
    // 10 x 300 g was quoting ₹269 before; a genuinely heavy cart quotes more.
    expect(
      retailShippingAmount({
        carrierAmount: 900,
        packagingAmount: 30,
        maxAmount: 499,
      })
    ).toBe(499)
  })

  it("caps express at its own, higher ceiling", () => {
    expect(
      retailShippingAmount({
        carrierAmount: 1200,
        packagingAmount: 30,
        speedPremiumAmount: 40,
        maxAmount: 799,
      })
    ).toBe(799)
  })

  it("does not cap a price that is already below the ceiling", () => {
    expect(
      retailShippingAmount({
        carrierAmount: 45.68,
        packagingAmount: 30,
        maxAmount: 499,
      })
    ).toBe(79)
  })

  it("treats a cap of 0 as no cap, not as free shipping", () => {
    // 0 already means "cannot quote" in this pipeline, so it must not become a
    // ceiling of zero and disable the option.
    expect(
      retailShippingAmount({
        carrierAmount: 45.68,
        packagingAmount: 30,
        maxAmount: 0,
      })
    ).toBe(79)
  })

  it("never exceeds the ceiling even when it is not an x9", () => {
    const capped = retailShippingAmount({
      carrierAmount: 500,
      packagingAmount: 30,
      maxAmount: 505,
    })

    expect(capped).toBe(505)
    expect(capped).toBeLessThanOrEqual(505)
  })
})
