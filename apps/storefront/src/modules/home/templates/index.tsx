import { listAllProducts } from "@lib/data/catalog"
import { productMeta, sortHeroProducts } from "@lib/catalog/product"

import { Hero } from "@modules/home/components/hero"
import { Sanctums } from "@modules/home/components/sanctums"
import { Featured } from "@modules/home/components/featured"
import { CraftProcess } from "@modules/home/components/craft-process"
import { QuoteBanner } from "@modules/home/components/quote-banner"
import { ContactDock } from "@modules/home/components/contact-dock"
import { listCollections } from "@lib/data/collections"

/**
 * The home page. Every section reads Medusa: the hero rotates the pieces the
 * catalogue marks as hero, the sanctums are the collections, and the featured
 * grid is the catalogue's featured flag.
 */
export default async function Home({ countryCode }: { countryCode: string }) {
  const [products, collectionsResponse] = await Promise.all([
    listAllProducts({ countryCode, limit: 100 }),
    listCollections({ fields: "id,handle,title,metadata,thumbnail" }),
  ])

  const heroProducts = sortHeroProducts(products).map((product) => ({
    id: product.id,
    title: product.title,
    handle: product.handle ?? "",
    image: product.thumbnail ?? null,
    realm: product.collection?.title ?? undefined,
  }))
  const featured = products.filter((product) => productMeta(product).featured).slice(0, 4)
  // The marquee is the catalogue's own collection names, so it never advertises
  // a realm the store does not have.
  const marquee = (collectionsResponse.collections ?? []).map((collection) => ({
    label: collection.title,
    href: `/collections/${collection.handle}`,
  }))

  return (
    <>
      <Hero countryCode={countryCode} products={heroProducts} marquee={marquee} />
      <Sanctums
        countryCode={countryCode}
        collections={collectionsResponse.collections ?? []}
        products={products}
      />
      <Featured countryCode={countryCode} products={featured} />
      <CraftProcess />
      <QuoteBanner />
      <ContactDock countryCode={countryCode} />
    </>
  )
}
