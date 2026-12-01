import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendEmail } from "../lib/email/send"
import { loadEmailOrder, orderUrl } from "../lib/email/order"
import { formatINR } from "../lib/email/layout"
import { refundIssuedEmail } from "../lib/email/templates"

/**
 * `payment.refunded` carries only `{ id }`, and that id is the **payment** id:
 * no order id, no refund id, no amount. Everything else is looked up.
 *
 * The amount is the latest refund on that payment, which for a
 * Cashfree-funded offer is what was actually collected — the offer-funded part
 * was never charged, so it cannot be refunded. When that makes the refund
 * smaller than the order total, the email says so.
 */
async function resolveRefund(
  container: MedusaContainer,
  paymentId: string | undefined
): Promise<{ orderId?: string; amount: number; refundId?: string }> {
  if (!paymentId) {
    return { amount: 0 }
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: payments } = await query.graph({
    entity: "payment",
    fields: ["id", "payment_collection_id"],
    filters: { id: paymentId },
  })

  const collectionId = (
    payments[0] as { payment_collection_id?: string } | undefined
  )?.payment_collection_id

  if (!collectionId) {
    return { amount: 0 }
  }

  // Latest refund on this payment is the one that triggered the event.
  const { data: refunds } = await query.graph({
    entity: "refund",
    fields: ["id", "amount", "created_at"],
    filters: { payment_id: paymentId },
  })

  const refundsSorted = (refunds as Array<{
    id: string
    amount: number
    created_at: string
  }>).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  const latest = refundsSorted[0]

  const { data: links } = await query.graph({
    entity: "order_payment_collection",
    fields: ["order_id"],
    filters: { payment_collection_id: collectionId },
  })

  return {
    orderId: (links[0] as { order_id?: string } | undefined)?.order_id,
    amount: Number(latest?.amount ?? 0),
    ...(latest?.id ? { refundId: latest.id } : {}),
  }
}

/**
 * What the payment actually collected, read from its Cashfree order when the
 * provider stored it. Returns 0 when it cannot be determined, so no note is
 * invented.
 */
async function collectedAmount(
  container: MedusaContainer,
  paymentId: string | undefined,
  order: { total: number }
): Promise<number> {
  if (!paymentId) {
    return 0
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "payment",
    fields: ["id", "data"],
    filters: { id: paymentId },
  })

  const data_ = (data[0] as { data?: { order_amount?: number } } | undefined)
    ?.data

  const collected = Number(data_?.order_amount)

  // Medusa's own captured figure already reflects an offer when the provider
  // reported it, so fall back to the order total (no shortfall).
  return Number.isFinite(collected) && collected > 0 ? collected : order.total
}

/** Money returned, with the exact figure and when it lands. */
export default async function emailRefundIssued({
  event,
  container,
}: SubscriberArgs<{ id?: string }>): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { orderId, amount, refundId } = await resolveRefund(
    container,
    event.data?.id
  )

  if (!orderId) {
    logger.warn(
      `Refund on payment ${event.data?.id ?? "?"} could not be tied to an order; skipping email.`
    )
    return
  }

  const order = await loadEmailOrder(container, orderId)

  if (!order?.email) {
    return
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    logger.warn(`Refund on order ${order.id} has no amount; skipping email.`)
    return
  }

  // Cashfree settles a refund back on the instrument that paid, so the
  // customer only needs to know where to look, not a gateway name.
  const method = "your original payment method"

  // Cashfree's standard refunds return to the source account in 5-7 working
  // days, per its refund documentation.
  const timeline = "5–7 working days"

  // Only explain a shortfall when the payment really collected less than the
  // order total, i.e. a Cashfree offer funded part of it. A partial refund is
  // simply a partial refund and must not be described as an offer.
  const collected = await collectedAmount(container, event.data?.id, order)
  const offerFunded =
    collected > 0 && Math.round((Number(order.total) - collected) * 100) / 100 > 0.009

  const note = offerFunded
    ? `This payment was partly funded by an offer, so ${formatINR(
        Number(order.total) - collected
      )} of the order total was never charged to you and is not part of the refund.`
    : undefined

  const rendered = refundIssuedEmail({
    orderNumber: String(order.display_id),
    amount,
    method,
    timeline,
    ...(note ? { note } : {}),
    orderUrl: orderUrl(order.id),
  })

  await sendEmail(container, {
    to: order.email,
    // Per refund: two partial refunds are two emails, not one.
    idempotencyKey: `refund-issued:${refundId ?? order.id}`,
    template: "refund-issued",
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    resourceId: order.id,
    resourceType: "order",
    triggerType: "payment.refunded",
  })
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
}
