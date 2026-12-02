import "server-only"

import { retrieveCart } from "@lib/data/cart"

/** Line-item count for the header badge. Zero when there is no cart yet. */
export const cartItemCount = async (): Promise<number> => {
  // `*items.quantity` alone can come back as objects without the field; asking
  // for the whole line item keeps the shape predictable.
  const cart = await retrieveCart(undefined, "id,*items")
  return (cart?.items ?? []).reduce((total, item) => total + (item?.quantity ?? 0), 0)
}
