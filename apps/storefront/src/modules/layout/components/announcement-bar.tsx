"use client"

import { X } from "lucide-react"
import { useState } from "react"

import { LocalizedLink } from "@modules/design/localized-link"

/**
 * Dismissible announcement strip above the header. The sentence is passed in
 * because it is built from the live promotion on the server; when no offer is
 * active the caller renders nothing rather than a stale promise.
 */
export function AnnouncementBar({
  countryCode,
  text,
  shortText,
}: {
  countryCode: string
  text: string
  shortText: string
}) {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  return (
    <div className="bg-clay-800" data-testid="announcement-bar">
      <div className="container-page relative flex min-h-8 items-center justify-center gap-3 py-1.5 pr-8 text-center">
        <p className="text-[12px] leading-snug text-white/85">
          <span className="hidden sm:inline">{text} </span>
          <span className="sm:hidden">{shortText} </span>
          <LocalizedLink
            href="/shipping"
            countryCode={countryCode}
            className="whitespace-nowrap text-gold-300 underline decoration-gold-300/40 underline-offset-2 hover:text-gold-300/85"
          >
            How we ship
          </LocalizedLink>
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center text-white/60 hover:text-white"
          aria-label="Dismiss announcement"
        >
          <X size={13} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  )
}
