"use server"

import { calculatePriceForShippingOption } from "@lib/data/fulfillment"

/**
 * Quote one shipping option for the cart. A quote is a read: it must not
 * revalidate the page, or the page re-renders, the quote effect runs again, and
 * the two feed each other.
 */
export async function quoteShippingOption(optionId: string, cartId: string) {
  return calculatePriceForShippingOption(optionId, cartId)
}
