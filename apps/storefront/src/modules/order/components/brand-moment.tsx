"use client"

import { useEffect, useState } from "react"

/**
 * The moment between placing an order and reading the confirmation.
 *
 * It is the store's own logo, held briefly while the order settles, rather than
 * an illustration: a decorative drawing here read as a stray graphic on a page
 * whose only job is to say the order exists. Reduced motion skips the hold.
 */
export function BrandMoment({ onDone }: { onDone?: () => void }) {
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const timer = setTimeout(
      () => {
        setSettled(true)
        onDone?.()
      },
      reduced ? 0 : 700
    )
    return () => clearTimeout(timer)
  }, [onDone])

  return (
    <div
      className="flex flex-col items-center"
      data-testid="brand-moment"
      aria-hidden="true"
    >
      <img
        src="/media/brand/wordmark.png"
        alt=""
        width={280}
        height={96}
        className={`h-12 w-auto transition-opacity duration-500 md:h-14 ${
          settled ? "opacity-100" : "opacity-70"
        }`}
      />
      <span
        className={`mt-5 h-px bg-gold-500/50 transition-all duration-500 ease-out ${
          settled ? "w-24 opacity-100" : "w-8 opacity-40"
        }`}
      />
    </div>
  )
}
