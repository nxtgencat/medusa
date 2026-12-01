import { computeNetSales } from "../net-sales"

const order = (total: number, status = "completed", currency = "inr") => ({
  total,
  status,
  currency_code: currency,
})

const refund = (amount: number, status = "succeeded") => ({ amount, status })

describe("computeNetSales", () => {
  it("sums gross sales and reports the cancelled part separately", () => {
    const result = computeNetSales({
      orders: [order(1299), order(2598), order(1299, "canceled")],
      refunds: [],
    })

    expect(result.orderCount).toBe(3)
    expect(result.grossSales).toBe(5196)
    expect(result.canceledIncludedInGross).toBe(1299)
    // Cancelled orders are inside gross, matching the analytics plugin so the
    // two figures reconcile rather than disagree.
    expect(result.netSales).toBe(5196)
  })

  it("subtracts refunds from gross", () => {
    const result = computeNetSales({
      orders: [order(1299), order(2598)],
      refunds: [refund(500)],
    })

    expect(result.grossSales).toBe(3897)
    expect(result.refundedTotal).toBe(500)
    expect(result.netSales).toBe(3397)
  })

  it("ignores cancelled refunds, which never moved money", () => {
    const result = computeNetSales({
      orders: [order(1000)],
      refunds: [refund(400, "canceled"), refund(100, "succeeded")],
    })

    expect(result.refundedTotal).toBe(100)
    expect(result.netSales).toBe(900)
  })

  it("can produce a negative net when refunds exceed the period's orders", () => {
    // A refund issued this month for last month's order. Correct, and the point
    // of counting refunds by their own date.
    const result = computeNetSales({
      orders: [order(100)],
      refunds: [refund(500)],
    })

    expect(result.netSales).toBe(-400)
  })

  it("handles an empty range without dividing by anything", () => {
    const result = computeNetSales({ orders: [], refunds: [] })

    expect(result.orderCount).toBe(0)
    expect(result.grossSales).toBe(0)
    expect(result.netSales).toBe(0)
    expect(result.currencyCode).toBe("inr")
  })

  it("treats string amounts from the database as numbers", () => {
    const result = computeNetSales({
      orders: [{ total: "1299", currency_code: "inr", status: "completed" }],
      refunds: [{ amount: "99", status: "succeeded" }],
    })

    expect(result.grossSales).toBe(1299)
    expect(result.netSales).toBe(1200)
  })

  it("treats a null total as zero rather than NaN", () => {
    const result = computeNetSales({
      orders: [{ total: null, currency_code: "inr" }],
      refunds: [{ amount: null }],
    })

    expect(result.grossSales).toBe(0)
    expect(result.netSales).toBe(0)
  })

  it("avoids floating-point noise in the output", () => {
    const result = computeNetSales({
      orders: [order(0.1), order(0.2)],
      refunds: [],
    })

    expect(result.grossSales).toBe(0.3)
  })

  it("flags a mixed-currency range instead of adding the amounts up", () => {
    const result = computeNetSales({
      orders: [order(100, "completed", "inr"), order(100, "completed", "usd")],
      refunds: [],
    })

    expect(result.mixedCurrencies).toEqual(["inr", "usd"])
  })
})
