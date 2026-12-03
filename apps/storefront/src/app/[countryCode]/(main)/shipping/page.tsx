import { Metadata } from "next"

import { freeShippingOffer } from "@lib/data/offers"

import { StaticPage } from "@modules/content/templates/static-page"

export const metadata: Metadata = {
  title: "Shipping and packing",
}

export default async function Page(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const offer = await freeShippingOffer()

  return (
    <StaticPage
      page="shipping"
      countryCode={countryCode}
      deliveryOffer={offer?.label ?? null}
    />
  )
}
