"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

import { retrievePaymentState, syncCashfreePayment, type StorePayment } from "@lib/data/cashfree"
import { cn } from "@lib/design/cn"

import { Button } from "@modules/design/button"

type PaymentStateProps = {
  cartId: string
  countryCode: string
  initial?: StorePayment
  onPaid?: (orderId?: string) => void
}

const POLL_INTERVAL_MS = 4000
const MAX_POLLS = 6

/**
 * Renders the one message and one action that fit the current payment state.
 * A pending payment is never offered a second pay button, and polling stops
 * after a bounded number of checks; the webhook and email own the rest.
 */
export function PaymentState({ cartId, countryCode, initial, onPaid }: PaymentStateProps) {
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

  useEffect(() => {
    if (payment?.state !== "pending" || pollCount >= MAX_POLLS) return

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

  if (!payment || payment.state === "none") return null

  if (payment.state === "paid") {
    return (
      <StatePanel tone="success" title="Payment received">
        <p className="text-[13px] text-clay-600">Your order is confirmed.</p>
        {orderHref ? (
          <Button size="lg" onClick={() => router.push(orderHref)}>
            View order
          </Button>
        ) : null}
      </StatePanel>
    )
  }

  if (payment.state === "pending") {
    return (
      <StatePanel tone="info" title="Payment is processing">
        <p className="text-[13px] text-clay-600">
          {payment.message ??
            "Your payment is being confirmed. Do not pay again. We will email you the result."}
        </p>
        <Button
          variant="light-outline"
          onClick={handleCheck}
          data-testid="check-payment-status-button"
        >
          {checking ? "Checking…" : "Check status"}
        </Button>
      </StatePanel>
    )
  }

  if (payment.state === "failed") {
    return (
      <StatePanel tone="error" title="Payment did not go through">
        <p className="text-[13px] text-clay-600">
          {payment.message ??
            "The payment did not go through. Your cart is saved, so you can try again."}
        </p>
      </StatePanel>
    )
  }

  if (payment.state === "dropped") {
    return (
      <StatePanel tone="warning" title="Payment was not completed">
        <p className="text-[13px] text-clay-600">
          Your cart is saved. Resume the payment when you are ready.
        </p>
      </StatePanel>
    )
  }

  return (
    <StatePanel tone="warning" title="Payment session expired">
      <p className="text-[13px] text-clay-600">
        Start the payment again to place your order.
      </p>
    </StatePanel>
  )
}

const tones = {
  success: "border-tulsi-700/30 bg-tulsi-700/[0.08]",
  info: "border-hairline-light bg-sandal-50",
  warning: "border-gold-500/40 bg-gold-500/10",
  error: "border-kumkum-500/30 bg-kumkum-500/5",
} as const

function StatePanel({
  tone,
  title,
  children,
}: {
  tone: keyof typeof tones
  title: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn("mb-6 flex flex-col gap-3 rounded-inner border p-5", tones[tone])}
      role="status"
      data-testid="payment-state"
    >
      <p className="text-[13px] font-semibold text-clay-800">{title}</p>
      {children}
    </div>
  )
}

export default PaymentState
