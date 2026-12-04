"use client"

import { Check } from "lucide-react"

import { cn } from "@lib/design/cn"

/**
 * One collapsible checkout step. The open step is decided by the URL's `step`
 * param, so refresh, back and deep links land on the same step.
 */
export function CheckoutStep({
  index,
  title,
  summary,
  open,
  complete,
  onOpen,
  children,
}: {
  index: number
  title: string
  summary?: string
  open: boolean
  complete: boolean
  onOpen: () => void
  children: React.ReactNode
}) {
  return (
    <section className="border-b border-hairline-light">
      <h2>
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={open}
          className="flex w-full items-center gap-4 py-5 text-left"
        >
          <span
            className={cn(
              "num grid size-7 shrink-0 place-items-center rounded-full border text-[12px]",
              complete
                ? "border-tulsi-700/50 bg-tulsi-700/10 text-tulsi-700"
                : open
                  ? "border-clay-800 bg-clay-800 text-sandal-50"
                  : "border-hairline-light text-clay-600"
            )}
            aria-hidden="true"
          >
            {complete && !open ? <Check size={12} strokeWidth={2.2} /> : index}
          </span>
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "font-display text-[19px]",
                open ? "text-clay-800" : "text-clay-800/80"
              )}
            >
              {title}
            </span>
            {!open && summary ? (
              <span className="mt-0.5 block truncate text-[12px] text-clay-600">
                {summary}
              </span>
            ) : null}
          </span>
          <span className="shrink-0 whitespace-nowrap text-[12px] text-gold-700">
            {open ? "Editing" : complete ? "Change" : ""}
          </span>
        </button>
      </h2>
      {open ? <div className="min-w-0 pb-7 pl-0 small:pl-11">{children}</div> : null}
    </section>
  )
}
