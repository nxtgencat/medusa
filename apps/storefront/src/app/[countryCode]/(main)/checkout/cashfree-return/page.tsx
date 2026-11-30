import { syncCashfreePayment, retrievePaymentState } from "@lib/data/cashfree"
import { retrieveCart } from "@lib/data/cart"
import { getCacheTag, removeCartId } from "@lib/data/cookies"
import { Heading, Text } from "@modules/common/components/ui"
import { Metadata } from "next"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Confirming your payment",
}

/**
 * Where Cashfree sends the browser back. The query string is never trusted:
 * the backend asks Cashfree for the real state and completes the cart when
 * the payment landed. A webhook that got there first is fine, both sides are
 * idempotent.
 */
export default async function CashfreeReturnPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const cart = await retrieveCart()

  if (!cart) {
    // Already completed by the webhook: the confirmation page owns the rest.
    return (
      <div className="content-container py-24 text-center">
        <Heading level="h1" className="text-2xl-regular mb-4">
          Payment received
        </Heading>
        <Text className="text-ui-fg-subtle">
          Your order is confirmed. Check your email for the details.
        </Text>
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

  return (
    <div className="content-container py-24 max-w-lg mx-auto text-center">
      <Heading level="h1" className="text-2xl-regular mb-4">
        {current.state === "failed" || current.state === "expired"
          ? "Payment not completed"
          : "Confirming your payment"}
      </Heading>
      <Text className="text-ui-fg-subtle">
        {current.message ??
          "We are confirming your payment with the bank. You can safely close this page; we will email you the result."}
      </Text>
      <div className="mt-8">
        <a
          href={`/${countryCode}/checkout?step=review`}
          className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
        >
          Back to checkout
        </a>
      </div>
    </div>
  )
}
