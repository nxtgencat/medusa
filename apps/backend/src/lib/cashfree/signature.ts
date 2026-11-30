import { createHmac, timingSafeEqual } from "crypto"

/**
 * Cashfree signs every webhook with
 * `base64(HMAC-SHA256(timestamp + rawBody, clientSecret))`.
 * The raw body must be the exact bytes received: parsing first can turn
 * `170.00` into `170` and break the signature.
 */
export function verifyWebhookSignature({
  signature,
  timestamp,
  rawBody,
  secret,
}: {
  signature?: string
  timestamp?: string
  rawBody: string
  secret: string
}): boolean {
  if (!signature || !timestamp || !secret) {
    return false
  }

  const expected = createHmac("sha256", secret)
    .update(timestamp + rawBody)
    .digest("base64")

  const providedBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expected)

  if (providedBuffer.length !== expectedBuffer.length) {
    return false
  }

  return timingSafeEqual(providedBuffer, expectedBuffer)
}

/**
 * Cashfree expects a decimal string in major units. Medusa already stores
 * INR in major units, so this only formats: no scaling by 100.
 */
export function toCashfreeAmount(amount: number | string): string {
  return Number(amount).toFixed(2)
}

/** Refund statuses that have consumed part of the collected amount. */
const REFUNDS_THAT_CONSUME_CAP = new Set([
  "SUCCESS",
  "PENDING",
  "ONHOLD",
])

/**
 * Cashfree records only what it actually collected: an offer-funded discount
 * lowers `order_amount`. Refunds may never exceed that, cumulatively.
 */
export function computeRefundCap({
  collectedAmount,
  refunds,
}: {
  collectedAmount: number
  refunds: Array<{ amount: number; status: string }>
}): number {
  const consumed = refunds
    .filter((refund) => REFUNDS_THAT_CONSUME_CAP.has(refund.status))
    .reduce((total, refund) => total + Number(refund.amount ?? 0), 0)

  const remaining = Number(collectedAmount) - consumed
  // Integer paise-free rupees: keep two decimals for the rare fractional case.
  return Math.max(0, Math.round(remaining * 100) / 100)
}
