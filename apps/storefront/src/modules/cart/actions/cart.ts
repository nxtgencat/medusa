"use server"

import { revalidatePath } from "next/cache"

import { applyPromotions, deleteLineItem, updateLineItem } from "@lib/data/cart"

const revalidateCartSurfaces = () => revalidatePath("/", "layout")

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
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "That code could not be applied. Check it and try again.",
    }
  }
}

export async function clearCoupon(code: string) {
  await applyPromotions(code ? [] : [])
  revalidateCartSurfaces()
}
