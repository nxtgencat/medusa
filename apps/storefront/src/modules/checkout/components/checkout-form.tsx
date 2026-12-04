"use client"

import { HttpTypes } from "@medusajs/types"
import { AlertCircle, Loader2 } from "lucide-react"
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation"
import { useActionState, useState } from "react"

import { initiatePaymentSession } from "@lib/data/cart"
import type { StorePayment } from "@lib/data/cashfree"
import { getPaymentInfo, isCashfree, isStripeLike, paymentDescription } from "@lib/constants"
import { cn } from "@lib/design/cn"

import { Button } from "@modules/design/button"
import { LocalizedLink } from "@modules/design/localized-link"

import { submitAddressStep } from "../actions/address"
import { CheckoutStep } from "./checkout-step"
import { PaymentReview } from "./payment-review"
import { ShippingAddressFields } from "./shipping-address-fields"
import { ShippingOptions } from "./shipping-options"

/**
 * The template's four steps over Medusa's own workflow. Each Medusa mutation
 * fires at the first step whose data is complete; the open step lives in the URL
 * and every guard below is derived from the real cart, never from client memory.
 */
export function CheckoutForm({
  cart,
  customer,
  shippingMethods,
  paymentMethods,
  step,
  payment,
}: {
  cart: HttpTypes.StoreCart
  customer: HttpTypes.StoreCustomer | null
  shippingMethods: HttpTypes.StoreCartShippingOption[]
  paymentMethods: { id: string }[]
  step: string
  payment: StorePayment
}) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const { countryCode } = useParams<{ countryCode: string }>()

  const [message, formAction, isAddressPending] = useActionState(submitAddressStep, null)
  const [paymentError, setPaymentError] = useState<string | null>(null)
  const activeSession = cart.payment_collection?.payment_sessions?.find(
    (session) => session.status === "pending"
  )
  const [selectedPayment, setSelectedPayment] = useState<string>(
    activeSession?.provider_id ?? paymentMethods[0]?.id ?? ""
  )
  const [isStartingSession, setIsStartingSession] = useState(false)

  const addressComplete = Boolean(cart.shipping_address?.address_1 && cart.email)
  const shippingComplete = (cart.shipping_methods?.length ?? 0) > 0
  const paymentReady = Boolean(activeSession) && shippingComplete

  const goTo = (next: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("step", next)
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const choosePayment = async (providerId: string) => {
    setPaymentError(null)
    setSelectedPayment(providerId)
    if (isStripeLike(providerId) || isCashfree(providerId)) {
      setIsStartingSession(true)
      try {
        await initiatePaymentSession(cart, { provider_id: providerId })
      } catch (error) {
        setPaymentError(error instanceof Error ? error.message : "Could not start the payment.")
      } finally {
        setIsStartingSession(false)
      }
    }
  }

  const continueToReview = async () => {
    if (!selectedPayment) {
      setPaymentError("Choose a payment method first.")
      return
    }
    if (!activeSession || activeSession.provider_id !== selectedPayment) {
      setIsStartingSession(true)
      try {
        await initiatePaymentSession(cart, { provider_id: selectedPayment })
      } catch (error) {
        setPaymentError(error instanceof Error ? error.message : "Could not start the payment.")
        return
      } finally {
        setIsStartingSession(false)
      }
    }
    goTo("review")
  }

  return (
    <div className="border-t border-hairline-light">
      <CheckoutStep
        index={1}
        title="Contact"
        summary={addressComplete ? cart.email ?? undefined : undefined}
        open={step === "contact"}
        complete={addressComplete}
        onOpen={() => goTo("contact")}
      >
        <div className="flex flex-col gap-4">
          <p className="text-[13px] leading-relaxed text-clay-600">
            Email and phone are used for dispatch updates only. They are collected with the
            address on the next step, and go to Medusa in one cart update.
          </p>
          <div>
            <Button
              variant="light"
              size="sm"
              onClick={() => goTo("address")}
              data-testid="contact-continue-button"
            >
              Continue to address
            </Button>
          </div>
        </div>
      </CheckoutStep>

      <CheckoutStep
        index={2}
        title="Address and delivery"
        summary={
          cart.shipping_address
            ? `${cart.shipping_address.address_1}, ${cart.shipping_address.city} ${cart.shipping_address.postal_code}`
            : undefined
        }
        open={step === "address" || step === ""}
        complete={addressComplete}
        onOpen={() => goTo("address")}
      >
        <form
          action={formAction}
          data-testid="shipping-address-form"
          className="flex flex-col gap-4"
        >
          <ShippingAddressFields cart={cart} customer={customer} />
          {message ? (
            <p
              role="alert"
              data-testid="address-error-message"
              className="flex items-start gap-2 rounded-inner border border-kumkum-500/30 bg-kumkum-500/5 p-3 text-[12.5px] leading-snug break-words text-kumkum-500"
            >
              <AlertCircle size={14} strokeWidth={1.8} className="mt-0.5 shrink-0" />
              <span className="min-w-0">{message}</span>
            </p>
          ) : null}
          <div>
            <Button
              variant="light"
              type="submit"
              disabled={isAddressPending}
              data-testid="submit-address-button"
            >
              {isAddressPending ? <Loader2 size={15} className="animate-spin" /> : null}
              Continue to delivery
            </Button>
          </div>
        </form>
      </CheckoutStep>

      <CheckoutStep
        index={3}
        title="Delivery"
        summary={shippingComplete ? cart.shipping_methods?.[0]?.name ?? "Selected" : undefined}
        open={step === "delivery"}
        complete={shippingComplete}
        onOpen={() => goTo("delivery")}
      >
        <ShippingOptions
          cart={cart}
          availableShippingMethods={shippingMethods}
          onSaved={() => goTo("payment")}
        />
      </CheckoutStep>

      <CheckoutStep
        index={4}
        title="Payment"
        summary={activeSession ? getPaymentInfo(activeSession.provider_id)?.title : undefined}
        open={step === "payment"}
        complete={false}
        onOpen={() => {
          if (shippingComplete) goTo("payment")
        }}
      >
        <div className="flex flex-col gap-2" data-testid="payment-methods-container">
          {paymentMethods.map((method) => (
            <label
              key={method.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-inner border p-3.5 transition-colors",
                selectedPayment === method.id
                  ? "border-kumkum-500/50 bg-sandal-50"
                  : "border-hairline-light hover:border-clay-800/25"
              )}
            >
              <input
                type="radio"
                name="payment_provider"
                checked={selectedPayment === method.id}
                onChange={() => void choosePayment(method.id)}
                className="mt-1 accent-kumkum-500"
                data-testid="payment-method-radio"
              />
              <span className="min-w-0 text-[13px] leading-snug text-clay-800">
                {getPaymentInfo(method.id)?.title ?? method.id}
                <span className="mt-0.5 block text-[12px] text-clay-600">
                  {paymentDescription(method.id)}
                </span>
              </span>
            </label>
          ))}
        </div>

        {paymentError ? (
          <p
            role="alert"
            className="mt-3 rounded-inner border border-kumkum-500/30 bg-kumkum-500/5 p-2.5 text-[12px] text-kumkum-500"
          >
            {paymentError}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button
            variant="light"
            onClick={() => void continueToReview()}
            disabled={isStartingSession}
            data-testid="submit-payment-button"
          >
            {isStartingSession ? <Loader2 size={15} className="animate-spin" /> : null}
            Continue to review
          </Button>
          <p className="text-[12px] text-clay-600">The gateway opens on the final step.</p>
        </div>
      </CheckoutStep>

      {step === "review" ? (
        <div className="border-b border-hairline-light py-5">
          <PaymentReview cart={cart} ready={paymentReady} payment={payment} />
        </div>
      ) : null}

      <LocalizedLink
        href="/cart"
        countryCode={countryCode ?? "in"}
        className="mt-5 inline-block text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-4 hover:text-clay-800"
      >
        Back to cart
      </LocalizedLink>
    </div>
  )
}
