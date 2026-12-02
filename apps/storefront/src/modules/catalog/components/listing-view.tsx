"use client"

import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"

import { PRICE_BANDS, SORT_OPTIONS, type PriceBandId, type SortId } from "@lib/catalog-filters"
import { cn } from "@lib/design/cn"
import type { CardProduct } from "@lib/catalog/card"
import type { ListingResult } from "@lib/catalog/listing"

import { Chip } from "@modules/design/badge"
import { Select } from "@modules/design/select"
import { Sheet } from "@modules/design/sheet"
import { EmptyState } from "@modules/design/states"
import { ProductCard } from "@modules/catalog/components/product-card"

/**
 * The listing toolbar, chips, grid and pagination. All state is in the URL so
 * refresh, back and deep links behave, and the server does the filtering.
 */
export function ListingView({
  countryCode,
  result,
  basePath,
  fixedParams,
}: {
  countryCode: string
  result: ListingResult
  basePath: string
  fixedParams?: Record<string, string>
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [sheetOpen, setSheetOpen] = useState(false)

  const sort = (searchParams.get("sort") ?? "featured") as SortId
  const price = (searchParams.get("price") ?? "") as PriceBandId | ""
  const inStock = searchParams.get("stock") === "1"
  const activeCount = (price ? 1 : 0) + (inStock ? 1 : 0)
  const filtersUseful = result.unfilteredTotal >= 4 || activeCount > 0

  const setParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value === null || value === "") params.delete(key)
    else params.set(key, value)
    if (key !== "page") params.delete("page")
    for (const [fixedKey, fixedValue] of Object.entries(fixedParams ?? {})) {
      params.set(fixedKey, fixedValue)
    }
    const query = params.toString()
    router.push(`${basePath}${query ? `?${query}` : ""}`, { scroll: false })
  }

  const clearAll = () => {
    const params = new URLSearchParams()
    router.push(`${basePath}${params.toString() ? `?${params}` : ""}`, { scroll: false })
  }

  const priceBand = PRICE_BANDS.find((band) => band.id === price)

  const columns =
    result.items.length <= 2
      ? "grid-cols-2"
      : result.items.length === 3
        ? "grid-cols-2 md:grid-cols-3"
        : filtersUseful
          ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
          : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4"

  const panel = (
    <FilterPanel
      price={price}
      inStock={inStock}
      activeCount={activeCount}
      onSet={setParam}
      onClear={clearAll}
    />
  )

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline-light pb-4">
        <div className="flex items-center gap-3">
          {filtersUseful ? (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-hairline-light px-3.5 text-[12.5px] text-clay-600 transition-colors hover:border-clay-800/30 hover:text-clay-800 lg:hidden"
            >
              <SlidersHorizontal size={14} strokeWidth={1.8} />
              Filters{activeCount > 0 ? ` (${activeCount})` : ""}
            </button>
          ) : null}
          <p className="text-[12.5px] text-clay-600" aria-live="polite" data-testid="listing-count">
            {result.total} {result.total === 1 ? "sculpture" : "sculptures"}
          </p>
        </div>

        <Select
          value={sort}
          onValueChange={(value) => setParam("sort", value)}
          options={SORT_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
          aria-label="Sort sculptures"
        />
      </div>

      {activeCount > 0 ? (
        <div className="flex flex-wrap items-center gap-2 pt-4">
          {priceBand ? (
            <Chip removable onRemove={() => setParam("price", null)}>
              {priceBand.label}
            </Chip>
          ) : null}
          {inStock ? (
            <Chip removable onRemove={() => setParam("stock", null)}>
              In stock
            </Chip>
          ) : null}
          <button
            type="button"
            onClick={clearAll}
            className="ml-1 text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-4 hover:text-clay-800"
          >
            Clear all
          </button>
        </div>
      ) : null}

      <div
        className={cn(
          "mt-6 grid gap-8",
          filtersUseful ? "lg:grid-cols-[200px_1fr] lg:gap-10" : "grid-cols-1"
        )}
      >
        {filtersUseful ? (
          <aside className="hidden lg:block" aria-label="Filters">
            <div className="sticky top-28">{panel}</div>
          </aside>
        ) : null}

        <div>
          {result.items.length === 0 ? (
            <EmptyState
              title="Nothing matches these filters"
              body="Try removing a filter, or start from the full catalogue."
              action={{ label: "Clear filters", onClick: clearAll }}
            />
          ) : (
            <>
              <div className={cn("grid gap-4 md:gap-5", columns)}>
                {result.items.map((product: CardProduct) => (
                  <ProductCard key={product.id} countryCode={countryCode} product={product} />
                ))}
              </div>

              {result.pageCount > 1 ? (
                <nav
                  className="mt-10 flex items-center justify-center gap-1.5"
                  aria-label="Pagination"
                >
                  <button
                    type="button"
                    onClick={() => setParam("page", String(result.page - 1))}
                    disabled={result.page <= 1}
                    className="grid size-9 place-items-center rounded-full border border-hairline-light text-clay-600 transition-colors hover:text-clay-800 disabled:opacity-35"
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={15} strokeWidth={1.8} />
                  </button>
                  {Array.from({ length: result.pageCount }).map((_, index) => {
                    const number = index + 1
                    return (
                      <button
                        key={number}
                        type="button"
                        onClick={() => setParam("page", String(number))}
                        aria-current={number === result.page ? "page" : undefined}
                        className={cn(
                          "num grid size-9 place-items-center rounded-full text-[13px] transition-colors",
                          number === result.page
                            ? "bg-kumkum-500 text-white"
                            : "border border-hairline-light text-clay-600 hover:text-clay-800"
                        )}
                      >
                        {number}
                      </button>
                    )
                  })}
                  <button
                    type="button"
                    onClick={() => setParam("page", String(result.page + 1))}
                    disabled={result.page >= result.pageCount}
                    className="grid size-9 place-items-center rounded-full border border-hairline-light text-clay-600 transition-colors hover:text-clay-800 disabled:opacity-35"
                    aria-label="Next page"
                  >
                    <ChevronRight size={15} strokeWidth={1.8} />
                  </button>
                </nav>
              ) : null}
            </>
          )}
        </div>
      </div>

      {filtersUseful ? (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen} title="Filters" side="bottom">
          {panel}
          <div className="sticky bottom-0 -mx-6 mt-6 border-t border-hairline-light bg-white px-6 pb-2 pt-4">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="h-11 w-full rounded-full bg-kumkum-500 text-[13.5px] font-semibold text-white"
            >
              Show {result.total} {result.total === 1 ? "sculpture" : "sculptures"}
            </button>
          </div>
        </Sheet>
      ) : null}
    </div>
  )
}

