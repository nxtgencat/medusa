import { Metadata } from "next"
import { notFound } from "next/navigation"
import { HttpTypes } from "@medusajs/types"

import { retrieveOrder } from "@lib/data/orders"
import { orderTimeline } from "@lib/order-timeline"
import { getPaymentInfo } from "@lib/constants"

import { ConfirmationView, type ConfirmationOrder } from "@modules/order/templates/confirmation-view"

type Props = {
  params: Promise<{ id: string; countryCode: string }>
}

export const metadata: Metadata = {
  title: "Order confirmed",
  robots: { index: false, follow: false },
}

const toPaise = (amount: number | null | undefined) => Math.round((amount ?? 0) * 100)

const toConfirmation = (order: HttpTypes.StoreOrder): ConfirmationOrder => {
  const address = order.shipping_address
  const payment = order.payment_collections?.[0]?.payments?.[0]

  return {
    id: order.id,
    displayId: order.display_id ?? null,
    createdAt:
      order.created_at instanceof Date
        ? order.created_at.toISOString()
        : (order.created_at ?? new Date().toISOString()),
    email: order.email ?? null,
    currencyCode: order.currency_code ?? "inr",
    items: (order.items ?? []).map((item) => ({
      id: item.id,
      title: item.product_title ?? item.title ?? "",
      quantity: item.quantity,
      totalPaise: toPaise((item.total ?? 0) as number),
      unitPaise: toPaise((item.unit_price ?? 0) as number),
      thumbnail: item.thumbnail ?? null,
      variant: (item.variant?.options ?? [])
        .map((option) => option.value)
        .filter((value): value is string => Boolean(value))
        .join(" / "),
    })),
    subtotalPaise: toPaise(order.item_subtotal),
    shippingPaise: toPaise(order.shipping_total),
    taxPaise: toPaise(order.tax_total),
    discountPaise: toPaise(order.discount_total),
    totalPaise: toPaise(order.total),
    paymentLabel:
      getPaymentInfo(payment?.provider_id)?.title ??
      (payment?.provider_id === "pp_system_default" ? "Cash on delivery" : "Paid online"),
    address: [
      [address?.first_name, address?.last_name].filter(Boolean).join(" "),
      address?.address_1 ?? "",
      [address?.city, address?.province, address?.postal_code].filter(Boolean).join(", "),
      address?.country_code?.toUpperCase() ?? "",
      address?.phone ?? "",
    ].filter(Boolean),
    deliveryLabel: order.shipping_methods?.[0]
      ? `${order.shipping_methods[0].name}`
      : null,
    timeline: orderTimeline(order),
  }
}

export default async function OrderConfirmedPage(props: Props) {
  const { id, countryCode } = await props.params
  const order = await retrieveOrder(id).catch(() => null)
  if (!order) notFound()

  return <ConfirmationView countryCode={countryCode} order={toConfirmation(order)} />
}
