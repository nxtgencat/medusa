import "server-only"

import { HttpTypes } from "@medusajs/types"

import { retrieveCart } from "@lib/data/cart"
import { brand } from "@lib/brand"
import { productPrice } from "@lib/catalog/product"

export type DrawerLine = {
  id: string
  title: string
  handle: string
  quantity: number
  unitPaise: number
  linePaise: number
  image: string | null
  variantLabel: string
}

export type DrawerCart = {
  id: string
  lines: DrawerLine[]
  count: number
  subtotalPaise: number
  currencyCode: string
}

/**
 * The subset of the cart the header drawer renders. Read on the server so the
 * drawer needs no client fetch and the count and lines always agree.
 */
export const drawerCart = async (): Promise<DrawerCart | null> => {
  const cart = await retrieveCart(
    undefined,
    "id,*items,*items.variant,*items.variant.options,+items.total,*region"
  )
  if (!cart) return null

  const lines: DrawerLine[] = (cart.items ?? []).map((item) => {
    const unit = productPrice({
      variants: [item.variant as unknown as HttpTypes.StoreProductVariant],
    } as unknown as HttpTypes.StoreProduct)
    const unitPaise = unit || Math.round((item.unit_price ?? 0) * 100)
    return {
      id: item.id,
      title: item.product_title ?? item.title ?? "",
      handle: item.product_handle ?? "",
      quantity: item.quantity,
      unitPaise,
      linePaise: unitPaise * item.quantity,
      image: item.thumbnail ?? null,
      variantLabel: (item.variant?.options ?? [])
        .map((option) => option.value)
        .filter(Boolean)
        .join(" / "),
    }
  })

  return {
    id: cart.id,
    lines,
    count: lines.reduce((total, line) => total + line.quantity, 0),
    subtotalPaise: Math.round((cart.item_subtotal ?? 0) * 100),
    currencyCode: cart.currency_code ?? "inr",
  }
}
