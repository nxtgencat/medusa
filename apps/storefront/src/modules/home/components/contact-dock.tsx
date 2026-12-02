"use client"

import { ArrowRight, MessageCircle, X } from "lucide-react"
import { useEffect, useState } from "react"

import { brand } from "@lib/brand"
import { cn } from "@lib/design/cn"

import { LocalizedLink } from "@modules/design/localized-link"

/**
 * Floating studio contact. It appears once the hero has scrolled out of view,
 * so it never sits on the hero artwork, and it opens the two real ways to reach
 * the studio: WhatsApp and the contact page.
 */
export function ContactDock({ countryCode }: { countryCode: string }) {
  const [open, setOpen] = useState(false)
  // Hidden until the hero leaves the viewport. Without an observer (very old
  // browsers) the dock is simply shown, which is the safe default.
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const hero = document.querySelector('[aria-labelledby="hero-heading"]')
    if (!hero || typeof IntersectionObserver === "undefined") {
      const timer = setTimeout(() => setVisible(true), 0)
      return () => clearTimeout(timer)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setVisible(!entry.isIntersecting)
      },
      { threshold: 0.12 }
    )
    observer.observe(hero)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open])

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-end px-4 pb-[max(16px,env(safe-area-inset-bottom))] transition-[opacity,transform,visibility] duration-300 md:px-6 md:pb-6",
        visible || open ? "visible translate-y-0 opacity-100" : "invisible translate-y-3 opacity-0"
      )}
    >
      <div className="pointer-events-auto flex flex-col items-end gap-3">
        <div
          className={cn(
            "w-[min(calc(100vw-32px),328px)] origin-bottom-right rounded-[14px] border border-hairline-light bg-white shadow-deep transition-[opacity,transform,visibility] duration-200 ease-sanctum",
            open
              ? "visible translate-y-0 scale-100 opacity-100"
              : "invisible translate-y-2 scale-[0.97] opacity-0"
          )}
          aria-hidden={!open}
        >
          <div className="flex items-start justify-between gap-3 border-b border-hairline-light px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <img
                src="/media/brand/mark.png"
                alt=""
                aria-hidden="true"
                className="h-6 w-auto"
              />
              <div>
                <p className="text-[13px] font-semibold leading-tight text-clay-800">
                  Srishti Studio
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-clay-600">
                  <span
                    className="inline-block size-1.5 rounded-full bg-tulsi-700"
                    aria-hidden="true"
                  />
                  {brand.support.responseLine}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid size-7 shrink-0 place-items-center rounded-full text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800"
              aria-label="Close contact"
            >
              <X size={13} strokeWidth={1.9} />
            </button>
          </div>

          <div className="px-4 py-3.5">
            <p className="text-[12.5px] leading-relaxed text-clay-600">
              A question about a piece, a finish, or an order on its way. {brand.support.hours}.
            </p>

            <div className="mt-3 flex flex-col gap-1.5">
              <a
                href={brand.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-inner bg-sandal-50 px-3 py-2.5 text-[12.5px] font-medium text-clay-800 transition-colors hover:bg-sandal-100"
              >
                <span className="flex items-center gap-2">
                  <MessageCircle size={14} strokeWidth={1.8} className="text-kumkum-500" />
                  WhatsApp the studio
                </span>
                <ArrowRight size={12} strokeWidth={2} className="text-clay-600" />
              </a>
              <LocalizedLink
                href="/contact"
                countryCode={countryCode}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-inner px-3 py-2.5 text-[12.5px] font-medium text-clay-600 transition-colors hover:bg-sandal-50 hover:text-clay-800"
              >
                Full contact page
                <ArrowRight size={12} strokeWidth={2} />
              </LocalizedLink>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label={open ? "Close contact panel" : "Contact the studio"}
          aria-hidden={!visible && !open}
          tabIndex={visible || open ? 0 : -1}
          className={cn(
            "group flex h-11 items-center justify-center rounded-full shadow-deep transition-colors md:h-12 md:gap-2.5 md:pl-4 md:pr-5",
            open
              ? "w-11 bg-clay-800 text-white md:w-auto"
              : "w-11 bg-kumkum-500 text-white hover:bg-kumkum-700 md:w-auto"
          )}
        >
          {open ? <X size={17} strokeWidth={2} /> : <MessageCircle size={17} strokeWidth={1.9} />}
          <span className="hidden text-[12.5px] font-semibold md:inline">
            {open ? "Close" : "Contact"}
          </span>
          <span className="sr-only md:hidden">{open ? "Close contact" : "Contact the studio"}</span>
        </button>
      </div>
    </div>
  )
}
