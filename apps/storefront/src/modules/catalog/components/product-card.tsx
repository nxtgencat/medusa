"use client"

import { Plus } from "lucide-react"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { formatMoney } from "@lib/brand"
import type { CardProduct } from "@lib/catalog/card"

import { addToCart } from "@lib/data/cart"

import { LocalizedLink } from "@modules/design/localized-link"
import { notifyCartUpdated } from "@modules/layout/hooks/use-cart-count"
import { cn } from "@lib/design/cn"

/**
 * The catalogue card. The photograph fills a square well, the body is a white
 * surface for the name and price, and Add posts to the real cart.
 */
export function ProductCard({
  countryCode,
  product,
}: {
  countryCode: string
  product: CardProduct
}) {
  const [hover, setHover] = useState(false)
  const [pending, startTransition] = useTransition()

  const add = () => {
    if (!product.variantId) return
    startTransition(async () => {
      try {
        await addToCart({
          variantId: product.variantId!,
          quantity: 1,
          countryCode,
        })
        notifyCartUpdated()
        toast("Added to cart", { description: product.title })
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not add to cart")
      }
    })
  }

  return (
    <article
      className="group relative flex h-full flex-col"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <div
        className={cn(
          "flex h-full flex-col overflow-hidden rounded-[14px] border bg-white transition-[box-shadow,border-color,transform] duration-300",
          hover
            ? "-translate-y-1 border-kumkum-500/25 shadow-lit-hover"
            : "border-hairline-light shadow-lit"
        )}
      >
        <LocalizedLink href={`/products/${product.handle}`} countryCode={countryCode} className="block">
          <div className="relative aspect-square overflow-hidden bg-sandal-100">
            {product.badge ? (
              <span className="absolute left-3 top-3 z-10 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-kumkum-500 shadow-[0_1px_2px_rgb(42_17_19/0.12)] backdrop-blur-sm">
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

        <div className="flex flex-1 flex-col p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="line-clamp-2 font-display text-[16.5px] leading-tight text-clay-800">
                <LocalizedLink
                  href={`/products/${product.handle}`}
                  countryCode={countryCode}
                  className="transition-colors hover:text-kumkum-500"
                >
                  {product.title}
                </LocalizedLink>
              </h3>
              <p className="mt-0.5 truncate text-[12px] text-clay-600">
                {product.collectionTitle ?? ""}
              </p>
            </div>
            <p className="num shrink-0 text-[14.5px] font-semibold text-clay-800">
              {formatMoney(product.pricePaise)}
            </p>
          </div>

          <div className="mt-auto flex items-center justify-between gap-2 pt-3">
            {!product.inStock ? (
              <span className="text-[12px] text-clay-600">Out of stock</span>
            ) : (
              <button
                type="button"
                onClick={add}
                disabled={pending}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-kumkum-500/30 px-3.5 text-[12.5px] font-medium text-kumkum-500 transition-colors hover:bg-kumkum-500 hover:text-white disabled:opacity-50"
              >
                <Plus size={13} strokeWidth={2} />
                Add
              </button>
            )}
            <LocalizedLink
              href={`/products/${product.handle}`}
              countryCode={countryCode}
              className="text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-2 transition-colors hover:text-clay-800"
            >
              View
            </LocalizedLink>
          </div>
        </div>
      </div>
    </article>
  )
}
