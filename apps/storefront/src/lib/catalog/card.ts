import { HttpTypes } from "@medusajs/types"

import {
  defaultVariant,
  productMeta,
  productPrice,
  productStock,
} from "./product"

/**
 * The fields a catalogue card renders. Kept out of the client component so a
 * server page can build card data and pass plain objects down.
 */
export type CardProduct = {
  id: string
  title: string
  handle: string
  image: string | null
  pricePaise: number
  collectionTitle: string | null
  badge: string
  variantId: string | null
  inStock: boolean
  featured: boolean
}

export const toCardProduct = (product: HttpTypes.StoreProduct): CardProduct => {
  const meta = productMeta(product)
  const variant = defaultVariant(product)
  return {
    id: product.id,
    title: product.title,
    handle: product.handle ?? "",
    image: product.thumbnail ?? null,
    pricePaise: productPrice(product),
    collectionTitle: product.collection?.title ?? null,
    badge: meta.badge,
    variantId: variant?.id ?? null,
    inStock: productStock(product) > 0,
    featured: meta.featured,
  }
}
