import { Metadata } from "next"
import { notFound } from "next/navigation"

import { listOrders } from "@lib/data/orders"
import { retrieveCustomer } from "@lib/data/customer"
import { OrdersList } from "@modules/account/components/orders-list"

export const metadata: Metadata = {
  title: "Your orders",
  robots: { index: false, follow: false },
}

export default async function AccountOrdersPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const customer = await retrieveCustomer().catch(() => null)
  if (!customer) notFound()

  const orders = (await listOrders(50).catch(() => null)) ?? []

  return <OrdersList countryCode={countryCode} orders={orders} />
}
