import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { retrieveOrder } from "@lib/data/orders"
import { OrderDetail } from "@modules/account/components/order-detail"

export const metadata: Metadata = {
  title: "Order details",
  robots: { index: false, follow: false },
}

export default async function AccountOrderDetailPage(props: {
  params: Promise<{ countryCode: string; id: string }>
}) {
  const [{ countryCode, id }, customer] = await Promise.all([
    props.params,
    retrieveCustomer().catch(() => null),
  ])
  if (!customer) notFound()

  const order = await retrieveOrder(id).catch(() => null)
  if (!order) notFound()

  return <OrderDetail countryCode={countryCode} order={order} />
}
