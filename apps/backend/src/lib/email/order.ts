import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { formatINR, type EmailItem } from "./layout"
import type { OrderEmailAddress, OrderEmailInput } from "./templates"

/**
 * One way to read an order for email, so every subscriber shows the same
 * figures. Amounts come from the order's own stored totals, never recomputed.
 */

export type EmailOrder = {
  id: string
  display_id: string | number
  email?: string | null
  currency_code: string
  total: number
  subtotal: number
  /** Goods only; `subtotal` includes shipping in Medusa v2. */
  item_total?: number
  shipping_total: number
  discount_total: number
  shipping_address?: OrderEmailAddress | null
  items: Array<{
    id?: string
    title?: string | null
    product_title?: string | null
    variant_title?: string | null
    quantity: number
    total: number
    unit_price: number
    thumbnail?: string | null
  }>
  shipping_methods?: Array<{ name?: string | null; amount?: number }>
  payment_collections?: Array<{
    status?: string
    payments?: Array<{
      provider_id?: string
      captured_at?: string | null
      amount?: number
    }>
  }>
}

const ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "currency_code",
  "total",
  "subtotal",
  "item_total",
  "shipping_total",
  "discount_total",
  "shipping_address.first_name",
  "shipping_address.last_name",
  "shipping_address.company",
  "shipping_address.address_1",
  "shipping_address.address_2",
  "shipping_address.city",
  "shipping_address.province",
  "shipping_address.postal_code",
  "shipping_address.country_code",
  "items.id",
  "items.title",
  "items.product_title",
  "items.variant_title",
  "items.quantity",
  "items.total",
  "items.unit_price",
  "items.thumbnail",
  "shipping_methods.name",
  "shipping_methods.amount",
  "payment_collections.status",
  "payment_collections.payments.provider_id",
  "payment_collections.payments.captured_at",
  "payment_collections.payments.amount",
]

export async function loadEmailOrder(
  container: MedusaContainer,
  orderId: string
): Promise<EmailOrder | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { id: orderId },
  })

  return (data[0] as unknown as EmailOrder | undefined) ?? null
}

/** The storefront's own URL for a customer's order, if it can be built. */
export function orderUrl(orderId: string): string | undefined {
  const base =
    process.env.STOREFRONT_URL ??
    process.env.CASHFREE_RETURN_URL?.split("/in/")[0]

  return base ? `${base.replace(/\/+$/, "")}/in/order/${orderId}/confirmed` : undefined
}

/** "Paid" / "Cash on delivery" — what the customer chose, in plain words. */
export function paymentLabel(order: EmailOrder): string {
  const payments = (order.payment_collections ?? []).flatMap(
    (collection) => collection.payments ?? []
  )

  if (!payments.length) {
    return "Not paid yet"
  }

  const cashfree = payments.find((payment) =>
    payment.provider_id?.includes("cashfree")
  )

  if (cashfree) {
    return cashfree.captured_at ? "Paid" : "Paid — confirming"
  }

  return "Cash on delivery"
}

export function emailItems(order: EmailOrder): EmailItem[] {
  return (order.items ?? []).map((item) => ({
    name: item.product_title ?? item.title ?? "Item",
    variant: item.variant_title ?? undefined,
    quantity: item.quantity,
    amount: formatINR(item.total ?? item.unit_price * item.quantity),
  }))
}

/** The parts of an order email that never differ between templates. */
export function orderEmailInput(order: EmailOrder): OrderEmailInput {
  return {
    orderNumber: String(order.display_id),
    email: order.email ?? "",
    items: emailItems(order),
    // `subtotal` includes shipping in Medusa v2; `item_total` is the goods.
    subtotal: formatINR(order.item_total ?? order.subtotal),
    shipping: formatINR(order.shipping_total),
    ...(order.discount_total > 0
      ? { discount: `-${formatINR(order.discount_total)}` }
      : {}),
    total: formatINR(order.total),
    shippingMethod: order.shipping_methods?.[0]?.name ?? null,
    paymentLabel: paymentLabel(order),
    address: order.shipping_address ?? null,
    orderUrl: orderUrl(order.id),
  }
}
