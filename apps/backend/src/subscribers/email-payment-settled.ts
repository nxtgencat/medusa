import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendEmail } from "../lib/email/send"
import { loadEmailOrder, orderEmailInput } from "../lib/email/order"
import { paymentConfirmedEmail } from "../lib/email/templates"

type PaymentCapturedPayload = {
  order_id?: string
}

/**
 * A payment that clears after checkout has already told the customer
 * "payment is processing", so this is the follow-up that closes the loop.
 *
 * A synchronous card payment also emits `payment.captured`, moments after
 * `order.placed`. That one is skipped: the confirmation email already says the
 * order is paid, and a second "payment confirmed" would just be noise.
 */
export default async function emailPaymentSettled({
  event,
  container,
}: SubscriberArgs<PaymentCapturedPayload>): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const orderId = event.data?.order_id

  if (!orderId) {
    return
  }

  const order = await loadEmailOrder(container, orderId)

  if (!order?.email) {
    return
  }

  // Medusa creates the order from a still-settling payment as
  // `awaiting`; once the capture lands it moves on. Only that transition is
  // worth an email.
  const wasAwaiting = (order.payment_collections ?? []).some(
    (collection) => collection.status === "awaiting"
  )

  if (!wasAwaiting) {
    logger.info(
      `Payment captured for order ${order.id}; the confirmation email already covers it.`
    )
    return
  }

  const rendered = paymentConfirmedEmail(orderEmailInput(order))

  await sendEmail(container, {
    to: order.email,
    idempotencyKey: `payment-confirmed:${order.id}`,
    template: "payment-confirmed",
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    resourceId: order.id,
    resourceType: "order",
    triggerType: "payment.captured",
  })
}

export const config: SubscriberConfig = {
  event: "payment.captured",
}
