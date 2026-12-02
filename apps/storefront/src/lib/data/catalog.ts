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
      next,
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
      next,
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
