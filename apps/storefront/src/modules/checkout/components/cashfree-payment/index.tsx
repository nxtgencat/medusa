"use client"

import { HttpTypes } from "@medusajs/types"
import { Loader2 } from "lucide-react"
import { useParams, useRouter } from "next/navigation"
import { useState } from "react"

import { clearCompletedCart, syncCashfreePayment } from "@lib/data/cashfree"

import { Button } from "@modules/design/button"

import ErrorMessage from "../error-message"

type CashfreeCheckout = {
  checkout: (options: {
    paymentSessionId: string
    redirectTarget: "_modal" | "_self" | "_top" | "_blank"
  }) => Promise<{
    error?: unknown
    redirect?: boolean
    paymentDetails?: unknown
  }>
}

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => CashfreeCheckout
  }
}

const SDK_URL = "https://sdk.cashfree.com/js/v3/cashfree.js"
const CASHFREE_MODE =
  process.env.NEXT_PUBLIC_CASHFREE_MODE === "production" ? "production" : "sandbox"

// The SDK must be loaded and instantiated once per page, never per click.
let cashfreePromise: Promise<CashfreeCheckout> | null = null

function loadCashfree(): Promise<CashfreeCheckout> {
  if (cashfreePromise) {
    return cashfreePromise
  }

  cashfreePromise = new Promise((resolve, reject) => {
    if (window.Cashfree) {
      resolve(window.Cashfree({ mode: CASHFREE_MODE }))
      return
    }

    const script = document.createElement("script")
    script.src = SDK_URL
    script.async = true
    script.onload = () => {
      if (!window.Cashfree) {
        reject(new Error("Cashfree checkout failed to load"))
        return
      }
      resolve(window.Cashfree({ mode: CASHFREE_MODE }))
    }
    script.onerror = () => reject(new Error("Cashfree checkout failed to load"))
    document.body.appendChild(script)
  })

  return cashfreePromise
}

/**
 * Cashfree's Drop-in. The payment is never judged from the modal's own answer:
 * whatever it returns, the server re-checks the gateway and decides.
 */
const CashfreePaymentButton = ({
  cart,
  notReady,
  "data-testid": dataTestId,
}: {
  cart: HttpTypes.StoreCart
  notReady: boolean
  "data-testid"?: string
}) => {
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const router = useRouter()
  const { countryCode } = useParams<{ countryCode: string }>()

  const sessionData = cart.payment_collection?.payment_sessions?.find(
    (session) => session.status === "pending" || session.status === "pending_authorization"
  )?.data as { payment_session_id?: string } | undefined
  const paymentSessionId = sessionData?.payment_session_id

  const handlePayment = async () => {
    if (!paymentSessionId) {
      setErrorMessage("The payment could not be started. Refresh the page and try again.")
      return
    }

    setSubmitting(true)
    setErrorMessage(null)

    try {
      const cashfree = await loadCashfree()

      const result = await cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_modal",
      })

      // A closed modal is not a failed payment: the debit may still settle.
      if (result.error || result.paymentDetails || result.redirect) {
        const payment = await syncCashfreePayment(cart.id)

        if (payment.state === "paid" && payment.order_id) {
          await clearCompletedCart()
          router.push(`/${countryCode}/order/${payment.order_id}/confirmed`)
          return
        }

        if (payment.state === "paid") {
          router.refresh()
          return
        }

        if (payment.state === "pending") {
          setErrorMessage(
            "Payment is processing. Do not pay again. We will email you the result."
          )
          router.refresh()
          return
        }

        if (payment.state === "failed" || payment.state === "expired") {
          setErrorMessage(
            payment.message ??
              "Payment was not completed. Your cart is saved, so you can try again."
          )
          router.refresh()
          return
        }
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not open the payment window. Check your connection and try again."
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <Button
        disabled={notReady || submitting}
        onClick={handlePayment}
        size="lg"
        data-testid={dataTestId}
      >
        {submitting ? <Loader2 size={15} className="animate-spin" /> : null}
        Pay and place order
      </Button>
      <ErrorMessage error={errorMessage} data-testid="cashfree-payment-error-message" />
    </>
  )
}

export default CashfreePaymentButton
