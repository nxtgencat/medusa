import { Metadata } from "next"
import { ArrowLeft } from "lucide-react"

import { cartView } from "@lib/data/cart-view"

import { CartBody } from "@modules/cart/templates/cart-body"
import { LocalizedLink } from "@modules/design/localized-link"

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review the pieces in your cart before checkout.",
  robots: { index: false, follow: true },
}

export default async function CartPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const cart = await cartView()

  return (
    <div className="border-b border-hairline-light bg-white">
      <div className="container-page py-8 md:py-10" data-testid="cart-container">
        <LocalizedLink
          href="/shop"
          countryCode={countryCode}
          className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-clay-600 transition-colors hover:text-clay-800"
        >
          <ArrowLeft size={13} strokeWidth={1.9} />
          Continue shopping
        </LocalizedLink>
        <p className="text-[12px] font-medium text-kumkum-500">Your cart</p>
        <h1 className="mt-2 font-display text-[clamp(30px,4vw,44px)] leading-tight text-clay-800">
          Before you light it.
        </h1>
        <div className="mt-8">
          <CartBody countryCode={countryCode} cart={cart} />
        </div>
      </div>
    </div>
  )
}
