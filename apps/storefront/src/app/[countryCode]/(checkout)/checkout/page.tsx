import { Metadata } from "next"
import { notFound } from "next/navigation"

import { retrieveCart } from "@lib/data/cart"
import { retrievePaymentState } from "@lib/data/cashfree"
import { retrieveCustomer } from "@lib/data/customer"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { freeShippingOffer } from "@lib/data/offers"
import { listCartPaymentMethods } from "@lib/data/payment"

import CheckoutLayoutView from "@modules/checkout/templates/checkout-view"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ step?: string }>
}

export default async function CheckoutPage(props: Props) {
  const [{ countryCode }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])

  const cart = await retrieveCart()
  if (!cart) notFound()

  const [customer, shippingMethods, paymentMethods, payment, offer] = await Promise.all([
    retrieveCustomer(),
    listCartShippingMethods(cart.id),
    listCartPaymentMethods(cart.region?.id ?? ""),
    retrievePaymentState(cart.id),
    freeShippingOffer(),
  ])

  return (
    <PaymentWrapper cart={cart}>
      <CheckoutLayoutView
        cart={cart}
        customer={customer}
        countryCode={countryCode}
        shippingMethods={shippingMethods ?? []}
        paymentMethods={paymentMethods ?? []}
        step={searchParams.step ?? ""}
        payment={payment}
        offer={offer}
      />
    </PaymentWrapper>
  )
}
