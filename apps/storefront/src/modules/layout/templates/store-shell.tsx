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
 * The offer text and threshold are built on the server from the promotion and
 * passed down, so the announcement, the drawer's progress bar and the amount
 * Medusa charges are the same number.
 */
export function StoreShell({
  countryCode,
  initial,
  freeDeliveryPaise,
  offerText,
  offerShortText,
  megaPanel,
  children,
}: {
  countryCode: string
  initial: CartSnapshot
  freeDeliveryPaise: number | null
  offerText: string | null
  offerShortText: string | null
  megaPanel?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <CartProvider
      initial={initial}
      freeDeliveryPaise={freeDeliveryPaise}
      key={`${initial.id ?? "empty"}-${initial.count}`}
    >
      {offerText && offerShortText ? (
        <AnnouncementBar
          countryCode={countryCode}
          text={offerText}
          shortText={offerShortText}
        />
      ) : null}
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
