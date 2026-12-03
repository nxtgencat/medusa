import { cartSnapshot } from "@lib/data/cart-snapshot"

import { MegaPanel } from "@modules/layout/components/mega-panel"
import { StoreShell } from "@modules/layout/templates/store-shell"

/**
 * The store shell shared by every main page group. The cart is read once here,
 * on the server; the shell hands that one snapshot to the header, the drawer
 * and the page's Add buttons, so they cannot disagree.
 */
export default async function Nav({
  countryCode,
  children,
}: {
  countryCode: string
  children: React.ReactNode
}) {
  const initial = await cartSnapshot()

  return (
    <StoreShell
      countryCode={countryCode}
      initial={initial}
      megaPanel={<MegaPanel countryCode={countryCode} />}
    >
      {children}
    </StoreShell>
  )
}
