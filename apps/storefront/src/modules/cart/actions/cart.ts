"use server"

import { revalidatePath } from "next/cache"

import { applyPromotions, deleteLineItem, retrieveCart, updateLineItem } from "@lib/data/cart"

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

/**
 * `applyPromotions` sets the cart's complete list of codes. Sending one code
 * therefore replaces whatever was already applied, which is why adding a second
 * coupon silently dropped the first. This reads the cart and sends the union.
 */
export async function applyCoupon(code: string): Promise<{ ok: boolean; message: string }> {
  const trimmed = code.trim().toUpperCase()
  if (!trimmed) {
    return { ok: false, message: "Enter a coupon code." }
  }

  try {
    const current = (await retrieveCart(undefined, "*promotions"))?.promotions ?? []
    const existing = current
      .filter((promotion) => promotion && !promotion.is_automatic && promotion.code)
      .map((promotion) => promotion.code as string)

    if (existing.includes(trimmed)) {
      return { ok: true, message: `${trimmed} is already applied.` }
    }

    await applyPromotions([...existing, trimmed])
    revalidateCartSurfaces()
    return { ok: true, message: "Coupon applied." }
  } catch (error) {
    return { ok: false, message: couponMessage(error, trimmed) }
  }
}

/**
 * Removing one code means sending the rest. Medusa has no "remove a code"
 * operation: the cart's `promo_codes` is replaced by whatever is sent.
 */
export async function clearCoupon(code: string) {
  const trimmed = code.trim().toUpperCase()

  if (!trimmed) {
    await applyPromotions([])
    revalidateCartSurfaces()
    return
  }

  try {
    const current = (await retrieveCart(undefined, "*promotions"))?.promotions ?? []
    const remaining = current
      .filter(
        (promotion) =>
          promotion && !promotion.is_automatic && promotion.code && promotion.code !== trimmed
      )
      .map((promotion) => promotion.code as string)

    await applyPromotions(remaining)
  } catch {
    // A cart that cannot be read has nothing to keep; clearing all is safe.
    await applyPromotions([])
  }

  revalidateCartSurfaces()
}
