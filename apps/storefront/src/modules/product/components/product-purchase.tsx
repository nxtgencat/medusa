"use client"

import { ChevronRight, Heart, PackageCheck, ShoppingBag } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { brand, formatMoney } from "@lib/brand"
import type { ProductDetail } from "@lib/catalog/detail"

import { addLineItem } from "@modules/cart/actions/mutations"
import { useCart } from "@modules/cart/context/cart-provider"
import { Accordion, AccordionItem } from "@modules/design/accordion"
import { Badge } from "@modules/design/badge"
import { Button } from "@modules/design/button"
import { LocalizedLink } from "@modules/design/localized-link"
import { QuantityStepper } from "@modules/design/quantity-stepper"

/**
 * The purchase panel. Quantity and Add post to the real cart; the accordions
 * carry the store's material, care, shipping and returns copy.
 */
export function ProductPurchase({
  countryCode,
  product,
}: {
  countryCode: string
  product: ProductDetail
}) {
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const { run, setDrawerOpen } = useCart()

  const add = async () => {
    if (!product.variantId || !product.inStock) return
    setBusy(true)
    try {
      await run(() =>
        addLineItem({ variantId: product.variantId!, quantity, countryCode })
      )
      setDrawerOpen(true)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add to cart")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] text-clay-600">
        <LocalizedLink href="/shop" countryCode={countryCode} className="transition-colors hover:text-clay-800">
          Shop
        </LocalizedLink>
        {product.collection ? (
          <>
            <ChevronRight size={11} strokeWidth={1.8} className="text-clay-600/50" />
            <LocalizedLink
              href={`/collections/${product.collection.handle}`}
              countryCode={countryCode}
              className="transition-colors hover:text-clay-800"
            >
              {product.collection.title}
            </LocalizedLink>
          </>
        ) : null}
        <ChevronRight size={11} strokeWidth={1.8} className="text-clay-600/50" />
        <span className="truncate text-clay-800">{product.title}</span>
      </nav>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {product.devaName ? (
            <p lang="hi" className="font-deva text-[13px] text-gold-700">
              {product.devaName}
            </p>
          ) : null}
          <h1 className="mt-1 font-display text-[clamp(26px,3.2vw,38px)] leading-[1.1] text-clay-800">
            {product.title}
          </h1>
          {product.subtitle ? (
            <p className="mt-1 text-[13.5px] text-clay-600">{product.subtitle}</p>
          ) : null}
          <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-clay-600">
            {product.line}
          </p>
        </div>
        <span
          className="grid size-10 shrink-0 place-items-center rounded-full border border-hairline-light text-clay-600"
          aria-hidden="true"
        >
          <Heart size={16} strokeWidth={1.6} />
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="num font-display text-[clamp(24px,2.6vw,30px)] text-clay-800">
          {formatMoney(product.pricePaise)}
        </p>
        <p className="text-[12px] text-clay-600">Inclusive of GST</p>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-3">
        {!product.inStock ? (
          <Badge tone="muted">Out of stock</Badge>
        ) : product.stock <= 3 ? (
          <Badge tone="warning">Only {product.stock} left</Badge>
        ) : (
          <Badge tone="success">In stock</Badge>
        )}
      </div>

      <div className="my-6 h-px bg-hairline-light" />

      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper
          value={quantity}
          onChange={setQuantity}
          max={Math.max(1, product.stock)}
          label={`quantity of ${product.title}`}
          disabled={!product.inStock || busy}
        />
        {!product.inStock ? (
          <Button variant="light-outline" className="flex-1" disabled>
            Sold out
          </Button>
        ) : (
          <Button
            variant="light"
            className="min-w-[190px] flex-1"
            onClick={() => void add()}
            disabled={busy}
            data-testid="add-product-button"
          >
            <ShoppingBag size={15} strokeWidth={1.9} />
            Add to cart
          </Button>
        )}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[12px] text-clay-600">
        <PackageCheck size={13} strokeWidth={1.7} />
        {brand.shipping.promise}. {brand.shipping.note}
      </p>

      <Accordion type="multiple" className="mt-6 border-t border-hairline-light">
        <AccordionItem value="material" trigger="Material and finish">
          <p>{product.materialNotes}</p>
        </AccordionItem>
        <AccordionItem value="care" trigger="Care">
          <p>{product.careNotes}</p>
        </AccordionItem>
        <AccordionItem value="shipping" trigger="Shipping and packaging">
          <p>
            {brand.shipping.note} Dispatched in {brand.shipping.dispatchDays}–3 business days.
            Standard delivery {brand.shipping.standardDays[0]}–
            {brand.shipping.standardDays[1]} days.
          </p>
        </AccordionItem>
        <AccordionItem value="returns" trigger="Returns">
          <p>{brand.returns.note}</p>
        </AccordionItem>
      </Accordion>

      <div className="mt-6 border-t border-hairline-light pt-5">
        <h2 className="font-display text-[17px] text-clay-800">About this piece</h2>
        <p className="mt-2 max-w-[58ch] text-[13.5px] leading-[1.75] text-clay-600">
          {product.story}
        </p>
      </div>
    </div>
  )
}
