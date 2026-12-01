import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendEmail } from "../lib/email/send"
import { loadEmailOrder, orderEmailInput } from "../lib/email/order"
import { returnEmail } from "../lib/email/templates"

/**
 * Return requested or received. Both stages use one template and one event
 * family, because they are the same conversation from the customer's side.
 */
async function handleReturn(
  event: SubscriberArgs<{ order_id?: string; return_id?: string }>,
  stage: "requested" | "received"
): Promise<void> {
  const { container } = event
  const orderId = event.event.data?.order_id

  if (!orderId) {
    return
  }

  const order = await loadEmailOrder(container, orderId)

  if (!order?.email) {
    return
  }

  const rendered = returnEmail({
    ...orderEmailInput(order),
    stage,
  })

  await sendEmail(container, {
    to: order.email,
    idempotencyKey: `return-${stage}:${event.event.data?.return_id ?? order.id}`,
    template: stage === "requested" ? "return-requested" : "return-received",
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    resourceId: order.id,
    resourceType: "order",
    triggerType: `order.return_${stage}`,
  })
}

export default async function emailReturn(
  args: SubscriberArgs<{ order_id?: string; return_id?: string }>
): Promise<void> {
  const stage = args.event.name === "order.return_received" ? "received" : "requested"

  await handleReturn(args, stage)
}

export const config: SubscriberConfig = {
  event: ["order.return_requested", "order.return_received"],
}
