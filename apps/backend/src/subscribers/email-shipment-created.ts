import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendEmail } from "../lib/email/send"
import { emailItems, loadEmailOrder, orderEmailInput } from "../lib/email/order"
import { shipmentEmail } from "../lib/email/templates"

type FulfillmentPayload = { id?: string; order_id?: string; fulfillment_id?: string }

type Fulfillment = {
  id: string
  order_id?: string
  labels?: Array<{
    tracking_number?: string | null
    tracking_url?: string | null
  }>
  items?: Array<{ line_item_id?: string | null }>
}

/**
 * Finds the order behind a fulfillment event.
 *
 * `shipment.created` and `delivery.created` carry only the fulfillment id, so
 * the order has to be looked up rather than read from the payload.
 */
async function resolveOrderId(
  container: MedusaContainer,
  data: FulfillmentPayload | undefined
): Promise<string | undefined> {
  if (data?.order_id) {
    return data.order_id
  }

  const fulfillmentId = data?.id ?? data?.fulfillment_id

  if (!fulfillmentId) {
    return undefined
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id"],
    filters: { fulfillments: { id: fulfillmentId } },
  })

  return (orders[0] as { id?: string } | undefined)?.id
}

/**
 * Parcel shipped. Sent from `shipment.created`, the event Medusa raises when
 * the admin creates the shipment with the AWB, so it also fires for partial
 * shipments and lists only the items in that shipment.
 */
export default async function emailShipmentCreated({
  event,
  container,
}: SubscriberArgs<FulfillmentPayload>): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const fulfillmentId = event.data?.id ?? event.data?.fulfillment_id
  const orderId = await resolveOrderId(container, event.data)

  if (!orderId) {
    logger.warn(
      `Shipment event for fulfillment ${fulfillmentId ?? "?"} has no order; skipping email.`
    )
    return
  }

  const order = await loadEmailOrder(container, orderId)

  if (!order?.email) {
    return
  }

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  let fulfillment: Fulfillment | undefined

  if (fulfillmentId) {
    const { data } = await query.graph({
      entity: "fulfillment",
      fields: [
        "id",
        "labels.tracking_number",
        "labels.tracking_url",
        "items.line_item_id",
      ],
      filters: { id: fulfillmentId },
    })

    fulfillment = data[0] as Fulfillment | undefined
  }

  const label = fulfillment?.labels?.[0]
  const input = orderEmailInput(order)

  // Only the items in this shipment, so a split order is not misleading.
  const shippedLineIds = new Set(
    (fulfillment?.items ?? [])
      .map((item) => item.line_item_id)
      .filter((id): id is string => Boolean(id))
  )

  const allItems = emailItems(order)
  const shipmentItems =
    shippedLineIds.size > 0
      ? allItems.filter((_, index) => {
          const lineId = (order.items ?? [])[index]?.id
          return lineId ? shippedLineIds.has(lineId) : false
        })
      : allItems

  if (!label?.tracking_number) {
    logger.info(
      `Fulfillment ${fulfillmentId ?? ""} for order ${order.id} has no AWB; sending the shipment email anyway.`
    )
  }

  const rendered = shipmentEmail({
    ...input,
    items: shipmentItems.length ? shipmentItems : allItems,
    ...(label?.tracking_number ? { awb: label.tracking_number } : {}),
    ...(label?.tracking_url ? { trackingUrl: label.tracking_url } : {}),
  })

  await sendEmail(container, {
    to: order.email,
    // Per fulfillment: a second parcel must still produce a second email.
    idempotencyKey: `shipment-created:${order.id}:${fulfillmentId ?? "all"}`,
    template: "shipment-created",
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    resourceId: order.id,
    resourceType: "order",
    triggerType: "shipment.created",
  })
}

export const config: SubscriberConfig = {
  event: "shipment.created",
}
