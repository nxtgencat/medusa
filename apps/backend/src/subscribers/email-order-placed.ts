import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendEmail } from "../lib/email/send"
import {
  loadEmailOrder,
  orderEmailInput,
} from "../lib/email/order"
import { orderPlacedEmail } from "../lib/email/templates"

/**
 * Order confirmed. Fired by Medusa's own `order.placed`, so it covers every
 * checkout path: card, UPI, cash on delivery, and a payment that cleared later
 * through the webhook.
 *
 * The email is sent once per order regardless of how many times the event
 * arrives, because the idempotency key is derived from the order id.
 */
export default async function emailOrderPlaced({
  event,
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const orderId = event.data?.id

  if (!orderId) {
    return
  }

  const order = await loadEmailOrder(container, orderId)

  if (!order?.email) {
    logger.warn(`Order ${orderId} has no email address; skipping confirmation.`)
    return
  }

  const input = orderEmailInput(order)
  const rendered = orderPlacedEmail(input)

  await sendEmail(container, {
    to: order.email,
    idempotencyKey: `order-placed:${order.id}`,
    template: "order-placed",
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    resourceId: order.id,
    resourceType: "order",
    triggerType: "order.placed",
  })
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
