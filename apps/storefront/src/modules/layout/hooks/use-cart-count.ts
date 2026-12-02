"use client"

import { useCallback, useEffect, useState } from "react"

import { currentCartCount } from "@modules/layout/actions/cart-count"

/**
 * The cart count the header shows. The server renders it once; this keeps it
 * current after an add, a quantity change or a removal, which are the moments
 * the server-rendered value would otherwise be stale until a full navigation.
 */
export function useCartCount(initial: number) {
  const [count, setCount] = useState(initial)
  const [pending, setPending] = useState(false)

  const refresh = useCallback(async () => {
    setPending(true)
    try {
      setCount(await currentCartCount())
    } finally {
      setPending(false)
    }
  }, [])

  useEffect(() => {
    const handler = () => {
      void refresh()
    }
    window.addEventListener("srishti:cart-updated", handler)
    return () => window.removeEventListener("srishti:cart-updated", handler)
  }, [refresh])

  return { count, refresh, pending }
}

/** Announce a cart mutation so the header badge refreshes wherever it is mounted. */
export const notifyCartUpdated = () => {
  window.dispatchEvent(new CustomEvent("srishti:cart-updated"))
}
