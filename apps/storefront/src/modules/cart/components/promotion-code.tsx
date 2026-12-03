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
  /**
   * True when the promotion qualifies but its discount is not in the cart yet.
   * A shipping promotion needs a chosen shipping method to produce its
   * adjustment, so before that step the summary must say "at delivery".
   */
  pending?: boolean
}

/**
 * A promotion code field driven by Medusa.
 *
 * Medusa applies two kinds of promotion: ones the customer enters by code, and
 * automatic ones that `computeActions` includes for every eligible cart even
 * when no code is sent. Both are named here, because a discount a customer
 * cannot identify is a discount they cannot trust.
 *
 * Only the manual ones get a remove control. An automatic promotion belongs to
 * the store's pricing rules, not to the cart, so `applyPromotions` cannot
 * remove it — and a button that silently did nothing would be worse than none.
 */
export function PromotionCode({
  applied,
}: {
  applied: AppliedPromotion[]
}) {
  const [value, setValue] = useState("")
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  // One chip per promotion, keyed by its code; a code with no value is skipped.
  const named = applied.filter(
    (promotion): promotion is AppliedPromotion & { code: string } => Boolean(promotion.code)
  )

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
      setMessage({ ok: true, text: `${code} removed.` })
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

      {named.length > 0 ? (
        <ul className="mt-1 flex flex-wrap gap-1.5" data-testid="applied-promotions">
          {named.map((promotion) => (
            <li key={promotion.code}>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border py-0.5 text-[12px]",
                  promotion.automatic
                    ? "border-hairline-light bg-sandal-50 pl-2.5 pr-2.5 text-clay-600"
                    : "border-kumkum-500/30 bg-kumkum-500/5 pl-2.5 pr-1 text-kumkum-500"
                )}
                data-testid="applied-promotion"
              >
                {promotion.code}
                {promotion.automatic ? (
                  <span className="text-[10.5px] uppercase tracking-[0.06em] text-clay-600/70">
                    {promotion.pending ? "at delivery" : "auto"}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => remove(promotion.code)}
                    disabled={pending}
                    aria-label={`Remove promotion ${promotion.code}`}
                    className="grid size-4 place-items-center rounded-full transition-colors hover:bg-kumkum-500/15"
                  >
                    <X size={11} strokeWidth={2} />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {named.some((promotion) => promotion.automatic) ? (
        <p className="mt-2 text-[12px] leading-snug text-clay-600">
          Store promotions apply automatically and cannot be removed.
        </p>
      ) : null}
    </div>
  )
}
