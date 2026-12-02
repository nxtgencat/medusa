"use client"

import { Drawer } from "vaul"

import { cn } from "@lib/design/cn"

/**
 * The store's sheet: the cart drawer and the mobile filter panel both use it,
 * so the overlay, radius, title and close control exist once.
 */
export function Sheet({
  open,
  onOpenChange,
  children,
  side = "right",
  title,
  description,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
  side?: "right" | "bottom"
  title: string
  description?: string
  className?: string
}) {
  return (
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      direction={side === "right" ? "right" : "bottom"}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-clay-800/40" />
        <Drawer.Content
          className={cn(
            "fixed z-50 flex flex-col border border-hairline-light bg-white text-clay-800 outline-none",
            side === "right"
              ? "inset-y-0 right-0 w-full max-w-[420px] rounded-l-card"
              : "inset-x-0 bottom-0 max-h-[90svh] rounded-t-[18px]",
            className
          )}
        >
          <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6">
            <div>
              <Drawer.Title className="font-display text-[21px] leading-tight text-clay-800">
                {title}
              </Drawer.Title>
              {description ? (
                <Drawer.Description className="mt-1 text-[12.5px] text-clay-600">
                  {description}
                </Drawer.Description>
              ) : null}
            </div>
            <Drawer.Close
              className="grid size-9 shrink-0 place-items-center rounded-full border border-hairline-light text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800"
              aria-label="Close"
            >
              <svg viewBox="0 0 14 14" className="size-3" aria-hidden="true">
                <path
                  d="M2 2l10 10M12 2L2 12"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </Drawer.Close>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-8">
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
