import { HttpTypes } from "@medusajs/types"

/**
 * Presentation helpers over Medusa's product shape. The UI treats a sculpture
 * as one piece with one price, which is how the source catalogue is built; a
 * product can still have several variants, in which case the cheapest available
 * one supplies the display price.
 */

/**
 * Medusa's `calculated_amount` is in the currency's major unit (2000 means
 * ₹2,000), while the source UI's own maths is in paise. Convert once here so
 * every price the UI prints goes through the same formatter.
 */
const toPaise = (amount: number | null | undefined) =>
  typeof amount === "number" ? Math.round(amount * 100) : 0

export const variantPrice = (variant?: HttpTypes.StoreProductVariant) =>
  toPaise(variant?.calculated_price?.calculated_amount)

/** Cheapest priced variant; the products the store sells have exactly one. */
export const cheapestVariant = (product: HttpTypes.StoreProduct) => {
  const variants = product.variants ?? []
  return variants.reduce<HttpTypes.StoreProductVariant | undefined>((best, variant) => {
    if (!best) return variant
    return variantPrice(variant) < variantPrice(best) ? variant : best
  }, undefined)
}

export const productPrice = (product: HttpTypes.StoreProduct) =>
  variantPrice(cheapestVariant(product))

/** Product metadata is the only place Medusa stores the store's own copy. */
export const productMeta = (product: HttpTypes.StoreProduct) => {
  const metadata = (product.metadata ?? {}) as Record<string, unknown>
  const read = (key: string) =>
    typeof metadata[key] === "string" ? (metadata[key] as string) : ""

  return {
    subtitle: read("subtitle"),
    badge: read("badge"),
    devaName: read("devaName"),
    line: read("line"),
    story: read("story"),
    materialNotes: read("materialNotes"),
    careNotes: read("careNotes"),
    featured: read("featured") === "true",
    heroOrder: read("heroOrder") ? Number(read("heroOrder")) : undefined,
  }
}

export const collectionMeta = (collection: HttpTypes.StoreCollection) => {
  const metadata = (collection.metadata ?? {}) as Record<string, unknown>
  const read = (key: string) =>
    typeof metadata[key] === "string" ? (metadata[key] as string) : ""

  const order = metadata.order
  return {
    line: read("line"),
    shortName: read("shortName"),
    order:
      typeof order === "number"
        ? order
        : typeof order === "string" && order
          ? Number(order)
          : 0,
    description: read("description"),
    cover: read("cover"),
    thumbs: read("thumbs") ? read("thumbs").split(",") : [],
  }
}

/** Sort collections by the source catalogue's own order, then by title. */
export const sortCollections = (collections: HttpTypes.StoreCollection[]) =>
  [...collections].sort((a, b) => {
    const orderA = collectionMeta(a).order
    const orderB = collectionMeta(b).order
    if (orderA !== orderB) return orderA - orderB
    return a.title.localeCompare(b.title)
  })

export const sortHeroProducts = (products: HttpTypes.StoreProduct[]) =>
  [...products]
    .filter((product) => productMeta(product).heroOrder !== undefined)
    .sort(
      (a, b) => (productMeta(a).heroOrder ?? 99) - (productMeta(b).heroOrder ?? 99)
    )

/** Stock is Medusa's inventory quantity, summed over the priced variants. */
export const productStock = (product: HttpTypes.StoreProduct) =>
  (product.variants ?? []).reduce(
    (total, variant) => total + (variant.inventory_quantity ?? 0),
    0
  )

/** Every product in the store shows one variant; this is its id for the cart. */
export const defaultVariant = (product: HttpTypes.StoreProduct) =>
  product.variants?.find((variant) => (variant.inventory_quantity ?? 0) > 0) ??
  product.variants?.[0]

export const visiblePrice = productPrice
