"use server"

import { cartItemCount } from "@lib/data/cart-count"

/** The current cart count, for client islands that have just mutated the cart. */
export async function currentCartCount() {
  return cartItemCount()
}
