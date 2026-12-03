"use client"

import { ArrowRight, Trash2 } from "lucide-react"
import { useTransition } from "react"
import { toast } from "sonner"

import { brand, formatMoney } from "@lib/brand"
import type { CartViewData } from "@lib/data/cart-view"
import { freeDeliveryProgress } from "@lib/catalog/cart-progress"
import { LocalizedLink } from "@modules/design/localized-link"
import { useCart } from "@modules/cart/context/cart-provider"
import { QuantityStepper } from "@modules/design/quantity-stepper"
import { EmptyState } from "@modules/design/states"

import { removeLineItem, setLineQuantity } from "../actions/mutations"

/**
 * The cart page body: lines, free-delivery progress and the order summary.
 * A promotion code is entered at checkout, which is where the customer is
 * reviewing what they will actually be charged; the summary here still shows
 * any discount Medusa has already applied, automatic or entered earlier.
 */
export function CartBody({ countryCode, cart }: { countryCode: string; cart: CartViewData | null }) {
  const [pending, startTransition] = useTransition()
  const { run, freeDeliveryPaise } = useCart()

  if (!cart || cart.lines.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        body="Begin with a sculpture for the mandir. Every order ships insured in shock-proof foam."
        action={{ label: "Browse the catalogue", href: `/${countryCode}/shop` }}
        secondary={{ label: "Lord Shiva", href: `/${countryCode}/collections/lord-shiva` }}
      />
    )
  }

  // No active offer means no progress bar: a bar that counts toward a promise
  // the store is not making is worse than no bar.
  const progress =
    freeDeliveryPaise === null
      ? null
      : freeDeliveryProgress(cart.subtotalPaise, freeDeliveryPaise)

  const updateQuantity = (lineId: string, quantity: number) => {
    startTransition(async () => {
      try {
        await run(() => setLineQuantity(lineId, quantity))
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not update the line")
      }
    })
  }

  const remove = (lineId: string, _title: string) => {
    startTransition(async () => {
      try {
        await run(() => removeLineItem(lineId))
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not remove the line")
      }
    })
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,0.9fr)] lg:gap-14">
      <div className={pending ? "opacity-70 transition-opacity" : undefined}>
        {progress ? (
          <div
            className="rounded-ctl border border-hairline-light bg-white p-4"
            data-testid="free-delivery-progress"
          >
            <div className="flex items-center justify-between text-[12.5px] text-clay-600">
              <span>
                {progress.unlocked
                  ? "Free standard delivery unlocked"
                  : `Add ${formatMoney(progress.remaining)} for free delivery`}
              </span>
              <span className="num">{Math.round(progress.progress)}%</span>
            </div>
            <div
              className="mt-2.5 h-1 overflow-hidden rounded-full bg-sandal-200"
              role="progressbar"
              aria-valuenow={Math.round(progress.progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progress to free delivery"
            >
              <div
                className="h-full rounded-full bg-kumkum-500 transition-[inline-size] duration-500 ease-out"
                style={{ width: `${progress.progress}%` }}
              />
            </div>
          </div>
        ) : null}

        <ul className="mt-2 divide-y divide-hairline-light" data-testid="cart-lines">
          {cart.lines.map((line) => (
            <li key={line.id} className="flex gap-4 py-5" data-testid="product-row">
              <LocalizedLink
                href={`/products/${line.handle}`}
                countryCode={countryCode}
                className="w-[76px] shrink-0 overflow-hidden rounded-inner border border-hairline-light bg-sandal-100 md:w-[88px]"
              >
                {line.image ? (
                  <img
                    src={line.image}
                    alt={line.title}
                    className="aspect-square h-full w-full object-cover"
                  />
                ) : (
                  <div className="aspect-square" />
                )}
              </LocalizedLink>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-[16px] text-clay-800">
                      <LocalizedLink
                        href={`/products/${line.handle}`}
                        countryCode={countryCode}
                        className="transition-colors hover:text-kumkum-500"
                      >
                        {line.title}
                      </LocalizedLink>
                    </h3>
                    {line.variantLabel && line.variantLabel !== "Sculpture" ? (
                      <p className="mt-0.5 text-[12px] text-clay-600">{line.variantLabel}</p>
                    ) : null}
                    {!line.available ? (
                      <p className="mt-1 text-[12px] text-kumkum-500">
                        This piece is no longer available. Remove it to continue.
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(line.id, line.title)}
                    className="grid size-8 shrink-0 place-items-center rounded-full text-clay-600 transition-colors hover:text-clay-800"
                    aria-label={`Remove ${line.title} from cart`}
                    data-testid="product-delete-button"
                  >
                    <Trash2 size={14} strokeWidth={1.7} />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <QuantityStepper
                    compact
                    value={line.quantity}
                    onChange={(quantity) => updateQuantity(line.id, quantity)}
                    label={`quantity of ${line.title}`}
                    disabled={pending}
                  />
                  <div className="text-right">
                    <p className="num text-[14px] text-clay-800" data-testid="line-total">
                      {formatMoney(line.unitPaise * line.quantity)}
                    </p>
                    {line.quantity > 1 ? (
                      <p className="num text-[12px] text-clay-600">
                        {formatMoney(line.unitPaise)} each
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <aside className="lg:sticky lg:top-28 lg:h-fit">
        <div className="rounded-[14px] border border-hairline-light bg-white p-6 shadow-lit md:p-7">
          <p className="font-display text-[18px] text-clay-800">Order summary</p>
          <dl className="mt-5 space-y-2.5 text-[13.5px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-clay-600">
                Subtotal ({cart.itemCount} {cart.itemCount === 1 ? "piece" : "pieces"})
              </dt>
              <dd className="num text-clay-800" data-testid="cart-subtotal">
                {formatMoney(cart.subtotalPaise)}
              </dd>
            </div>
            {cart.discountPaise > 0 ? (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-kumkum-500">
                  Discount
                  {cart.couponCode ? ` (${cart.couponCode})` : ""}
                </dt>
                <dd className="num text-kumkum-500" data-testid="cart-discount">
                  −{formatMoney(cart.discountPaise)}
                </dd>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-clay-600/80">Delivery</dt>
              <dd className="num text-clay-600/80">
                {cart.shippingPaise > 0
                  ? formatMoney(cart.shippingPaise)
                  : cart.lines.length > 0
                    ? "At checkout"
                    : "—"}
              </dd>
            </div>
          </dl>

          <div className="mt-5 border-t border-hairline-light pt-4">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-[16px] text-clay-800">Total</span>
              <span
                className="num font-display text-[26px] leading-none text-clay-800"
                data-testid="cart-total"
              >
                {formatMoney(cart.totalPaise)}
              </span>
            </div>
            <p className="mt-1.5 text-[12px] text-clay-600">
              Includes {formatMoney(cart.taxPaise)} GST. Delivery and promotion codes are
              handled at checkout.
            </p>
          </div>

          <LocalizedLink
            href="/checkout"
            countryCode={countryCode}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-kumkum-500 text-[14px] font-semibold text-white transition-colors hover:bg-kumkum-700"
            data-testid="checkout-button"
          >
            Checkout
            <ArrowRight size={15} strokeWidth={2} />
          </LocalizedLink>
          <LocalizedLink
            href="/shop"
            countryCode={countryCode}
            className="mt-3 block text-center text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-4 hover:text-clay-800"
          >
            Continue looking
          </LocalizedLink>
        </div>
        <p className="mt-3 text-center text-[12px] text-clay-600">
          {brand.shipping.promise}. {brand.shipping.note}
        </p>
      </aside>
    </div>
  )
}
