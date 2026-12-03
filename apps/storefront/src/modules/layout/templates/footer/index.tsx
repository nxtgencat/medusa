import { listCollections } from "@lib/data/collections"
import { freeShippingOffer } from "@lib/data/offers"
import { sortCollections } from "@lib/catalog/product"

import FooterClient from "./footer-client"

/**
 * The velvet footer. Collection links come from Medusa; the delivery line comes
 * from the live promotion, so it cannot outlive the offer it describes.
 */
export default async function Footer({ countryCode }: { countryCode: string }) {
  const [{ collections }, offer] = await Promise.all([
    listCollections({ fields: "id,handle,title" }),
    freeShippingOffer(),
  ])
  const ordered = sortCollections(collections ?? []).map((collection) => ({
    label: collection.title,
    href: `/collections/${collection.handle}`,
  }))

  return (
    <FooterClient
      countryCode={countryCode}
      collections={ordered}
      deliveryNote={offer?.shortLabel ?? null}
    />
  )
}
