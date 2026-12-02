import { HttpTypes } from "@medusajs/types"

import {
  defaultVariant,
  productMeta,
  productPrice,
  productStock,
} from "./product"

/** Everything the product page renders, resolved from one Medusa product. */
export type ProductDetail = {
  id: string
  title: string
  handle: string
  line: string
  story: string
  subtitle: string
  devaName: string
  badge: string
  images: string[]
  pricePaise: number
  stock: number
  inStock: boolean
  variantId: string | null
  materialNotes: string
  careNotes: string
  collection: { title: string; handle: string } | null
}

export const toProductDetail = (product: HttpTypes.StoreProduct): ProductDetail => {
  const meta = productMeta(product)
  const images = [
    ...(product.thumbnail ? [product.thumbnail] : []),
    ...((product.images ?? []).map((image) => image.url).filter(Boolean) as string[]),
  ].filter((url, index, all) => all.indexOf(url) === index)

  const stock = productStock(product)

  return {
    id: product.id,
    title: product.title,
    handle: product.handle ?? "",
    line: meta.line || product.description || "",
    story: meta.story || product.description || "",
    subtitle: meta.subtitle,
    devaName: meta.devaName,
    badge: meta.badge,
    images,
    pricePaise: productPrice(product),
    stock,
    inStock: stock > 0,
    variantId: defaultVariant(product)?.id ?? null,
    materialNotes: meta.materialNotes,
    careNotes: meta.careNotes,
    collection: product.collection
      ? { title: product.collection.title, handle: product.collection.handle ?? "" }
      : null,
  }
}
