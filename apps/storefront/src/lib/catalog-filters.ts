import { brand } from "@lib/brand"

/**
 * The catalogue's price bands. The source UI filters on these three bands; they
 * are defined once and used by the filter panel and the listing query.
 */
export const PRICE_BANDS = [
  { id: "under-1000", label: "Under ₹1,000", min: 0, max: 99_999 },
  { id: "1000-2000", label: "₹1,000 – ₹2,000", min: 100_000, max: 200_000 },
  { id: "over-2000", label: "Over ₹2,000", min: 200_001, max: Number.MAX_SAFE_INTEGER },
] as const

export type PriceBandId = (typeof PRICE_BANDS)[number]["id"]

export const SORT_OPTIONS = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price, low to high" },
  { id: "price-desc", label: "Price, high to low" },
  { id: "name-asc", label: "Name, A to Z" },
] as const

export type SortId = (typeof SORT_OPTIONS)[number]["id"]

/** Free-delivery threshold used by the cart progress bar and copy. */
export const freeShippingThreshold = brand.shipping.freeThresholdPaise
