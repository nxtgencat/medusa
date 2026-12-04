"use client"

import { HttpTypes } from "@medusajs/types"
import { AlertCircle, Loader2 } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { setShippingMethod } from "@lib/data/cart"
import { formatMoney } from "@lib/brand"
import { cn } from "@lib/design/cn"

import { Button } from "@modules/design/button"

import { quoteShippingOption } from "../actions/shipping"
import {
  isDeliveryPincode,
  toPriceQuote,
  unserviceableMessage,
  type PriceQuote,
} from "@lib/checkout-shipping"

type Quote = { option: HttpTypes.StoreCartShippingOption; price: PriceQuote }

/**
 * The delivery step. Every option is quoted through Medusa's own calculate
 * endpoint, and the selected option is written to the cart with
 * setShippingMethod. Options without a price stay visible and disabled, with
 * the reason, so a customer is never left with a blank list.
 */
export function ShippingOptions({
  cart,
  availableShippingMethods,
  onSaved,
}: {
  cart: HttpTypes.StoreCart
  availableShippingMethods: HttpTypes.StoreCartShippingOption[]
  onSaved: () => void
}) {
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const postalCode = cart.shipping_address?.postal_code ?? null
  const hasPincode = isDeliveryPincode(postalCode)

  const currentMethodId = cart.shipping_methods?.at(-1)?.shipping_option_id ?? null
  const [selected, setSelected] = useState<string | null>(currentMethodId)

  /**
   * Stable strings so the quote effect never re-runs on a new array identity.
   * The cart's items and the option list are new objects on every render, and
   * depending on them re-quoted forever.
   */
  const methodKey = availableShippingMethods
    .map((method) => method.id)
    .filter(Boolean)
    .join(",")
  const itemKey = (cart.items ?? [])
    .map((item) => `${item.id}:${item.quantity}`)
    .join(",")

  useEffect(() => {
    let cancelled = false

    const methods = availableShippingMethods.filter(
      (method) =>
        (
          method as unknown as {
            service_zone?: { fulfillment_set?: { type?: string } }
          }
        ).service_zone?.fulfillment_set?.type !== "pickup"
    )

    const run = async () => {
      if (!hasPincode || methods.length === 0) {
        setQuotes(methods.map((option) => ({ option, price: toPriceQuote(option) })))
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      const results = await Promise.all(
        methods.map(async (option) => {
          const quoted = await quoteShippingOption(option.id, cart.id)
          return { option: quoted ?? option, price: toPriceQuote(quoted ?? option) }
        })
      )
      if (cancelled) return
      setQuotes(results)

      const firstPriced = results.find((quote) => quote.price.amount !== null)
      setSelected((previous) => previous ?? firstPriced?.option.id ?? null)
      setIsLoading(false)
    }

    void run()
    return () => {
      cancelled = true
    }
    // Keyed on values only: the arrays themselves change identity every render.
    // A rate depends on the destination and on what is in the cart, because the
    // provider prices chargeable weight.
  }, [availableShippingMethods, cart.id, itemKey, hasPincode, methodKey])

  const nothingAvailable = quotes.length > 0 && quotes.every((quote) => quote.price.amount === null)
  const usedFallback = quotes.some((quote) => quote.price.fallback)
  // The carrier's own reason travels on the quote, so the message can say
  // "Delhivery has suspended deliveries to 500081" instead of "not available".
  const unavailableReason =
    quotes.map((quote) => quote.price.reason).find((reason) => Boolean(reason)) ?? null

  const save = async () => {
    if (!selected) {
      setError("Choose a delivery method first.")
      return
    }
    setError(null)
    setIsSaving(true)
    try {
      await setShippingMethod({ cartId: cart.id, shippingMethodId: selected })
      toast("Delivery method saved")
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the delivery method.")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-2" data-testid="delivery-options-container">
        {isLoading ? (
          <p className="flex items-center gap-2 py-3 text-[13px] text-clay-600">
            <Loader2 size={14} className="animate-spin" />
            Checking delivery to {postalCode}…
          </p>
        ) : (
          quotes.map(({ option, price }) => {
            const unavailable = price.amount === null
            const checked = selected === option.id
            return (
              <label
                key={option.id}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-inner border p-3.5 transition-colors",
                  checked ? "border-kumkum-500/50 bg-sandal-50" : "border-hairline-light",
                  unavailable && "cursor-not-allowed opacity-55"
                )}
              >
                <input
                  type="radio"
                  name="delivery_option"
                  checked={checked}
                  disabled={unavailable}
                  onChange={() => setSelected(option.id)}
                  className="accent-kumkum-500"
                  data-testid="delivery-option-radio"
                />
                <span className="flex-1 text-[13px] text-clay-800">
                  {option.name}
                  <span className="mt-0.5 block text-[12px] text-clay-600">
                    {price.estimatedDays
                      ? `Arrives in ${price.estimatedDays} ${
                          price.estimatedDays === 1 ? "day" : "days"
                        }`
                      : (option as unknown as { description?: string }).description ??
                        "Insured delivery"}
                    {price.fallback ? " · estimated" : ""}
                  </span>
                </span>
                <span
                  className="num text-[13px] text-clay-800"
                  data-testid={unavailable ? "delivery-unavailable" : "delivery-estimate"}
                >
                  {unavailable ? "Unavailable" : formatMoney(Math.round((price.amount ?? 0) * 100))}
                </span>
              </label>
            )
          })
        )}
      </div>

      {!hasPincode ? (
        <p className="mt-3 text-[12px] text-clay-600">
          Enter a 6-digit PIN code in the delivery address to see delivery charges.
        </p>
      ) : null}

      {nothingAvailable ? (
        <p
          className="mt-3 flex items-start gap-2 rounded-inner border border-kumkum-500/30 bg-kumkum-500/5 p-3 text-[12px] leading-relaxed text-kumkum-500"
          data-testid="delivery-unserviceable-message"
        >
          <AlertCircle size={14} strokeWidth={1.8} className="mt-0.5 shrink-0" />
          {unserviceableMessage(unavailableReason, postalCode)}
        </p>
      ) : null}

      {usedFallback && !nothingAvailable ? (
        <p
          className="mt-3 text-[12px] leading-relaxed text-clay-600"
          data-testid="delivery-fallback-message"
        >
          Delivery charges for this address are estimated.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          data-testid="delivery-option-error-message"
          className="mt-3 rounded-inner border border-kumkum-500/30 bg-kumkum-500/5 p-2.5 text-[12px] break-words text-kumkum-500"
        >
          {error}
        </p>
      ) : null}

      <Button
        variant="light"
        className="mt-4"
        onClick={() => void save()}
        disabled={isSaving || isLoading || nothingAvailable || !selected}
        data-testid="submit-delivery-option-button"
      >
        {isSaving ? <Loader2 size={15} className="animate-spin" /> : null}
        Continue to payment
      </Button>
    </div>
  )
}
