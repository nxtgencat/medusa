import { cartItemCount } from "@lib/data/cart-count"
import { drawerCart } from "@lib/data/drawer-cart"

import { AnnouncementBar } from "@modules/layout/components/announcement-bar"
import { CartDrawer } from "@modules/layout/components/cart-drawer"
import { Header } from "@modules/layout/components/header"
import { MegaPanel } from "@modules/layout/components/mega-panel"
import { SearchModal } from "@modules/layout/components/search-modal"

/**
 * The store shell shared by every main page group: announcement, header with
 * its mega panel, the cart drawer and the search modal. Cart data is read once
 * here so the badge and the drawer cannot disagree.
 */
export default async function Nav({ countryCode }: { countryCode: string }) {
  const [cart, count] = await Promise.all([drawerCart(), cartItemCount()])

  return (
    <>
      <AnnouncementBar countryCode={countryCode} />
      <Header
        countryCode={countryCode}
        initialCartCount={count}
        megaPanel={<MegaPanel countryCode={countryCode} />}
      />
      <CartDrawer countryCode={countryCode} cart={cart} />
      <SearchModal countryCode={countryCode} />
    </>
  )
}
