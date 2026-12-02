"use server"

import { revalidatePath } from "next/cache"

import { applyPromotions, deleteLineItem, updateLineItem } from "@lib/data/cart"

const revalidateCartSurfaces = () => revalidatePath("/", "layout")

/** Medusa wraps promotion errors in SDK text; the customer needs the reason. */
function couponMessage(error: unknown, code: string) {
  const raw = error instanceof Error ? error.message : ""
  if (/invalid/i.test(raw)) {
    return `"${code}" is not a valid coupon code.`
  }
  if (/expired/i.test(raw)) {
    return `"${code}" has expired.`
  }
  return "That code could not be applied. Check it and try again."
}

/**
 * Cart mutations. Thin wrappers over the starter's data functions so the UI
 * never calls data modules directly, and so one place decides what to revalidate.
 */
export async function changeLineQuantity(lineId: string, quantity: number) {
  if (quantity <= 0) {
    await deleteLineItem(lineId)
  } else {
    await updateLineItem({ lineId, quantity })
  }
  revalidateCartSurfaces()
}

export async function removeLine(lineId: string) {
  await deleteLineItem(lineId)
  revalidateCartSurfaces()
}

export async function applyCoupon(code: string): Promise<{ ok: boolean; message: string }> {
  const trimmed = code.trim().toUpperCase()
  if (!trimmed) {
    return { ok: false, message: "Enter a coupon code." }
  }

  try {
    await applyPromotions([trimmed])
    revalidateCartSurfaces()
    return { ok: true, message: "Coupon applied." }
  } catch (error) {
    return { ok: false, message: couponMessage(error, trimmed) }
  }
}

export async function clearCoupon(code: string) {
  await applyPromotions(code ? [] : [])
  revalidateCartSurfaces()
}
