import { HttpTypes } from "@medusajs/types"

import { brand, formatMoney } from "@lib/brand"
import type { StorePayment } from "@lib/data/cashfree"
import type { StoreOffer } from "@lib/data/offers"

import { CheckoutForm } from "@modules/checkout/components/checkout-form"
import { PromotionCode, type AppliedPromotion } from "@modules/cart/components/promotion-code"
import { LocalizedLink } from "@modules/design/localized-link"

/**
 * The checkout page shell: the template's four-step column on the left and the
 * sticky order summary on the right. Totals come from the cart, never from a
 * client-side recalculation.
 */
export default function CheckoutView({
  cart,
  customer,
  countryCode,
  shippingMethods,
  paymentMethods,
  step,
  payment,
  offer,
}: {
  cart: HttpTypes.StoreCart
  customer: HttpTypes.StoreCustomer | null
  countryCode: string
  shippingMethods: HttpTypes.StoreCartShippingOption[]
  paymentMethods: { id: string }[]
  step: string
  payment: StorePayment
  offer: StoreOffer | null
}) {
  const itemCount = (cart.items ?? []).reduce((total, item) => total + item.quantity, 0)

  return (
    <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-9 py-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] lg:gap-14 lg:py-10">
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-kumkum-500">Secure checkout</p>
            <h1 className="mt-1.5 font-display text-[clamp(24px,3vw,34px)] leading-tight text-clay-800">
              Four short steps.
            </h1>
          </div>
          <p className="num shrink-0 text-[12px] text-clay-600">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </p>
        </div>

        <div className="mt-5">
          <CheckoutForm
            cart={cart}
            customer={customer}
            shippingMethods={shippingMethods}
            paymentMethods={paymentMethods}
            step={step}
            payment={payment}
          />
        </div>
      </div>

      <OrderSummary cart={cart} countryCode={countryCode} offer={offer} />
    </div>
  )
}

function SummaryRow({
  label,
  value,
  muted,
}: {
  label: string
  value: string
  muted?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={muted ? "text-clay-600/80" : "text-clay-600"}>{label}</dt>
      <dd className={muted ? "num text-clay-600/80" : "num text-clay-800"}>{value}</dd>
    </div>
  )
}

function OrderSummary({
  cart,
  countryCode,
  offer,
}: {
  cart: HttpTypes.StoreCart
  countryCode: string
  offer: StoreOffer | null
}) {
  const discount = Math.round((cart.discount_total ?? 0) * 100)
  const shipping = Math.round((cart.shipping_total ?? 0) * 100)
  const total = Math.round((cart.total ?? 0) * 100)
  const subtotal = Math.round((cart.item_subtotal ?? 0) * 100)
  const method = cart.shipping_methods?.[0]
  const promotions = (cart.promotions ?? []).filter(Boolean).map((promotion) => ({
    code: promotion.code ?? null,
    automatic: Boolean((promotion as { is_automatic?: boolean }).is_automatic),
  }))
  // Every manual code that contributed, not just the first: a stacked cart has
  // more than one, and naming one would misreport where the discount came from.
  const manualCodes = promotions
    .filter((promotion) => promotion.code && !promotion.automatic)
    .map((promotion) => promotion.code)

  /*
   * An automatic shipping promotion only appears in `cart.promotions` once its
   * adjustment exists, and a shipping adjustment needs a chosen shipping
   * method. Until then the customer would see a free-delivery promise in the
   * banner and no sign of it in the summary, so it is named from the threshold
   * it is about to meet.
   */
  const qualifiesForFreeDelivery =
    offer?.thresholdPaise != null &&
    subtotal >= offer.thresholdPaise &&
    !promotions.some((promotion) => promotion.code === offer.code)

  const applied = qualifiesForFreeDelivery && offer?.code
    ? [
        ...promotions,
        {
          code: offer.code,
          automatic: true,
          pending: !method,
        } as AppliedPromotion & { pending?: boolean },
      ]
    : promotions

  return (
    <aside className="lg:sticky lg:top-6 lg:h-fit">
      <div className="rounded-[14px] border border-hairline-light bg-white p-5 shadow-lit md:p-6">
        <p className="font-display text-[17px] text-clay-800">Order summary</p>

        <ul className="mt-4 flex flex-col divide-y divide-hairline-light">
          {(cart.items ?? []).map((item) => (
            <li key={item.id} className="flex gap-3 py-3 first:pt-0">
              <div className="w-12 shrink-0 overflow-hidden rounded-[6px] border border-hairline-light bg-sandal-100">
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt=""
                    className="aspect-square h-full w-full object-cover"
                  />
                ) : (
                  <div className="aspect-square" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] text-clay-800">{item.product_title}</p>
                <p className="text-[12px] text-clay-600">×{item.quantity}</p>
              </div>
              <p className="num shrink-0 text-[12.5px] text-clay-800">
                {formatMoney(Math.round((item.total ?? 0) * 100))}
              </p>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-2 border-t border-hairline-light pt-4 text-[13px]">
          <SummaryRow label="Subtotal" value={formatMoney(subtotal)} />
          {discount > 0 ? (
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-kumkum-500">
                Discount{manualCodes.length ? ` (${manualCodes.join(", ")})` : ""}
              </dt>
              <dd className="num text-kumkum-500" data-testid="cart-discount">
                −{formatMoney(discount)}
              </dd>
            </div>
          ) : null}
          <SummaryRow
            label="Delivery"
            value={
              shipping > 0
                ? formatMoney(shipping)
                : method
                  ? "Free"
                  : "At next step"
            }
            muted={shipping === 0 && !method}
          />
        </dl>

        <div className="mt-4 flex items-baseline justify-between border-t border-hairline-light pt-4">
          <span className="font-display text-[16px] text-clay-800">Total</span>
          <span
            className="num font-display text-[26px] leading-none text-clay-800"
            data-testid="cart-total"
          >
            {formatMoney(total)}
          </span>
        </div>
        <p className="mt-1.5 text-[12px] text-clay-600">
          Includes GST. {brand.shipping.promise}.
        </p>

        {method ? (
          <p className="mt-3 rounded-inner bg-sandal-50 px-3 py-2 text-[12px] text-clay-600">
            {method.name} selected
          </p>
        ) : null}

        <PromotionCode applied={applied} />

        <LocalizedLink
          href="/cart"
          countryCode={countryCode}
          className="mt-4 block text-center text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-4 hover:text-clay-800"
        >
          Edit cart
        </LocalizedLink>
      </div>
    </aside>
  )
}
