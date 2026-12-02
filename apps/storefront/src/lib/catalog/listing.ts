import "server-only"

import { HttpTypes } from "@medusajs/types"

import { toCardProduct, type CardProduct } from "@lib/catalog/card"
import { PRICE_BANDS, SORT_OPTIONS, type PriceBandId, type SortId } from "@lib/catalog-filters"

export const PER_PAGE = 12

export type ListingState = {
  sort: SortId
  page: number
  price?: PriceBandId
  inStock?: boolean
}

const parseSort = (value?: string): SortId =>
  (SORT_OPTIONS.find((option) => option.id === value)?.id ?? "featured") as SortId

const parsePrice = (value?: string): PriceBandId | undefined =>
  PRICE_BANDS.find((band) => band.id === value)?.id

export const parseListingState = (
  searchParams: Record<string, string | string[] | undefined>
): ListingState => {
  const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value)
  const pageNumber = Number.parseInt(first(searchParams.page) ?? "1", 10)
  return {
    sort: parseSort(first(searchParams.sort)),
    page: Number.isFinite(pageNumber) && pageNumber > 0 ? pageNumber : 1,
    price: parsePrice(first(searchParams.price)),
    inStock: first(searchParams.stock) === "1",
  }
}

const sortProducts = (products: CardProduct[], sort: SortId): CardProduct[] => {
  const sorted = [...products]
  switch (sort) {
    case "price-asc":
      return sorted.sort((a, b) => a.pricePaise - b.pricePaise)
    case "price-desc":
      return sorted.sort((a, b) => b.pricePaise - a.pricePaise)
    case "name":
      return sorted.sort((a, b) => a.title.localeCompare(b.title))
    default:
      // Curated order: featured pieces first, then by price, as the source does.
      return sorted.sort(
        (a, b) => Number(b.featured) - Number(a.featured) || a.pricePaise - b.pricePaise
      )
  }
}

export type ListingResult = {
  items: CardProduct[]
  total: number
  pageCount: number
  page: number
  /** Counts before the price and stock filters, used for the chip labels. */
  unfilteredTotal: number
  availableBands: string[]
}

/**
 * One listing pipeline for /shop, a collection and search. Medusa returns the
 * products with calculated prices; sorting and the two filters the template
 * exposes are applied here, and pagination is a slice, so the URL stays the
 * only state.
 */
export const buildListing = ({
  products,
  state,
  filterInStock,
}: {
  products: HttpTypes.StoreProduct[]
  state: ListingState
  /** Stock is read per product; callers that already filter may pass true. */
  filterInStock?: boolean
}): ListingResult => {
  const cards = products.map(toCardProduct)
  const unfilteredTotal = cards.length

  const priceBand = state.price ? PRICE_BANDS.find((band) => band.id === state.price) : undefined

  const filtered = cards.filter((card) => {
    if (priceBand && (card.pricePaise < priceBand.min || card.pricePaise > priceBand.max)) {
      return false
    }
    if (state.inStock && !card.inStock && filterInStock !== false) return false
    return true
  })

  const sorted = sortProducts(filtered, state.sort)
  const pageCount = Math.max(1, Math.ceil(sorted.length / PER_PAGE))
  const page = Math.min(Math.max(state.page, 1), pageCount)
  const start = (page - 1) * PER_PAGE

  return {
    items: sorted.slice(start, start + PER_PAGE),
    total: sorted.length,
    pageCount,
    page,
    unfilteredTotal,
    availableBands: PRICE_BANDS.map((band) => band.id),
  }
}
