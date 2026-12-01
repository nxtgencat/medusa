import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendEmail } from "../lib/email/send"
import { loadEmailOrder, orderEmailInput } from "../lib/email/order"
import { orderCanceledEmail } from "../lib/email/templates"

/**
 * Order cancelled. If it was prepaid, the refund is a separate step and gets
 * its own email (`payment.refunded`), so this one only points at it rather than
 * promising money that may not have moved yet.
 */
export default async function emailOrderCanceled({
  event,
  container,
}: SubscriberArgs<{ id: string }>): Promise<void> {
  const orderId = event.data?.id

  if (!orderId) {
    return
  }

  const order = await loadEmailOrder(container, orderId)

  if (!order?.email) {
    return
  }

  const input = orderEmailInput(order)
  const prepaid = input.paymentLabel.startsWith("Paid")

  const rendered = orderCanceledEmail({
    ...input,
    ...(prepaid
      ? {
          refundNote:
            "Because this order was paid, any refund is issued separately and you will receive an email with the amount and timing.",
        }
      : {}),
  })

  await sendEmail(container, {
    to: order.email,
    idempotencyKey: `order-canceled:${order.id}`,
    template: "order-canceled",
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    resourceId: order.id,
    resourceType: "order",
    triggerType: "order.canceled",
  })
}

export const config: SubscriberConfig = {
  event: "order.canceled",
}
