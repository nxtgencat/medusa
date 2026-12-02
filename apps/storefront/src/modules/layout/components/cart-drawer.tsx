"use client"

import { ShoppingBag } from "lucide-react"
import { useEffect, useState, useTransition } from "react"

import { brand, formatMoney } from "@lib/brand"
import type { DrawerCart } from "@lib/data/drawer-cart"

import { notifyCartUpdated } from "@modules/layout/hooks/use-cart-count"
import { LocalizedLink } from "@modules/design/localized-link"
import { QuantityStepper } from "@modules/design/quantity-stepper"
import { Sheet } from "@modules/design/sheet"

import { removeDrawerLine, setDrawerLineQuantity } from "../actions/cart-drawer"

/**
 * The cart drawer the header icon opens. It reads the same server cart the
 * page does, so there is no second source of truth; mutations call the cart
 * server actions and revalidate.
 */
export function CartDrawer({
  countryCode,
  cart,
}: {
  countryCode: string
  cart: DrawerCart | null
}) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const handler = () => setOpen(true)
    window.addEventListener("srishti:open-cart", handler)
    return () => window.removeEventListener("srishti:open-cart", handler)
  }, [])

  const lines = cart?.lines ?? []
  const remaining = Math.max(0, brand.shipping.freeThresholdPaise - (cart?.subtotalPaise ?? 0))
  const progress = Math.min(
    100,
    ((brand.shipping.freeThresholdPaise - remaining) / brand.shipping.freeThresholdPaise) * 100
  )

  const change = (lineId: string, quantity: number) => {
    startTransition(async () => {
      await setDrawerLineQuantity(lineId, quantity)
      notifyCartUpdated()
    })
  }

  const remove = (lineId: string) => {
    startTransition(async () => {
      await removeDrawerLine(lineId)
      notifyCartUpdated()
    })
  }

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title="Your cart"
      description={lines.length ? `${lines.length} ${lines.length === 1 ? "line" : "lines"}` : "Empty for now"}
      side="right"
    >
      {lines.length === 0 ? (
        <div className="flex flex-col items-start gap-5 py-6">
          <ShoppingBag size={26} strokeWidth={1.5} className="text-kumkum-500" />
          <p className="text-[14px] leading-relaxed text-clay-600">
            Nothing here yet. Begin with a sculpture for the mandir.
          </p>
          <div className="flex flex-col gap-2">
            <LocalizedLink
              href="/collections/lord-shiva"
              countryCode={countryCode}
              onClick={() => setOpen(false)}
              className="inline-flex h-9 items-center rounded-full bg-kumkum-500 px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-kumkum-700"
            >
              Lord Shiva
            </LocalizedLink>
            <LocalizedLink
              href="/shop"
              countryCode={countryCode}
              onClick={() => setOpen(false)}
              className="inline-flex h-9 items-center rounded-full border border-hairline-light px-4 text-[12.5px] font-semibold text-clay-800 transition-colors hover:bg-sandal-50"
            >
              Browse everything
            </LocalizedLink>
          </div>
        </div>
      ) : (
        <div className={pending ? "flex min-h-full flex-col opacity-60" : "flex min-h-full flex-col"}>
          <div className="border-b border-hairline-light pb-4">
            <div className="flex items-center justify-between text-[12px] text-clay-600">
              <span>
                {remaining === 0
                  ? "Free delivery unlocked"
                  : `${formatMoney(remaining)} to free delivery`}
              </span>
              <span className="num">{Math.round(progress)}%</span>
            </div>
            <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-sandal-200">
              <div
                className="h-full rounded-full bg-kumkum-500 transition-[inline-size] duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <ul className="flex flex-col divide-y divide-hairline-light">
            {lines.map((line) => (
              <li key={line.id} className="flex gap-3 py-4">
                <LocalizedLink
                  href={`/products/${line.handle}`}
                  countryCode={countryCode}
                  onClick={() => setOpen(false)}
                  className="w-[68px] shrink-0 overflow-hidden rounded-inner border border-hairline-light bg-sandal-100"
                >
                  {line.image ? (
                    <img
                      src={line.image}
                      alt=""
                      className="aspect-square h-full w-full object-cover"
                    />
                  ) : (
                    <div className="aspect-square" />
                  )}
                </LocalizedLink>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium text-clay-800">
                        {line.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(line.id)}
                      className="shrink-0 text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-2 hover:text-clay-800"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <QuantityStepper
                      compact
                      value={line.quantity}
                      onChange={(quantity) => change(line.id, quantity)}
                      label={`quantity of ${line.title}`}
                      disabled={pending}
                    />
                    <span className="num text-[13px] text-clay-800">
                      {formatMoney(line.linePaise)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-auto border-t border-hairline-light pt-5">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-clay-600">Subtotal</span>
              <span className="num text-[18px] text-clay-800">
                {formatMoney(cart?.subtotalPaise ?? 0)}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-clay-600">
              Inclusive of GST. Delivery at checkout.
            </p>
            <LocalizedLink
              href="/cart"
              countryCode={countryCode}
              onClick={() => setOpen(false)}
              className="mt-4 flex h-11 w-full items-center justify-center rounded-full bg-kumkum-500 text-[13.5px] font-semibold text-white transition-colors hover:bg-kumkum-700"
            >
              View cart
            </LocalizedLink>
            <LocalizedLink
              href="/checkout"
              countryCode={countryCode}
              onClick={() => setOpen(false)}
              className="mt-2 flex h-11 w-full items-center justify-center rounded-full border border-hairline-light text-[13.5px] font-semibold text-clay-800 transition-colors hover:bg-sandal-50"
            >
              Checkout
            </LocalizedLink>
            <LocalizedLink
              href="/shop"
              countryCode={countryCode}
              onClick={() => setOpen(false)}
              className="mt-4 block text-center text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-4 hover:text-clay-800"
            >
              Continue looking
            </LocalizedLink>
          </div>
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {open ? "Cart drawer open" : ""}
      </span>
    </Sheet>
  )
}
