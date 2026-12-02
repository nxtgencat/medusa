"use server"

import { revalidatePath } from "next/cache"

import { calculatePriceForShippingOption } from "@lib/data/fulfillment"

/**
 * Quote one shipping option for the cart. Delhivery needs the destination's
 * postal code, so the caller passes the cart's current address; the store API
 * reads it from the cart itself.
 */
export async function quoteShippingOption(optionId: string, cartId: string) {
  const option = await calculatePriceForShippingOption(optionId, cartId)
  revalidatePath("/", "layout")
  return option
}
