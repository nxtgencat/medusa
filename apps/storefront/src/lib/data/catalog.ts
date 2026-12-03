"use server"

import { HttpTypes } from "@medusajs/types"

import { sdk } from "@lib/config"

import { getCacheOptions } from "./cookies"

/**
 * The store's own catalogue reads. These are presentation reads over the same
 * Medusa endpoints the starter used; nothing here changes data.
 */

const PRODUCT_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,+metadata,+tags,*collection,*images"

export const listAllProducts = async ({
  countryCode,
  limit = 100,
  collectionId,
  query,
}: {
  countryCode: string
  limit?: number
  collectionId?: string
  query?: string
}): Promise<HttpTypes.StoreProduct[]> => {
  const { getRegion } = await import("./regions")
  const region = await getRegion(countryCode)
  if (!region) return []

  const next = { ...(await getCacheOptions("products")) }

  /*
   * `force-cache` with no `revalidate` caches the response until the process
   * restarts. A page built before the catalogue existed then serves an empty
   * grid forever, which is exactly how the shop came to show no products or
   * prices while the API returned all twelve. A short window keeps a listing
   * cheap without letting it outlive the catalogue.
   */
  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[] }>("/store/products", {
      method: "GET",
      query: {
        limit,
        region_id: region.id,
        fields: PRODUCT_FIELDS,
        ...(collectionId ? { collection_id: [collectionId] } : {}),
        ...(query ? { q: query } : {}),
      },
      next: { ...next, revalidate: 60 },
      cache: "force-cache",
    })
    .then(({ products }) => products)
}

export const retrieveProductByHandle = async ({
  handle,
  countryCode,
}: {
  handle: string
  countryCode: string
}): Promise<HttpTypes.StoreProduct | null> => {
  const { getRegion } = await import("./regions")
  const region = await getRegion(countryCode)
  if (!region) return null

  const next = { ...(await getCacheOptions("products")) }

  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[] }>("/store/products", {
      method: "GET",
      query: { handle, region_id: region.id, fields: PRODUCT_FIELDS },
      // Same short window as the listing: a price edited in the admin should
      // reach the product page without waiting for a restart.
      next: { ...next, revalidate: 60 },
      cache: "force-cache",
    })
    .then(({ products }) => products[0] ?? null)
}

export const listCollectionProducts = async ({
  collectionId,
  countryCode,
}: {
  collectionId: string
  countryCode: string
}) =>
  listAllProducts({ countryCode, collectionId, limit: 100 })
