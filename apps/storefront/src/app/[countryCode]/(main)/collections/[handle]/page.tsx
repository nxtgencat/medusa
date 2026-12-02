import { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { getCollectionByHandle } from "@lib/data/collections"
import { listCollectionProducts } from "@lib/data/catalog"
import { buildListing, parseListingState } from "@lib/catalog/listing"
import { collectionMeta } from "@lib/catalog/product"
import { brand } from "@lib/brand"
import { getSiteOrigin } from "@lib/util/site"

import { ListingHeader } from "@modules/catalog/components/listing-header"
import { ListingView } from "@modules/catalog/components/listing-view"
import { SkeletonGrid } from "@modules/design/skeleton"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { countryCode, handle } = await props.params
  const collection = await getCollectionByHandle(handle)
  if (!collection) return { title: "Collection not found" }

  const meta = collectionMeta(collection)
  const origin = await getSiteOrigin()
  return {
    title: `${collection.title} | ${brand.name}`,
    description: meta.description || meta.line,
    alternates: { canonical: `${origin}/${countryCode}/collections/${collection.handle}` },
  }
}

export default async function CollectionPage(props: Props) {
  const [{ countryCode, handle }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ])

  const collection = await getCollectionByHandle(handle)
  if (!collection) notFound()

  const products = await listCollectionProducts({ collectionId: collection.id, countryCode })
  const meta = collectionMeta(collection)
  const state = parseListingState(searchParams)
  const result = buildListing({ products, state })

  return (
    <>
      <ListingHeader
        eyebrow={meta.shortName || undefined}
        title={collection.title}
        line={meta.line}
      />
      <div className="container-page py-10 md:py-14">
        <Suspense fallback={<SkeletonGrid count={6} />}>
          <ListingView
            countryCode={countryCode}
            result={result}
            basePath={`/${countryCode}/collections/${collection.handle}`}
          />
        </Suspense>

        {meta.description ? (
          <div className="mt-14 rounded-[14px] border border-hairline-light bg-sandal-50 p-6 md:p-8">
            <p className="text-[12px] font-medium text-kumkum-500">About this collection</p>
            <p className="mt-2.5 max-w-[62ch] text-[14px] leading-[1.75] text-clay-600">
              {meta.description}
            </p>
          </div>
        ) : null}
      </div>
    </>
  )
}
