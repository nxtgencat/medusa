"use client"

import { ShoppingBag } from "lucide-react"
import { toast } from "sonner"

import { formatMoney } from "@lib/brand"

import { useCart } from "@modules/cart/context/cart-provider"
import { LocalizedLink } from "@modules/design/localized-link"
import { QuantityStepper } from "@modules/design/quantity-stepper"
import { Sheet } from "@modules/design/sheet"

import { removeLineItem, setLineQuantity } from "@modules/cart/actions/mutations"

/**
 * The cart drawer the header icon opens. It reads the one cart snapshot the
 * provider holds, so its lines and the header's badge are always the same
 * read, and a mutation replaces both from a single reply.
 */
export function CartDrawer({ countryCode }: { countryCode: string }) {
  const { snapshot, pending, drawerOpen, setDrawerOpen, freeDeliveryPaise, run } = useCart()

  const lines = snapshot.lines
  // The threshold is the live promotion's, not a constant: the announcement
  // and this bar have to name the same number, or one of them is lying.
  const remaining =
    freeDeliveryPaise === null
      ? 0
      : Math.max(0, freeDeliveryPaise - snapshot.subtotalPaise)
  const progress =
    freeDeliveryPaise === null
      ? 0
      : Math.min(
          100,
          ((freeDeliveryPaise - remaining) / freeDeliveryPaise) * 100
        )

  const change = (lineId: string, quantity: number) => {
    void run(() => setLineQuantity(lineId, quantity)).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Could not update the cart")
    })
  }

  const remove = (lineId: string) => {
    void run(() => removeLineItem(lineId)).catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : "Could not remove the piece")
    })
  }

  return (
    <Sheet
      open={drawerOpen}
      onOpenChange={setDrawerOpen}
      title="Your cart"
      description={lines.length ? `${lines.length} ${lines.length === 1 ? "line" : "lines"}` : "Empty for now"}
      side="right"
    >
      <div data-testid="cart-drawer" className="contents">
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
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-9 items-center rounded-full bg-kumkum-500 px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-kumkum-700"
              >
                Lord Shiva
              </LocalizedLink>
              <LocalizedLink
                href="/shop"
                countryCode={countryCode}
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-9 items-center rounded-full border border-hairline-light px-4 text-[12.5px] font-semibold text-clay-800 transition-colors hover:bg-sandal-50"
              >
                Browse everything
              </LocalizedLink>
            </div>
          </div>
        ) : (
          <div className={pending ? "flex min-h-full flex-col opacity-60" : "flex min-h-full flex-col"}>
            {freeDeliveryPaise !== null ? (
              <div className="border-b border-hairline-light pb-4" data-testid="free-delivery-progress">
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
            ) : null}

            <ul className="flex flex-col divide-y divide-hairline-light">
              {lines.map((line) => (
                <li key={line.id} className="flex gap-3 py-4">
                  <LocalizedLink
                    href={`/products/${line.handle}`}
                    countryCode={countryCode}
                    onClick={() => setDrawerOpen(false)}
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
                      <p className="min-w-0 truncate text-[13.5px] font-medium text-clay-800">
                        {line.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => remove(line.id)}
                        className="shrink-0 text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-2 hover:text-clay-800"
                        data-testid="drawer-line-remove"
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
                        testId="drawer-quantity"
                      />
                      <span
                        className="num text-[13px] text-clay-800"
                        data-testid="drawer-line-quantity"
                      >
                        {line.quantity}
                      </span>
                    </div>
                    <p className="mt-1 num text-[12px] text-clay-600">
                      {formatMoney(line.linePaise)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-auto border-t border-hairline-light pt-5">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] text-clay-600">Subtotal</span>
                <span className="num text-[18px] text-clay-800">
                  {formatMoney(snapshot.subtotalPaise)}
                </span>
              </div>
              <p className="mt-1 text-[12px] text-clay-600">
                Inclusive of GST. Delivery at checkout.
              </p>
              <LocalizedLink
                href="/cart"
                countryCode={countryCode}
                onClick={() => setDrawerOpen(false)}
                className="mt-4 flex h-11 w-full items-center justify-center rounded-full bg-kumkum-500 text-[13.5px] font-semibold text-white transition-colors hover:bg-kumkum-700"
              >
                View cart
              </LocalizedLink>
              <LocalizedLink
                href="/checkout"
                countryCode={countryCode}
                onClick={() => setDrawerOpen(false)}
                className="mt-2 flex h-11 w-full items-center justify-center rounded-full border border-hairline-light text-[13.5px] font-semibold text-clay-800 transition-colors hover:bg-sandal-50"
              >
                Checkout
              </LocalizedLink>
              <LocalizedLink
                href="/shop"
                countryCode={countryCode}
                onClick={() => setDrawerOpen(false)}
                className="mt-4 block text-center text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-4 hover:text-clay-800"
              >
                Continue looking
              </LocalizedLink>
            </div>
          </div>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {drawerOpen ? "Cart drawer open" : ""}
      </span>
    </Sheet>
  )
}
