import { HttpTypes } from "@medusajs/types"

/**
 * Maps Medusa's real order state onto the template's timeline labels. A stage is
 * only shown as done when Medusa recorded it; the template's "finishing" stage
 * has no Medusa equivalent and is not rendered.
 */
export type TimelineStep = {
  key: string
  label: string
  done: boolean
  at: string | null
}

const iso = (value: string | Date | null | undefined): string | null =>
  value ? (value instanceof Date ? value.toISOString() : value) : null

export const orderTimeline = (order: HttpTypes.StoreOrder): TimelineStep[] => {
  const fulfillments = order.fulfillments ?? []
  const shipped = fulfillments.find(
    (fulfillment) => fulfillment.shipped_at || fulfillment.created_at
  )
  const delivered = order.fulfillment_status === "delivered"
  const cancelled = order.status === "canceled"

  if (cancelled) {
    return [
      { key: "placed", label: "Placed", done: true, at: iso(order.created_at) },
      { key: "cancelled", label: "Cancelled", done: true, at: iso(order.updated_at) },
    ]
  }

  return [
    { key: "placed", label: "Placed", done: true, at: iso(order.created_at) },
    {
      key: "packed",
      label: "Packed",
      done: fulfillments.length > 0,
      at: iso(fulfillments[0]?.created_at),
    },
    {
      key: "dispatched",
      label: "Dispatched",
      done: Boolean(shipped),
      at: iso(shipped?.created_at),
    },
    {
      key: "delivered",
      label: "Delivered",
      done: delivered,
      at: delivered ? iso(order.updated_at) : null,
    },
  ]
}

export const currentTimelineLabel = (steps: TimelineStep[]) =>
  [...steps].reverse().find((step) => step.done)?.label ?? "Placed"
