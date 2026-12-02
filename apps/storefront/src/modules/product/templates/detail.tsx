import { notFound } from "next/navigation"

import { listAllProducts, retrieveProductByHandle } from "@lib/data/catalog"
import { toCardProduct } from "@lib/catalog/card"
import { toProductDetail } from "@lib/catalog/detail"

import { ProductCard } from "@modules/catalog/components/product-card"
import { ProductPurchase } from "@modules/product/components/product-purchase"

/**
 * Product detail. One photograph on the left (sticky), the purchase panel on
 * the right and the related grid below, as in the source UI.
 */
export default async function ProductDetailBody({
  countryCode,
  handle,
}: {
  countryCode: string
  handle: string
}) {
  const product = await retrieveProductByHandle({ handle, countryCode })
  if (!product) notFound()

  const detail = toProductDetail(product)

  const all = await listAllProducts({ countryCode, limit: 100 })
  const related = all
    .filter(
      (candidate) =>
        candidate.id !== product.id &&
        candidate.collection_id === product.collection_id
    )
    .slice(0, 4)
    .map(toCardProduct)

  return (
    <div className="container-page py-8 lg:py-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="lg:sticky lg:top-24 lg:h-fit">
          <div className="overflow-hidden rounded-[14px] border border-hairline-light bg-sandal-100">
            <div className="relative aspect-square w-full">
              {detail.images[0] ? (
                <img
                  src={detail.images[0]}
                  alt={detail.title}
                  className="h-full w-full object-cover"
                  data-testid="product-image"
                />
              ) : null}
            </div>
          </div>
        </div>

        <div className="pb-24 lg:pb-0">
          <ProductPurchase countryCode={countryCode} product={detail} />
        </div>
      </div>

      {related.length > 0 ? (
        <section
          className="mt-14 border-t border-hairline-light pt-10"
          aria-labelledby="related-heading"
        >
          <h2
            id="related-heading"
            className="font-display text-[clamp(22px,2.6vw,28px)] text-clay-800"
          >
            Often placed together
          </h2>
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {related.map((card) => (
              <ProductCard key={card.id} countryCode={countryCode} product={card} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
