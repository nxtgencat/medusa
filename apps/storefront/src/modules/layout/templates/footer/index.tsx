import { listCollections } from "@lib/data/collections"
import { sortCollections } from "@lib/catalog/product"

import FooterClient from "./footer-client"

/**
 * The velvet footer. Collection links come from Medusa; contact details and
 * legal copy come from the brand constants so they exist once.
 */
export default async function Footer({ countryCode }: { countryCode: string }) {
  const { collections } = await listCollections({ fields: "id,handle,title" })
  const ordered = sortCollections(collections ?? []).map((collection) => ({
    label: collection.title,
    href: `/collections/${collection.handle}`,
  }))

  return <FooterClient countryCode={countryCode} collections={ordered} />
}
