import { Metadata } from "next"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"

import { retrieveCart } from "@lib/data/cart"
import { retrievePaymentState, syncCashfreePayment } from "@lib/data/cashfree"
import { getCacheTag, removeCartId } from "@lib/data/cookies"

import { NoticePanel } from "@modules/design/states"

export const metadata: Metadata = {
  title: "Confirming your payment",
  robots: { index: false, follow: false },
}

/**
 * Where Cashfree sends the browser back. The query string is never trusted:
 * the backend asks Cashfree for the real state and completes the cart when the
 * payment landed. A webhook that got there first is fine, both sides are
 * idempotent.
 */
export default async function CashfreeReturnPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const cart = await retrieveCart()

  if (!cart) {
    return (
      <div className="bg-sandal-50">
        <NoticePanel
          eyebrow="Payment"
          title="Payment received"
          body="Your order is confirmed. Check your email for the details."
          action={{ label: "Go to the home page", href: `/${countryCode}` }}
        />
      </div>
    )
  }

  const payment = await syncCashfreePayment(cart.id)

  if (payment.state === "paid" && payment.order_id) {
    // The cart is now an order. Clear its cookie and cache exactly as the COD
    // path does, so the header stops showing a cart that no longer exists.
    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag, { expire: 0 })
    await removeCartId()

    redirect(`/${countryCode}/order/${payment.order_id}/confirmed`)
  }

  const current = await retrievePaymentState(cart.id)
  const failed = current.state === "failed" || current.state === "expired"

  return (
    <div className="bg-sandal-50">
      <NoticePanel
        eyebrow="Payment"
        title={failed ? "Payment not completed" : "Confirming your payment"}
        body={
          current.message ??
          "We are confirming your payment with the bank. You can safely close this page; we will email you the result."
        }
        action={{ label: "Back to checkout", href: `/${countryCode}/checkout?step=review` }}
        secondary={{ label: "Go to your orders", href: `/${countryCode}/account/orders` }}
      />
    </div>
  )
}
