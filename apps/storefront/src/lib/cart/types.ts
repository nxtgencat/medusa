/**
 * The cart shape the client holds. Kept in its own module, free of server-only
 * imports, because a client component may import the type but must never
 * bundle the reader.
 */
export type CartLineSnapshot = {
  id: string
  title: string
  handle: string
  quantity: number
  unitPaise: number
  linePaise: number
  image: string | null
  variantLabel: string
}

export type CartSnapshot = {
  id: string | null
  lines: CartLineSnapshot[]
  count: number
  subtotalPaise: number
  currencyCode: string
}

/** A cart with no lines. Used as the server-rendered starting state. */
export const emptyCartSnapshot: CartSnapshot = {
  id: null,
  lines: [],
  count: 0,
  subtotalPaise: 0,
  currencyCode: "inr",
}
