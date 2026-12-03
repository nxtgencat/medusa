"use client"

import { ShoppingBag } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { cn } from "@lib/design/cn"
import { formatMoney } from "@lib/brand"
import type { CardProduct } from "@lib/catalog/card"

import { addLineItem } from "@modules/cart/actions/mutations"
import { useCart } from "@modules/cart/context/cart-provider"
import { LocalizedLink } from "@modules/design/localized-link"

/**
 * The catalogue card. The photograph fills a square well behind a pill badge,
 * the name and price share a row, and Add is a full-width button that opens the
 * cart drawer, because the drawer is the confirmation.
 */
export function ProductCard({
  countryCode,
  product,
}: {
  countryCode: string
  product: CardProduct
}) {
  const [hover, setHover] = useState(false)
  const [busy, setBusy] = useState(false)
  const { run, setDrawerOpen } = useCart()

  const add = async () => {
    if (!product.variantId) return
    setBusy(true)
    try {
      await run(() =>
        addLineItem({ variantId: product.variantId!, quantity: 1, countryCode })
      )
      setDrawerOpen(true)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add to cart")
    } finally {
      setBusy(false)
    }
  }

  return (
    <article
      className="group relative flex h-full flex-col"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <div
        className={cn(
          "flex h-full flex-col overflow-hidden rounded-[16px] border bg-white transition-[box-shadow,border-color,transform] duration-300",
          hover
            ? "-translate-y-1 border-kumkum-500/25 shadow-lit-hover"
            : "border-hairline-light shadow-lit"
        )}
      >
        <LocalizedLink
          href={`/products/${product.handle}`}
          countryCode={countryCode}
          className="block"
        >
          <div className="crimson-velvet relative aspect-square overflow-hidden">
            {product.badge ? (
              <span className="absolute left-3 top-3 z-10 rounded-full bg-white/95 px-3 py-1 text-[11.5px] font-medium text-clay-800 shadow-[0_1px_2px_rgb(42_17_19/0.12)]">
                {product.badge}
              </span>
            ) : null}
            {product.image ? (
              <img
                src={product.image}
                alt={product.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 ease-sanctum group-hover:scale-[1.035]"
              />
            ) : null}
          </div>
        </LocalizedLink>

        <div className="flex flex-1 flex-col p-4">
          {/*
            The title block has a fixed height of two lines so a one-line name
            and a two-line name put the price and the buttons on the same
            baseline across the grid.
          */}
          <div className="flex min-h-[3.1rem] items-start justify-between gap-3">
            <h3 className="line-clamp-2 min-w-0 font-display text-[19px] leading-[1.15] text-clay-800">
              <LocalizedLink
                href={`/products/${product.handle}`}
                countryCode={countryCode}
                className="transition-colors hover:text-kumkum-500"
              >
                {product.title}
              </LocalizedLink>
            </h3>
            <p className="num shrink-0 pt-0.5 text-[15px] font-semibold text-clay-800">
              {formatMoney(product.pricePaise)}
            </p>
          </div>

          <div className="mt-auto flex items-stretch gap-2 pt-4">
            {!product.inStock ? (
              <span className="flex h-10 flex-1 items-center justify-center rounded-[8px] border border-hairline-light text-[12.5px] text-clay-600">
                Out of stock
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void add()}
                disabled={busy}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] bg-kumkum-500 px-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-kumkum-700 disabled:opacity-60 sm:gap-2 sm:text-[13px]"
                data-testid="product-card-add"
              >
                <ShoppingBag size={14} strokeWidth={1.9} className="shrink-0" />
                Add to cart
              </button>
            )}
            <LocalizedLink
              href={`/products/${product.handle}`}
              countryCode={countryCode}
              aria-label={`View ${product.title}`}
              className="grid size-10 shrink-0 place-items-center rounded-[8px] border border-hairline-light text-clay-800 transition-colors hover:border-clay-800/30 hover:bg-sandal-50"
              data-testid="product-card-link"
            >
              <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden="true" fill="none">
                <path
                  d="M4 10L10 4M10 4H5M10 4v5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </LocalizedLink>
          </div>
        </div>
      </div>
    </article>
  )
}
