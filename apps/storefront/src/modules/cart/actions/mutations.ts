"use server"

import { revalidatePath } from "next/cache"

import { addToCart, deleteLineItem, updateLineItem } from "@lib/data/cart"
import { cartSnapshot } from "@lib/data/cart-snapshot"
import type { CartSnapshot } from "@lib/cart/types"

/**
 * Every cart mutation returns the whole snapshot.
 *
 * This is the contract the client provider depends on: one reply carries the
 * new lines, count and subtotal, so the badge and the drawer cannot be updated
 * from two different reads. An error is rethrown on purpose, which leaves the
 * provider on the last snapshot that was true.
 */
const afterChange = async (): Promise<CartSnapshot> => {
  revalidatePath("/", "layout")
  return cartSnapshot()
}

export async function addLineItem({
  variantId,
  quantity,
  countryCode,
}: {
  variantId: string
  quantity: number
  countryCode: string
}): Promise<CartSnapshot> {
  await addToCart({ variantId, quantity, countryCode })
  return afterChange()
}

export async function setLineQuantity(
  lineId: string,
  quantity: number
): Promise<CartSnapshot> {
  if (quantity <= 0) {
    await deleteLineItem(lineId)
  } else {
    await updateLineItem({ lineId, quantity })
  }
  return afterChange()
}

export async function removeLineItem(lineId: string): Promise<CartSnapshot> {
  await deleteLineItem(lineId)
  return afterChange()
}

/**
 * A plain re-read, for a client that needs the current cart without mutating
 * it (the shell does this when the window regains focus).
 */
export async function refreshCartSnapshot(): Promise<CartSnapshot> {
  return cartSnapshot()
}