function FilterPanel({
  price,
  inStock,
  activeCount,
  onSet,
  onClear,
}: {
  price: PriceBandId | ""
  inStock: boolean
  activeCount: number
  onSet: (key: string, value: string | null) => void
  onClear: () => void
}) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium text-clay-800">
          Filters {activeCount > 0 ? `(${activeCount})` : ""}
        </p>
        {activeCount > 0 ? (
          <button
            type="button"
            onClick={onClear}
            className="text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-4 hover:text-clay-800"
          >
            Clear
          </button>
        ) : null}
      </div>

      <fieldset className="border-t border-hairline-light pt-5 first:border-0 first:pt-0">
        <legend className="mb-2.5 text-[12px] font-medium text-clay-800">Price</legend>
        <div className="flex flex-col gap-1">
          {PRICE_BANDS.map((band) => {
            const active = price === band.id
            return (
              <button
                key={band.id}
                type="button"
                onClick={() => onSet("price", active ? null : band.id)}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-2.5 rounded-[6px] py-1.5 text-left text-[13px] transition-colors",
                  active ? "text-clay-800" : "text-clay-600 hover:text-clay-800"
                )}
              >
                <span
                  className={cn(
                    "grid size-[15px] shrink-0 place-items-center rounded-full border transition-colors",
                    active ? "border-kumkum-500" : "border-hairline-light"
                  )}
                  aria-hidden="true"
                >
                  {active ? <span className="size-[7px] rounded-full bg-kumkum-500" /> : null}
                </span>
                {band.label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="border-t border-hairline-light pt-5">
        <legend className="mb-2.5 text-[12px] font-medium text-clay-800">Availability</legend>
        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-clay-600">
          <input
            type="checkbox"
            checked={inStock}
            onChange={() => onSet("stock", inStock ? null : "1")}
            className="peer sr-only"
          />
          <span
            className={cn(
              "grid size-4 shrink-0 place-items-center rounded-[4px] border transition-colors",
              "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-kumkum-500",
              inStock ? "border-kumkum-500 bg-kumkum-500" : "border-hairline-light bg-white"
            )}
            aria-hidden="true"
          >
            {inStock ? (
              <svg viewBox="0 0 10 10" className="size-2.5 text-white" aria-hidden="true">
                <path
                  d="M1.6 5.2l2.2 2.1 4.6-4.6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            ) : null}
          </span>
          <span className={inStock ? "text-clay-800" : undefined}>In stock</span>
        </label>
      </fieldset>
    </div>
  )
}
