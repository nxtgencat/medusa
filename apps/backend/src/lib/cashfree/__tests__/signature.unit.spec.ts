import { createHmac } from "crypto"
import {
  computeRefundCap,
  toCashfreeAmount,
  verifyWebhookSignature,
} from "../signature"

const sign = (timestamp: string, body: string, secret: string) =>
  createHmac("sha256", secret).update(timestamp + body).digest("base64")

describe("cashfree webhook signature", () => {
  const secret = "test_secret"
  const body = '{"order_amount":170.00}'
  const timestamp = "1700000000"

  it("accepts a signature made over the timestamp and raw body", () => {
    expect(
      verifyWebhookSignature({
        signature: sign(timestamp, body, secret),
        timestamp,
        rawBody: body,
        secret,
      })
    ).toBe(true)
  })

  it("rejects a body that changed after signing", () => {
    expect(
      verifyWebhookSignature({
        signature: sign(timestamp, body, secret),
        timestamp,
        rawBody: '{"order_amount":170}',
        secret,
      })
    ).toBe(false)
  })

  it("rejects a mismatched timestamp", () => {
    expect(
      verifyWebhookSignature({
        signature: sign(timestamp, body, secret),
        timestamp: "1700000001",
        rawBody: body,
        secret,
      })
    ).toBe(false)
  })

  it("rejects a wrong secret", () => {
    expect(
      verifyWebhookSignature({
        signature: sign(timestamp, body, secret),
        timestamp,
        rawBody: body,
        secret: "other_secret",
      })
    ).toBe(false)
  })

  it("rejects missing headers", () => {
    expect(
      verifyWebhookSignature({ timestamp, rawBody: body, secret })
    ).toBe(false)
    expect(
      verifyWebhookSignature({ signature: "x", rawBody: body, secret })
    ).toBe(false)
  })

  it("rejects a truncated signature without throwing", () => {
    expect(
      verifyWebhookSignature({
        signature: "short",
        timestamp,
        rawBody: body,
        secret,
      })
    ).toBe(false)
  })
})

describe("cashfree money helpers", () => {
  it("formats major-unit amounts with two decimals and no scaling", () => {
    expect(toCashfreeAmount(1499)).toBe("1499.00")
    expect(toCashfreeAmount("1499.5")).toBe("1499.50")
  })
})

describe("refund cap", () => {
  it("allows the full collected amount when nothing was refunded", () => {
    expect(computeRefundCap({ collectedAmount: 900, refunds: [] })).toBe(900)
  })

  it("allows the remainder after a successful partial", () => {
    expect(
      computeRefundCap({
        collectedAmount: 900,
        refunds: [{ amount: 400, status: "SUCCESS" }],
      })
    ).toBe(500)
  })

  it("counts pending and on-hold refunds against the cap", () => {
    expect(
      computeRefundCap({
        collectedAmount: 900,
        refunds: [
          { amount: 400, status: "SUCCESS" },
          { amount: 500, status: "PENDING" },
        ],
      })
    ).toBe(0)
    expect(
      computeRefundCap({
        collectedAmount: 900,
        refunds: [{ amount: 900, status: "ONHOLD" }],
      })
    ).toBe(0)
  })

  it("ignores failed and cancelled refunds", () => {
    expect(
      computeRefundCap({
        collectedAmount: 900,
        refunds: [
          { amount: 900, status: "FAILED" },
          { amount: 900, status: "CANCELLED" },
        ],
      })
    ).toBe(900)
  })

  it("never returns a negative cap", () => {
    expect(
      computeRefundCap({
        collectedAmount: 900,
        refunds: [{ amount: 1200, status: "SUCCESS" }],
      })
    ).toBe(0)
  })

  it("keeps fractional remainders accurate", () => {
    expect(
      computeRefundCap({
        collectedAmount: 900.5,
        refunds: [{ amount: 0.25, status: "SUCCESS" }],
      })
    ).toBe(900.25)
  })
})
