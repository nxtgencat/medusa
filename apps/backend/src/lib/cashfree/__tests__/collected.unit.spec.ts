import { collectedFrom } from "../resolve-payment-state"

describe("cashfree collected amount", () => {
  it("uses payment_amount when a Cashfree offer lowered the charge", () => {
    const result = collectedFrom({
      order_amount: 2078,
      payments: [{ payment_status: "SUCCESS", payment_amount: 1978 }],
    })
    expect(result.collected).toBe(1978)
    expect(result.offerDiscount).toBe(100)
    expect(result.orderAmount).toBe(2078)
  })

  it("falls back to order_amount when no offer was applied", () => {
    const result = collectedFrom({
      order_amount: 2078,
      payments: [{ payment_status: "SUCCESS", payment_amount: 2078 }],
    })
    expect(result.collected).toBe(2078)
    expect(result.offerDiscount).toBe(0)
  })

  it("falls back to order_amount when attempts are not loaded", () => {
    const result = collectedFrom({ order_amount: 1499 })
    expect(result.collected).toBe(1499)
    expect(result.offerDiscount).toBe(0)
  })

  it("ignores failed attempts when reading the paid amount", () => {
    const result = collectedFrom({
      order_amount: 1000,
      payments: [
        { payment_status: "FAILED", payment_amount: 1000 },
        { payment_status: "SUCCESS", payment_amount: 900 },
      ],
    })
    expect(result.collected).toBe(900)
    expect(result.offerDiscount).toBe(100)
  })
})
