"use server"

import { listAllProducts } from "@lib/data/catalog"
import { productPrice, productMeta, defaultVariant } from "@lib/catalog/product"

export type SearchHit = {
  id: string
  title: string
  handle: string
  line: string
  pricePaise: number
  image: string | null
  variantId: string | null
}

/**
 * Search for the modal. Medusa's product endpoint supports `q`, so this uses
 * the same store API as the catalogue rather than a second search index; the
 * result shape is what the modal renders.
 */
export async function searchProducts({
  query,
  countryCode,
  limit = 6,
}: {
  query: string
  countryCode: string
  limit?: number
}): Promise<SearchHit[]> {
  const term = query.trim()
  if (!term) return []

  const products = await listAllProducts({
    countryCode,
    query: term,
    limit,
  })

  return products.map((product) => ({
    id: product.id,
    title: product.title,
    handle: product.handle ?? "",
    line: productMeta(product).line,
    pricePaise: productPrice(product),
    image: product.thumbnail ?? null,
    variantId: defaultVariant(product)?.id ?? null,
  }))
}
