/** Price bands, labels and sort options exactly as the source UI defines them. */
export const PRICE_BANDS = [
  { id: "under-1000", label: "Under ₹1,000", min: 0, max: 99_999 },
  { id: "1000-2000", label: "₹1,000 – ₹2,000", min: 100_000, max: 200_000 },
  { id: "over-2000", label: "Above ₹2,000", min: 200_001, max: Number.MAX_SAFE_INTEGER },
] as const

export type PriceBandId = (typeof PRICE_BANDS)[number]["id"]

export const SORT_OPTIONS = [
  { id: "featured", label: "Curated order" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "name", label: "Name: A to Z" },
] as const

export type SortId = (typeof SORT_OPTIONS)[number]["id"]

export const priceBandLabel = (id: PriceBandId) =>
  PRICE_BANDS.find((band) => band.id === id)?.label ?? id
