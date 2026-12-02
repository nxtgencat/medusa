import { Metadata } from "next"

import { listCollections } from "@lib/data/collections"
import { listAllProducts } from "@lib/data/catalog"
import { collectionMeta, sortCollections } from "@lib/catalog/product"
import { brand } from "@lib/brand"

import { LocalizedLink } from "@modules/design/localized-link"
import { Reveal } from "@modules/design/reveal"

export const metadata: Metadata = {
  title: `Collections | ${brand.name}`,
  description: "Four sacred realms of temple sculpture: Shiva, Devi, Vishnu and temple art.",
}

/** Index of the four realms, for direct links and crawlers. */
export default async function CollectionsIndex(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const [{ collections }, products] = await Promise.all([
    listCollections({ fields: "id,handle,title,metadata" }),
    listAllProducts({ countryCode, limit: 100 }),
  ])

  const ordered = sortCollections(collections ?? [])

  return (
    <>
      <header className="border-b border-hairline-light bg-white">
        <div className="container-page pb-9 pt-10 md:pb-12 md:pt-14">
          <p className="text-[12px] font-medium text-kumkum-500">The sanctums</p>
          <h1 className="mt-2 font-display text-[clamp(30px,4vw,46px)] leading-[1.08] text-clay-800">
            Four sacred realms.
          </h1>
          <p className="mt-3 max-w-[52ch] text-[14px] leading-relaxed text-clay-600">
            Every piece belongs to one realm. Start with the story that draws you in.
          </p>
        </div>
      </header>

      <div className="container-page py-12 md:py-16">
        <div className="grid gap-6 sm:grid-cols-2">
          {ordered.map((collection, index) => {
            const meta = collectionMeta(collection)
            const count = products.filter((product) => product.collection_id === collection.id).length
            return (
              <Reveal key={collection.id} delay={index * 0.05}>
                <LocalizedLink
                  href={`/collections/${collection.handle}`}
                  countryCode={countryCode}
                  className="group flex items-center gap-5 rounded-[14px] border border-hairline-light bg-white p-4 shadow-lit transition-colors hover:border-kumkum-500/30"
                >
                  <span className="crimson-velvet size-20 shrink-0 overflow-hidden rounded-full border-2 border-gold-500">
                    {meta.cover ? (
                      <img
                        src={meta.cover}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-[20px] text-clay-800 transition-colors group-hover:text-kumkum-500">
                      {collection.title}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-clay-600">{meta.line}</span>
                    <span className="mt-2 block text-[12px] text-kumkum-500">
                      {count} {count === 1 ? "piece" : "pieces"}
                    </span>
                  </span>
                </LocalizedLink>
              </Reveal>
            )
          })}
        </div>
      </div>
    </>
  )
}
