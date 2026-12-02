import { ArrowRight } from "lucide-react"

import { LocalizedLink } from "@modules/design/localized-link"
import { Reveal } from "@modules/design/reveal"
import { ProductCard } from "@modules/catalog/components/product-card"
import { toCardProduct, type CardProduct } from "@lib/catalog/card"
import type { HttpTypes } from "@medusajs/types"

/** Featured pieces on pearl. The heading and link are the source's own copy. */
export function Featured({
  countryCode,
  products,
}: {
  countryCode: string
  products: HttpTypes.StoreProduct[]
}) {
  const cards: CardProduct[] = products.map(toCardProduct)

  return (
    <section className="bg-sandal-50 py-16 md:py-20" aria-labelledby="featured-heading">
      <div className="container-page">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="featured-heading"
              className="max-w-[20ch] font-display text-[clamp(28px,3.6vw,42px)] leading-[1.1] text-clay-800"
            >
              Divine temple art, sculpted for your home.
            </h2>
            <p className="mt-3 max-w-[52ch] text-[14px] leading-relaxed text-clay-600">
              Twelve signature pieces, printed with fine crown and ornament detail.
            </p>
          </div>
          <LocalizedLink
            href="/shop"
            countryCode={countryCode}
            className="group inline-flex items-center gap-2 text-[13px] font-medium text-kumkum-500 transition-colors hover:text-kumkum-700"
          >
            Shop all
            <ArrowRight
              size={14}
              strokeWidth={2}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </LocalizedLink>
        </Reveal>

        <div className="mt-9 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {cards.map((product, index) => (
            <Reveal key={product.id} delay={index * 0.05}>
              <ProductCard countryCode={countryCode} product={product} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
