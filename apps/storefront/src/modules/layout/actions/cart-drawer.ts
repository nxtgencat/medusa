"use server"

import { revalidatePath } from "next/cache"

import { deleteLineItem, updateLineItem } from "@lib/data/cart"

const revalidateCartSurfaces = () => {
  revalidatePath("/", "layout")
}

/** Update a cart line from the drawer. Quantity 0 removes it. */
export async function setDrawerLineQuantity(lineId: string, quantity: number) {
  if (quantity <= 0) {
    await deleteLineItem(lineId)
  } else {
    await updateLineItem({ lineId, quantity })
  }
  revalidateCartSurfaces()
}

export async function removeDrawerLine(lineId: string) {
  await deleteLineItem(lineId)
  revalidateCartSurfaces()
}
