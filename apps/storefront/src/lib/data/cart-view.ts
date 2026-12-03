import "server-only"

import { HttpTypes } from "@medusajs/types"

import { retrieveCart } from "@lib/data/cart"
import { productPrice } from "@lib/catalog/product"

export type CartLine = {
  id: string
  title: string
  handle: string
  quantity: number
  unitPaise: number
  image: string | null
  variantLabel: string
  available: boolean
}

export type CartViewData = {
  id: string
  lines: CartLine[]
  itemCount: number
  subtotalPaise: number
  discountPaise: number
  shippingPaise: number
  taxPaise: number
  totalPaise: number
  currencyCode: string
  couponCode: string | null
  /** Every promotion Medusa applied, including automatic ones. */
  promotions: { code: string | null; automatic: boolean }[]
  regionId: string
}

const toPaise = (amount: number | null | undefined) => Math.round((amount ?? 0) * 100)

/**
 * The cart page's view of the Medusa cart. Totals are Medusa's own fields
 * (subtotal, discount, shipping, tax, total), never recomputed here, so the page
 * can never disagree with what the customer is charged.
 */
export const cartView = async (): Promise<CartViewData | null> => {
  const cart = await retrieveCart(
    undefined,
    "id,*items,*items.variant,*items.variant.options,+items.total,+items.unit_price,+items.subtotal,+item_subtotal,+item_total,+discount_total,+shipping_total,+tax_total,+total,*region,*promotions,*shipping_methods,+variants.inventory_quantity"
  )
  if (!cart) return null

  const lines: CartLine[] = (cart.items ?? []).map((item) => {
    const unitPaise =
      item.unit_price != null
        ? toPaise(item.unit_price)
        : productPrice({ variants: [item.variant] } as unknown as HttpTypes.StoreProduct)

    return {
      id: item.id,
      title: item.product_title ?? item.title ?? "",
      handle: item.product_handle ?? "",
      quantity: item.quantity,
      unitPaise,
      image: item.thumbnail ?? null,
      variantLabel: (item.variant?.options ?? [])
        .map((option) => option.value)
        .filter((value): value is string => Boolean(value))
        .join(" / "),
      // The cart's variant payload does not always carry inventory_quantity,
      // and the product page already refuses to add an out-of-stock piece, so
      // a line is only treated as unavailable when the variant is gone entirely.
      available: Boolean(item.variant),
    }
  })

  // A promotion deleted while a cart still references it comes back as null;
  // the cart's own totals already account for it, so the label is skipped.
  const promotions = (cart.promotions ?? []).filter(Boolean).map((promotion) => ({
    code: promotion.code ?? null,
    automatic: Boolean((promotion as { is_automatic?: boolean }).is_automatic),
  }))
  const firstCode = promotions.find((promotion) => promotion.code)?.code ?? null

  return {
    id: cart.id,
    lines,
    itemCount: lines.reduce((total, line) => total + line.quantity, 0),
    subtotalPaise: toPaise(cart.item_subtotal),
    discountPaise: toPaise(cart.discount_total),
    shippingPaise: toPaise(cart.shipping_total),
    taxPaise: toPaise(cart.tax_total),
    totalPaise: toPaise(cart.total),
    currencyCode: cart.currency_code ?? "inr",
    couponCode: firstCode,
    promotions,
    regionId: cart.region_id ?? "",
  }
}
