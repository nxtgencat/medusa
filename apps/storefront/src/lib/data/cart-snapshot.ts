import "server-only"

import { HttpTypes } from "@medusajs/types"

import { retrieveCart } from "@lib/data/cart"
import { productPrice } from "@lib/catalog/product"
import {
  emptyCartSnapshot,
  type CartLineSnapshot,
  type CartSnapshot,
} from "@lib/cart/types"

/**
 * The line fields both cart surfaces read. One cart read produces all of it.
 * The type lives in `@lib/cart/types` so a client component can name it without
 * bundling this module.
 */
const toLine = (item: HttpTypes.StoreCartLineItem): CartLineSnapshot => {
  const unit = item.unit_price
    ? Math.round(item.unit_price * 100)
    : productPrice({
        variants: [item.variant as unknown as HttpTypes.StoreProductVariant],
      } as unknown as HttpTypes.StoreProduct)

  return {
    id: item.id,
    title: item.product_title ?? item.title ?? "",
    handle: item.product_handle ?? "",
    quantity: item.quantity,
    unitPaise: unit,
    linePaise: unit * item.quantity,
    image: item.thumbnail ?? null,
    variantLabel: (item.variant?.options ?? [])
      .map((option) => option.value)
      .filter((value): value is string => Boolean(value))
      .join(" / "),
  }
}

/**
 * The one read of the cart. The header badge and the drawer both render this,
 * and every mutation returns it, so the two can never disagree.
 */
export const cartSnapshot = async (): Promise<CartSnapshot> => {
  const cart = await retrieveCart(
    undefined,
    "id,*items,*items.variant,*items.variant.options,+items.total,+items.unit_price,+item_subtotal,*region"
  )

  if (!cart) {
    return emptyCartSnapshot
  }

  const lines = (cart.items ?? []).map(toLine)

  return {
    id: cart.id,
    lines,
    count: lines.reduce((total, line) => total + line.quantity, 0),
    subtotalPaise: Math.round((cart.item_subtotal ?? 0) * 100),
    currencyCode: cart.currency_code ?? "inr",
  }
}
