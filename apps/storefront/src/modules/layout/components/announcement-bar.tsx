"use client"

import { X } from "lucide-react"
import { useState } from "react"

import { brand } from "@lib/brand"

import { LocalizedLink } from "@modules/design/localized-link"

/** Dismissible announcement strip above the header. */
export function AnnouncementBar({ countryCode }: { countryCode: string }) {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  return (
    <div className="bg-clay-800">
      <div className="container-page relative flex min-h-8 items-center justify-center gap-3 py-1.5 pr-8 text-center">
        <p className="text-[12px] leading-snug text-white/85">
          <span className="hidden sm:inline">{brand.announcement.text} </span>
          <span className="sm:hidden">Free delivery over ₹12,000. </span>
          <LocalizedLink
            href={brand.announcement.linkHref}
            countryCode={countryCode}
            className="whitespace-nowrap text-gold-300 underline decoration-gold-300/40 underline-offset-2 hover:text-gold-300/85"
          >
            {brand.announcement.linkLabel}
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
