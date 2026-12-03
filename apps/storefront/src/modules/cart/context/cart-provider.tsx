"use client"

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react"

import type { CartSnapshot } from "@lib/cart/types"
import { emptyCartSnapshot } from "@lib/cart/types"

type CartContextValue = {
  snapshot: CartSnapshot
  pending: boolean
  drawerOpen: boolean
  setDrawerOpen: (open: boolean) => void
  /** Free-delivery threshold in paise, from the live promotion; null if none. */
  freeDeliveryPaise: number | null
  /** Replace the snapshot with the value a mutation returned. */
  replace: (next: CartSnapshot) => void
  /** Adopt a snapshot from a read, unless a mutation superseded it. */
  adoptRead: (next: CartSnapshot, readTicket: number) => void
  /** The ticket a read must capture before it starts. */
  readTicket: () => number
  /**
   * Run a mutation and adopt its snapshot. Only the newest issued mutation may
   * write: two fast adds can resolve in the other order, and adopting the older
   * reply would move the badge backwards.
   */
  run: (mutation: () => Promise<CartSnapshot>) => Promise<CartSnapshot>
}

const CartContext = createContext<CartContextValue | null>(null)

/**
 * The single owner of the cart on the client. The server renders the first
 * snapshot; every mutation returns the next one and the provider adopts it, so
 * the badge and the drawer are always the same read. The drawer's open state
 * lives here as well, because "added, show me" is one action, not two.
 */
export function CartProvider({
  initial,
  freeDeliveryPaise = null,
  children,
}: {
  initial: CartSnapshot
  freeDeliveryPaise?: number | null
  children: React.ReactNode
}) {
  const [snapshot, setSnapshot] = useState<CartSnapshot>(initial ?? emptyCartSnapshot)
  const [pending, setPending] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Monotonic ticket: the response for a superseded mutation is discarded.
  const issued = useRef(0)
  const applied = useRef(0)
  const inFlight = useRef(0)

  const replace = useCallback((next: CartSnapshot) => {
    issued.current += 1
    applied.current = issued.current
    setSnapshot(next)
  }, [])

  /**
   * Adopt a snapshot that came from a read, not a mutation. If a mutation
   * finished after this read started, the read is already stale and is dropped.
   */
  const adoptRead = useCallback((next: CartSnapshot, readTicket: number) => {
    if (readTicket >= applied.current) {
      issued.current += 1
      applied.current = issued.current
      setSnapshot(next)
    }
  }, [])

  /** The ticket a read should carry, taken before it starts. */
  const readTicket = useCallback(() => issued.current, [])

  const run = useCallback(async (mutation: () => Promise<CartSnapshot>) => {
    issued.current += 1
    const ticket = issued.current
    inFlight.current += 1
    setPending(true)

    try {
      const next = await mutation()
      // A later mutation has already answered; this reply is stale.
      if (ticket > applied.current) {
        applied.current = ticket
        setSnapshot(next)
      }
      return next
    } finally {
      inFlight.current -= 1
      if (inFlight.current === 0) {
        setPending(false)
      }
    }
  }, [])

  const value = useMemo(
    () => ({
      snapshot,
      pending,
      drawerOpen,
      setDrawerOpen,
      freeDeliveryPaise,
      replace,
      adoptRead,
      readTicket,
      run,
    }),
    [
      snapshot,
      pending,
      drawerOpen,
      freeDeliveryPaise,
      replace,
      adoptRead,
      readTicket,
      run,
    ]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error("useCart must be used inside CartProvider")
  }
  return context
}
