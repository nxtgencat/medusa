"use client"

import { Button, Text } from "@modules/common/components/ui"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { retrievePaymentState, syncCashfreePayment, StorePayment } from "@lib/data/cashfree"

type PaymentStateProps = {
  cartId: string
  countryCode: string
  initial?: StorePayment
  /** Called after a state change so the checkout can refresh its cart. */
  onPaid?: (orderId?: string) => void
}

const POLL_INTERVAL_MS = 4000
const MAX_POLLS = 6

/**
 * Renders the one message and one action that fit the current payment state.
 * A pending payment is never offered a second pay button, and polling stops
 * after a bounded number of checks; the webhook and email own the rest.
 */
export default function PaymentState({
  cartId,
  countryCode,
  initial,
  onPaid,
}: PaymentStateProps) {
  const [payment, setPayment] = useState<StorePayment | null>(initial ?? null)
  const [pollCount, setPollCount] = useState(0)
  const [checking, setChecking] = useState(false)
  const router = useRouter()
  const paidRef = useRef(false)

  const orderHref = payment?.order_id
    ? `/${countryCode}/order/${payment.order_id}/confirmed`
    : null

  useEffect(() => {
    if (payment?.state === "paid" && payment.order_id && !paidRef.current) {
      paidRef.current = true
      onPaid?.(payment.order_id)
      router.push(`/${countryCode}/order/${payment.order_id}/confirmed`)
    }
  }, [payment, countryCode, onPaid, router])

  // Bounded re-checks while a payment is settling. Stops on its own.
  useEffect(() => {
    if (payment?.state !== "pending" || pollCount >= MAX_POLLS) {
      return
    }

    const timer = setTimeout(async () => {
      const next = await retrievePaymentState(cartId)
      setPayment(next)
      setPollCount((count) => count + 1)
    }, POLL_INTERVAL_MS)

    return () => clearTimeout(timer)
  }, [payment?.state, pollCount, cartId])

  const handleCheck = async () => {
    setChecking(true)
    try {
      const next = await syncCashfreePayment(cartId)
      setPayment(next)
      setPollCount(0)
    } finally {
      setChecking(false)
    }
  }

  if (!payment || payment.state === "none") {
    return null
  }

  if (payment.state === "paid") {
    return (
      <StatePanel tone="success" title="Payment received">
        <Text className="txt-medium text-ui-fg-subtle">
          Your order is confirmed.
        </Text>
        {orderHref && (
          <Button size="large" onClick={() => router.push(orderHref)}>
            View order
          </Button>
        )}
      </StatePanel>
    )
  }

  if (payment.state === "pending") {
    return (
      <StatePanel tone="info" title="Payment is processing">
        <Text className="txt-medium text-ui-fg-subtle">
          {payment.message ??
            "Your payment is being confirmed. Do not pay again. We will email you the result."}
        </Text>
        <Button
          variant="secondary"
          onClick={handleCheck}
          isLoading={checking}
          data-testid="check-payment-status-button"
        >
          Check status
        </Button>
      </StatePanel>
    )
  }

  if (payment.state === "failed") {
    return (
      <StatePanel tone="error" title="Payment did not go through">
        <Text className="txt-medium text-ui-fg-subtle">
          {payment.message ??
            "The payment did not go through. Your cart is saved, so you can try again."}
        </Text>
      </StatePanel>
    )
  }

  if (payment.state === "dropped") {
    return (
      <StatePanel tone="warning" title="Payment was not completed">
        <Text className="txt-medium text-ui-fg-subtle">
          Your cart is saved. Resume the payment when you are ready.
        </Text>
      </StatePanel>
    )
  }

  return (
    <StatePanel tone="warning" title="Payment session expired">
      <Text className="txt-medium text-ui-fg-subtle">
        Start the payment again to place your order.
      </Text>
    </StatePanel>
  )
}

function StatePanel({
  tone,
  title,
  children,
}: {
  tone: "success" | "info" | "warning" | "error"
  title: string
  children: React.ReactNode
}) {
  const toneClasses: Record<typeof tone, string> = {
    success: "border-ui-tag-green-border bg-ui-tag-green-bg",
    info: "border-ui-border-base bg-ui-bg-subtle",
    warning: "border-ui-tag-orange-border bg-ui-tag-orange-bg",
    error: "border-ui-tag-red-border bg-ui-tag-red-bg",
  }

  return (
    <div
      className={`flex flex-col gap-y-3 border rounded-rounded p-6 mb-6 ${toneClasses[tone]}`}
      role="status"
      data-testid="payment-state"
    >
      <Text className="txt-medium-plus text-ui-fg-base">{title}</Text>
      {children}
    </div>
  )
}
