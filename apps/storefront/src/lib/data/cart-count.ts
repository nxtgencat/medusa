import "server-only"

import { retrieveCart } from "@lib/data/cart"

/** Line-item count for the header badge. Zero when there is no cart yet. */
export const cartItemCount = async (): Promise<number> => {
  const cart = await retrieveCart(undefined, "id,*items.quantity")
  return (cart?.items ?? []).reduce((total, item) => total + (item.quantity ?? 0), 0)
}
