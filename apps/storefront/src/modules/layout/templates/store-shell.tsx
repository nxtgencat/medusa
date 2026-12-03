"use client"

import { useEffect, useState } from "react"

import type { CartSnapshot } from "@lib/cart/types"

import { refreshCartSnapshot } from "@modules/cart/actions/mutations"
import { CartProvider, useCart } from "@modules/cart/context/cart-provider"
import { AnnouncementBar } from "@modules/layout/components/announcement-bar"
import { CartDrawer } from "@modules/layout/components/cart-drawer"
import { Header } from "@modules/layout/components/header"
import { SearchModal } from "@modules/layout/components/search-modal"

/**
 * The store shell, and the one owner of the cart on the client.
 *
 * It wraps the header, the drawer, the page and the footer, because the page
 * itself contains Add buttons: a provider that only wrapped the header would
 * leave every product card outside it. The server renders the first snapshot;
 * the provider is keyed on it, so a navigation that returns a different cart
 * remounts the provider with the new truth instead of keeping a stale count.
 *
 * `children` are server-rendered and passed through, so wrapping them in a
 * client component does not turn the page into a client tree.
 */
export function StoreShell({
  countryCode,
  initial,
  megaPanel,
  children,
}: {
  countryCode: string
  initial: CartSnapshot
  megaPanel?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <CartProvider initial={initial} key={`${initial.id ?? "empty"}-${initial.count}`}>
      <AnnouncementBar countryCode={countryCode} />
      <Header countryCode={countryCode} megaPanel={megaPanel} />
      <CartDrawer countryCode={countryCode} />
      <SearchModal countryCode={countryCode} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <ServerSnapshotSync />
    </CartProvider>
  )
}

/**
 * A soft refresh, not the source of truth: when the browser regains focus the
 * snapshot is re-read, so a cart changed in another tab is picked up. A failed
 * refresh leaves the last good snapshot alone.
 */
function ServerSnapshotSync() {
  const { replace, pending } = useCart()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const onFocus = () => setTick((value) => value + 1)
    window.addEventListener("focus", onFocus)
    return () => window.removeEventListener("focus", onFocus)
  }, [])

  useEffect(() => {
    if (tick === 0 || pending) return
    let cancelled = false
    void refreshCartSnapshot().then((next) => {
      if (!cancelled) replace(next)
    })
    return () => {
      cancelled = true
    }
  }, [tick, pending, replace])

  return null
}
