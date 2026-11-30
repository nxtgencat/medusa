import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  computeRefundCap,
} from "../../../../../lib/cashfree/signature"
import {
  CASHFREE_PROVIDER_ID,
  collectedFrom,
  createCashfreeClientFromEnv,
} from "../../../../../lib/cashfree/resolve-payment-state"

/**
 * GET /admin/orders/:id/cashfree-refund-cap
 *
 * The exact numbers the admin needs before refunding a Cashfree payment:
 * what the gateway actually collected (offers lower it), what is already
 * refunded or in flight, and the most that can still be returned. The offer
 * difference is reported so it is never mistaken for a missing refund.
 */
export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const orderId = req.params.id
  const query = req.scope.resolve("query")

  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "currency_code",
      "total",
      "payment_collections.payments.id",
      "payment_collections.payments.provider_id",
      "payment_collections.payments.amount",
      "payment_collections.payments.captured_at",
      "payment_collections.payments.data",
    ],
    filters: { id: orderId },
  })

  const order = data[0] as
    | {
        id: string
        currency_code: string
        total: number
        payment_collections?: Array<{
          payments?: Array<{
            id: string
            provider_id: string
            amount: number
            captured_at: string | null
            data?: { cashfree_order_id?: string } | null
          }>
        }>
      }
    | undefined

  if (!order) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  }

  const payment = (order.payment_collections ?? [])
    .flatMap((collection) => collection.payments ?? [])
    .find(
      (candidate) =>
        candidate.provider_id === CASHFREE_PROVIDER_ID && candidate.captured_at
    )

  const cashfreeOrderId = payment?.data?.cashfree_order_id

  if (!payment || !cashfreeOrderId) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "This order has no captured Cashfree payment."
    )
  }

  const client = createCashfreeClientFromEnv()
  const [gatewayOrder, refunds] = await Promise.all([
    client.fetchOrder(cashfreeOrderId),
    client.listRefunds(cashfreeOrderId),
  ])

  const collected = collectedFrom(gatewayOrder).collected
  const offerDiscount = collectedFrom(gatewayOrder).offerDiscount
  const cap = computeRefundCap({
    collectedAmount: collected,
    refunds: refunds.map((refund) => ({
      amount: Number(refund.refund_amount),
      status: refund.refund_status,
    })),
  })

  res.json({
    currency_code: order.currency_code,
    collected,
    refunded: Math.round((collected - cap) * 100) / 100,
    cap,
    /** Funded by a Cashfree offer, so it cannot go back through the gateway. */
    offer_difference: offerDiscount,
    order_amount: collectedFrom(gatewayOrder).orderAmount,
    refunds: refunds.map((refund) => ({
      refund_id: refund.refund_id,
      amount: Number(refund.refund_amount),
      status: refund.refund_status,
      speed: refund.refund_speed?.processed ?? refund.refund_speed?.requested,
      arn: refund.refund_arn ?? null,
    })),
  })
}
