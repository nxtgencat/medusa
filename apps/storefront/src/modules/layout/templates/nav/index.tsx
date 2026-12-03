import { cartSnapshot } from "@lib/data/cart-snapshot"
import { freeShippingOffer } from "@lib/data/offers"

import { MegaPanel } from "@modules/layout/components/mega-panel"
import { StoreShell } from "@modules/layout/templates/store-shell"

/**
 * The store shell shared by every main page group. The cart and the offer are
 * read once here, on the server; the shell hands the one snapshot to the
 * header, the drawer and the page's Add buttons, so they cannot disagree.
 */
export default async function Nav({
  countryCode,
  children,
}: {
  countryCode: string
  children: React.ReactNode
}) {
  const [initial, offer] = await Promise.all([cartSnapshot(), freeShippingOffer()])

  return (
    <StoreShell
      countryCode={countryCode}
      initial={initial}
      freeDeliveryPaise={offer?.thresholdPaise ?? null}
      offerText={offer?.label ?? null}
      offerShortText={offer?.shortLabel ?? null}
      megaPanel={<MegaPanel countryCode={countryCode} />}
    >
      {children}
    </StoreShell>
  )
}
