import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendEmail } from "../lib/email/send"
import { loadEmailOrder, orderEmailInput } from "../lib/email/order"
import { deliveredEmail } from "../lib/email/templates"

type DeliveryPayload = { id?: string; order_id?: string; fulfillment_id?: string }

/**
 * Parcel delivered, from Medusa's own `delivery.created`.
 *
 * Like `shipment.created`, this event carries only the fulfillment id, so the
 * order is looked up rather than read from the payload.
 */
export default async function emailDeliveryCreated({
  event,
  container,
}: SubscriberArgs<DeliveryPayload>): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  let orderId = event.data?.order_id

  if (!orderId) {
    const fulfillmentId = event.data?.id ?? event.data?.fulfillment_id

    if (!fulfillmentId) {
      return
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id"],
      filters: { fulfillments: { id: fulfillmentId } },
    })

    orderId = (data[0] as { id?: string } | undefined)?.id
  }

  if (!orderId) {
    logger.warn("Delivery event could not be tied to an order; skipping email.")
    return
  }

  const order = await loadEmailOrder(container, orderId)

  if (!order?.email) {
    return
  }

  const rendered = deliveredEmail(orderEmailInput(order))

  await sendEmail(container, {
    to: order.email,
    idempotencyKey: `order-delivered:${order.id}`,
    template: "order-delivered",
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    resourceId: order.id,
    resourceType: "order",
    triggerType: "delivery.created",
  })
}

export const config: SubscriberConfig = {
  event: "delivery.created",
}
