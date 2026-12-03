"use client"

import { cn } from "@lib/design/cn"

/** The quantity control shared by the cart drawer, cart page and product page. */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  label = "Quantity",
  compact,
  disabled,
  testId,
}: {
  value: number
  onChange: (next: number) => void
  min?: number
  max?: number
  label?: string
  compact?: boolean
  disabled?: boolean
  /** Base id for the two buttons, so a test can address them individually. */
  testId?: string
}) {
  const button = cn(
    "grid place-items-center text-clay-600 transition-colors duration-150 hover:text-clay-800 disabled:opacity-30",
    compact ? "size-8" : "size-11"
  )

  return (
    <div
      className="inline-flex items-center rounded-full border border-hairline-light bg-white"
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className={button}
        aria-label={`Decrease ${label.toLowerCase()}`}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        data-testid={testId ? `${testId}-decrease` : undefined}
      >
        <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden="true">
          <path d="M3 7h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <span
        className="num min-w-7 text-center text-[13.5px] font-semibold text-clay-800"
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        className={button}
        aria-label={`Increase ${label.toLowerCase()}`}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        data-testid={testId ? `${testId}-increase` : undefined}
      >
        <svg viewBox="0 0 14 14" className="size-3.5" aria-hidden="true">
          <path d="M7 3v8M3 7h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
