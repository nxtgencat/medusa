"use client"

import { useEffect, useRef, useState } from "react"

/**
 * One flame, once, on the order confirmation. CSS-driven rather than a canvas so
 * it survives a blocked main thread; reduced motion lands on the finished state
 * immediately.
 */
export function DiyaMoment({ onDone }: { onDone?: () => void }) {
  const doneRef = useRef(false)
  const [lit, setLit] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const timer = setTimeout(
      () => {
        setLit(true)
        if (!doneRef.current) {
          doneRef.current = true
          onDone?.()
        }
      },
      reduced ? 0 : 900
    )
    return () => clearTimeout(timer)
  }, [onDone])

  return (
    <div className="relative flex flex-col items-center">
      <div className="relative size-32 md:size-36" aria-hidden="true">
        <div
          className={`absolute inset-0 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-kumkum-500)_22%,transparent),transparent_70%)] blur-lg transition-opacity duration-700 ${
            lit ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          className={`absolute inset-6 rounded-full border border-gold-500/40 transition-opacity duration-700 ${
            lit ? "opacity-100" : "opacity-0"
          }`}
        />
        <svg viewBox="0 0 120 120" className="relative h-full w-full">
          <ellipse cx="60" cy="92" rx="34" ry="6" fill="var(--color-clay-800)" opacity="0.12" />
          <path
            d="M26 76c0 10 14 17 34 17s34-7 34-17c0-8-16-12-34-12S26 68 26 76Z"
            fill="var(--color-sandal-200)"
            stroke="var(--color-gold-500)"
            strokeWidth="1"
          />
          <path
            d="M86 70c8-1 12-3 12-6 0-4-6-6-13-7"
            stroke="var(--color-gold-500)"
            strokeWidth="1"
            fill="none"
          />
          <g
            className={`origin-bottom transition-all duration-500 ${
              lit ? "scale-y-100 opacity-100" : "scale-y-50 opacity-0"
            }`}
            style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
          >
            <path
              d="M60 40c-6 10-9 15-9 21a9 9 0 0 0 18 0c0-6-3-11-9-21Z"
              fill="var(--color-saffron-500)"
            />
            <path
              d="M60 50c-3 5-4.5 7.5-4.5 10.5a4.5 4.5 0 0 0 9 0c0-3-1.5-5.5-4.5-10.5Z"
              fill="var(--color-gold-300)"
              opacity="0.9"
            />
          </g>
        </svg>
      </div>
    </div>
  )
}
