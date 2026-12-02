import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCustomer } from "@lib/data/customer"
import { AddressBook } from "@modules/account/components/address-book"

export const metadata: Metadata = {
  title: "Your addresses",
  robots: { index: false, follow: false },
}

export default async function AccountAddressesPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const customer = await retrieveCustomer().catch(() => null)
  if (!customer) notFound()

  return (
    <AddressBook countryCode={countryCode} addresses={customer.addresses ?? []} />
  )
}
