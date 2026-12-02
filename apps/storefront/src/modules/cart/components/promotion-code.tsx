"use client"

import { X } from "lucide-react"
import { useState, useTransition } from "react"

import { Button } from "@modules/design/button"
import { Input } from "@modules/design/field"
import { cn } from "@lib/design/cn"

import { applyCoupon, clearCoupon } from "@modules/cart/actions/cart"

export type AppliedPromotion = {
  code: string | null
  /** True when Medusa applied it without a code being entered. */
  automatic: boolean
}

/**
 * A promotion code field driven by Medusa.
 *
 * Medusa applies two kinds of promotion: ones the customer enters by code, and
 * automatic ones that `computeActions` includes for every eligible cart even
 * when no code is sent. That is why a discount can be present with the field
 * empty, and why the field only ever adds or removes the codes it was given.
 */
export function PromotionCode({
  applied,
}: {
  applied: AppliedPromotion[]
}) {
  const [value, setValue] = useState("")
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const manualCodes = applied.filter((promotion) => promotion.code && !promotion.automatic)

  const apply = () => {
    startTransition(async () => {
      const result = await applyCoupon(value)
      setMessage({ ok: result.ok, text: result.message })
      if (result.ok) setValue("")
    })
  }

  const remove = (code: string) => {
    startTransition(async () => {
      await clearCoupon(code)
      setMessage({ ok: true, text: "Coupon removed." })
    })
  }

  const invalid = message ? !message.ok : undefined

  return (
    <div className="mt-4 border-t border-hairline-light pt-4">
      <label htmlFor="coupon" className="text-[12px] font-medium text-clay-800">
        Promotion code
      </label>

      <div className="mt-2 flex gap-2">
        <Input
          id="coupon"
          value={value}
          onChange={(event) => setValue(event.target.value.toUpperCase())}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              apply()
            }
          }}
          placeholder="Enter code"
          className="h-10 text-[16px] uppercase tracking-[0.03em] md:text-[13px]"
          aria-describedby="coupon-message"
          aria-invalid={invalid}
          data-testid="discount-input"
        />
        <Button
          variant="light-outline"
          size="sm"
          className="h-10 shrink-0 px-4"
          onClick={apply}
          disabled={pending || value.trim() === ""}
          data-testid="discount-apply-button"
        >
          Apply
        </Button>
      </div>

      <p
        id="coupon-message"
        aria-live="polite"
        data-testid="discount-error-message"
        className={cn(
          "mt-2 text-[12px] leading-snug",
          invalid ? "text-kumkum-500" : "text-tulsi-700"
        )}
      >
        {message?.text ?? ""}
      </p>

      {manualCodes.length > 0 ? (
        <ul className="mt-1 flex flex-wrap gap-1.5">
          {manualCodes.map((promotion) => (
            <li key={promotion.code}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-kumkum-500/30 bg-kumkum-500/5 py-0.5 pl-2.5 pr-1 text-[12px] text-kumkum-500">
                {promotion.code}
                <button
                  type="button"
                  onClick={() => remove(promotion.code!)}
                  disabled={pending}
                  aria-label={`Remove promotion ${promotion.code}`}
                  className="grid size-4 place-items-center rounded-full transition-colors hover:bg-kumkum-500/15"
                >
                  <X size={11} strokeWidth={2} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {applied.some((promotion) => promotion.automatic) ? (
        <p className="mt-2 text-[12px] leading-snug text-clay-600">
          A store promotion is applied automatically.
        </p>
      ) : null}
    </div>
  )
}
