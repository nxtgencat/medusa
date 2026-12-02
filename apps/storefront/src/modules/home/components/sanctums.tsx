import { HttpTypes } from "@medusajs/types"

import { collectionMeta, sortCollections } from "@lib/catalog/product"

import { LocalizedLink } from "@modules/design/localized-link"
import { Reveal } from "@modules/design/reveal"

/** A thin gold prabhavali ring, rotating on hover. */
function Halo() {
  return (
    <svg className="sanctum-halo" viewBox="0 0 240 240" aria-hidden="true" fill="none">
      <circle cx="120" cy="120" r="112" stroke="url(#halo-gold)" strokeWidth="1" opacity="0.5" />
      <circle
        cx="120"
        cy="120"
        r="105"
        stroke="url(#halo-gold)"
        strokeWidth="0.6"
        opacity="0.32"
        strokeDasharray="2 6"
      />
      {Array.from({ length: 24 }).map((_, index) => {
        const angle = (index / 24) * Math.PI * 2
        const r1 = 108
        const r2 = index % 3 === 0 ? 100 : 104
        return (
          <line
            key={index}
            x1={120 + Math.cos(angle) * r1}
            y1={120 + Math.sin(angle) * r1}
            x2={120 + Math.cos(angle) * r2}
            y2={120 + Math.sin(angle) * r2}
            stroke="url(#halo-gold)"
            strokeWidth="0.9"
            opacity="0.55"
          />
        )
      })}
      <defs>
        <linearGradient
          id="halo-gold"
          x1="120"
          y1="8"
          x2="120"
          y2="232"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FBE5A2" />
          <stop offset="0.5" stopColor="#D4A038" />
          <stop offset="1" stopColor="#B87E22" stopOpacity="0.4" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/**
 * Sacred Sanctums: one circular medallion per collection, with the collection's
 * own photograph, three thumbnails from its products, and a live piece count.
 */
export function Sanctums({
  countryCode,
  collections,
  products,
}: {
  countryCode: string
  collections: HttpTypes.StoreCollection[]
  products: HttpTypes.StoreProduct[]
}) {
  const ordered = sortCollections(collections)

  const countFor = (collectionId: string) =>
    products.filter((product) => product.collection_id === collectionId).length

  const thumbsFor = (collectionId: string) =>
    products
      .filter((product) => product.collection_id === collectionId && product.thumbnail)
      .slice(0, 3)
      .map((product) => product.thumbnail as string)

  return (
    <section
      className="border-b border-hairline-light bg-white py-16 md:py-20"
      aria-labelledby="sanctum-heading"
    >
      <div className="container-page">
        <Reveal className="mx-auto max-w-2xl text-center">
          <img
            src="/media/brand/mark.png"
            alt=""
            aria-hidden="true"
            className="mx-auto h-9 w-auto"
          />
          <h2
            id="sanctum-heading"
            className="mt-3 font-display text-[clamp(28px,4vw,44px)] leading-[1.08] text-clay-800"
          >
            Enter the <span className="text-kumkum-500">Sacred Sanctums</span>
          </h2>
          <p className="mx-auto mt-3 max-w-[46ch] text-[14px] leading-relaxed text-clay-600">
            Choose a sacred Prabhavali medallion below to explore its sculpted masterworks.
          </p>
        </Reveal>

        <div className="sanctum-grid mt-10 md:mt-14">
          {[...ordered].sort((a, b) => collectionMeta(a).order - collectionMeta(b).order).map((collection, index) => {
            const meta = collectionMeta(collection)
            const thumbs = meta.thumbs.length
              ? meta.thumbs
              : thumbsFor(collection.id)
            const count = countFor(collection.id)
            return (
              <Reveal
                key={collection.id}
                delay={index * 0.06}
                className="flex justify-center"
              >
                <LocalizedLink
                  href={`/collections/${collection.handle}`}
                  countryCode={countryCode}
                  className="sanctum-portal group w-full max-w-[248px]"
                >
                  <div className="sanctum-medallion-stage">
                    <Halo />
                    <div className="sanctum-disc crimson-velvet">
                      {meta.cover || collection.thumbnail ? (
                        <img
                          src={meta.cover || collection.thumbnail || ""}
                          alt={collection.title}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : null}
                      <div className="sanctum-scrim" aria-hidden="true" />
                    </div>
                    {thumbs.length ? (
                      <div className="sanctum-thumbs" aria-hidden="true">
                        {thumbs.map((thumb, thumbIndex) => (
                          <img
                            key={`${thumb}-${thumbIndex}`}
                            src={thumb}
                            alt=""
                            loading="lazy"
                            decoding="async"
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="max-w-[246px]">
                    <h3 className="font-display text-[clamp(18px,1.6vw,21px)] leading-tight text-clay-800 transition-colors group-hover:text-kumkum-500">
                      {collection.title}
                    </h3>
                    <p className="mt-1 line-clamp-1 text-[12.5px] text-clay-600">{meta.line}</p>
                    <span className="sanctum-pill mt-3">
                      Explore {count} {count === 1 ? "piece" : "pieces"}
                      <span className="sanctum-arrow" aria-hidden="true">
                        →
                      </span>
                    </span>
                  </div>
                </LocalizedLink>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
