"use client"

import { HttpTypes } from "@medusajs/types"
import { AlertCircle } from "lucide-react"
import { useParams } from "next/navigation"

import { brand, formatMoney } from "@lib/brand"

import PaymentButton from "@modules/checkout/components/payment-button"

import { PaymentState } from "./payment-state"
import { isCashfree } from "@lib/constants"

/**
 * The review step: what the customer is about to buy, then the one real place
 * order action. The button is the starter's provider-agnostic one, so Cashfree,
 * Stripe, Adyen and cash on delivery all keep their own completion path.
 */
export function PaymentReview({
  cart,
  ready,
}: {
  cart: HttpTypes.StoreCart
  ready: boolean
}) {
  const { countryCode } = useParams<{ countryCode: string }>()
  const session = cart.payment_collection?.payment_sessions?.find(
    (paymentSession) => paymentSession.status === "pending"
  )
  const address = cart.shipping_address
  const method = cart.shipping_methods?.[0]
  const isCod = session?.provider_id === "pp_system_default"

  return (
    <div>
      <h2 className="font-display text-[19px] text-clay-800">Review and place</h2>

      <dl className="mt-4 divide-y divide-hairline-light border-y border-hairline-light text-[12.5px]">
        <Row label="Contact" value={cart.email ?? "—"} />
        <Row
          label="Deliver to"
          value={
            address
              ? `${address.first_name ?? ""} ${address.last_name ?? ""}, ${address.address_1}, ${address.city} ${address.postal_code}`
              : "—"
          }
        />
        <Row
          label="Delivery"
          value={method ? `${method.name}` : "Choose a delivery method"}
        />
        <Row label="Payment" value={isCod ? "Cash on delivery" : "Online payment"} />
      </dl>

      <div className="mt-4 flex items-baseline justify-between border-t border-hairline-light pt-4">
        <span className="font-display text-[16px] text-clay-800">Total</span>
        <span className="num font-display text-[24px] leading-none text-clay-800">
          {formatMoney(Math.round((cart.total ?? 0) * 100))}
        </span>
      </div>
      <p className="mt-1.5 text-[12px] text-clay-600">
        Includes GST. {brand.shipping.promise}.
      </p>

      {!ready ? (
        <p className="mt-4 flex items-start gap-2 rounded-inner border border-gold-500/40 bg-gold-500/10 p-3 text-[12px] leading-snug text-gold-700">
          <AlertCircle size={14} strokeWidth={1.8} className="mt-0.5 shrink-0" />
          Go back and choose a delivery method and payment method before placing the order.
        </p>
      ) : null}

      <div className="mt-5">
        {isCashfree(session?.provider_id) ? (
          <PaymentState cartId={cart.id} countryCode={countryCode ?? "in"} />
        ) : (
          <PaymentButton cart={cart} data-testid="submit-order-button" />
        )}
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="shrink-0 text-clay-600">{label}</dt>
      <dd className="text-right text-clay-800">{value}</dd>
    </div>
  )
}
