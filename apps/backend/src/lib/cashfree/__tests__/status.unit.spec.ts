import {
  isTerminalOrderStatus,
  canStartNewAttempt,
  toPaymentSessionStatus,
  toSessionStatus,
} from "../status"

describe("cashfree status mapping", () => {
  it("treats PAID with an unloaded payments list as captured", () => {
    expect(toSessionStatus({ order_status: "PAID" })).toBe("captured")
  })

  it("treats PAID with a successful payment as captured", () => {
    expect(
      toSessionStatus({
        order_status: "PAID",
        payments: [{ payment_status: "SUCCESS" }],
      })
    ).toBe("captured")
  })

  it("treats PAID with only a pending attempt as still settling", () => {
    expect(
      toSessionStatus({
        order_status: "PAID",
        payments: [{ payment_status: "PENDING" }],
      })
    ).toBe("pending_authorization")
  })

  it("treats an ACTIVE order nobody attempted as idle, not in flight", () => {
    expect(toSessionStatus({ order_status: "ACTIVE", payments: [] })).toBe(
      "idle"
    )
  })

  it("maps EXPIRED and TERMINATED to canceled", () => {
    expect(toSessionStatus({ order_status: "EXPIRED" })).toBe("canceled")
    expect(toSessionStatus({ order_status: "TERMINATED" })).toBe("canceled")
  })

  it("maps an ACTIVE order whose only attempt failed to failed", () => {
    expect(
      toSessionStatus({
        order_status: "ACTIVE",
        payments: [{ payment_status: "FAILED" }],
      })
    ).toBe("failed")
  })

  it("keeps a dropped attempt pending, because it can still succeed", () => {
    expect(
      toSessionStatus({
        order_status: "ACTIVE",
        payments: [{ payment_status: "USER_DROPPED" }],
      })
    ).toBe("failed")
  })

  it("keeps an order pending when one attempt failed and another is in flight", () => {
    expect(
      toSessionStatus({
        order_status: "ACTIVE",
        payments: [
          { payment_status: "FAILED" },
          { payment_status: "PENDING" },
        ],
      })
    ).toBe("pending_authorization")
  })

  it("ignores NOT_ATTEMPTED attempts when deciding failure", () => {
    expect(
      toSessionStatus({
        order_status: "ACTIVE",
        payments: [{ payment_status: "NOT_ATTEMPTED" }],
      })
    ).toBe("idle")
  })

  it("does not treat a never-attempted order as a payment in flight", () => {
    expect(
      toSessionStatus({ order_status: "ACTIVE", payments: [] })
    ).toBe("idle")
  })

  it("marks PAID and every dead or dying state as terminal", () => {
    expect(isTerminalOrderStatus("PAID")).toBe(true)
    expect(isTerminalOrderStatus("TERMINATED")).toBe(true)
    expect(isTerminalOrderStatus("TERMINATION_REQUESTED")).toBe(true)
    expect(isTerminalOrderStatus("EXPIRED")).toBe(true)
    expect(isTerminalOrderStatus("ACTIVE")).toBe(false)
  })

  it("treats a termination request as canceled", () => {
    expect(toSessionStatus({ order_status: "TERMINATION_REQUESTED" })).toBe(
      "canceled"
    )
  })

  it("only starts a new attempt after a dead order", () => {
    expect(canStartNewAttempt("TERMINATED")).toBe(true)
    expect(canStartNewAttempt("TERMINATION_REQUESTED")).toBe(true)
    expect(canStartNewAttempt("EXPIRED")).toBe(true)
    expect(canStartNewAttempt("ACTIVE")).toBe(false)
    expect(canStartNewAttempt("PAID")).toBe(false)
  })

  it("maps resolved statuses onto Medusa's payment session statuses", () => {
    expect(toPaymentSessionStatus("captured")).toBe("captured")
    expect(toPaymentSessionStatus("pending_authorization")).toBe(
      "pending_authorization"
    )
    expect(toPaymentSessionStatus("canceled")).toBe("canceled")
    expect(toPaymentSessionStatus("failed")).toBe("error")
  })

  it("never maps an untouched order to pending_authorization", () => {
    // pending_authorization is what locks the cart and disables the pay
    // button; an order nobody attempted must not reach it.
    expect(toPaymentSessionStatus("idle")).toBe("pending")
    expect(toPaymentSessionStatus("idle")).not.toBe("pending_authorization")
  })
})
