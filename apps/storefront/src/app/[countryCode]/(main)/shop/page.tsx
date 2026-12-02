import { notFound } from "next/navigation"
import { Suspense } from "react"

import { listAllProducts } from "@lib/data/catalog"
import { buildListing, parseListingState } from "@lib/catalog/listing"

import { ListingHeader } from "@modules/catalog/components/listing-header"
import { ListingView } from "@modules/catalog/components/listing-view"
import { SkeletonGrid } from "@modules/design/skeleton"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function ShopPage(props: Props) {
  const [{ countryCode }, searchParams] = await Promise.all([props.params, props.searchParams])

  const products = await listAllProducts({ countryCode, limit: 100 })
  if (!products) notFound()

  const state = parseListingState(searchParams)
  const result = buildListing({ products, state })

  return (
    <>
      <ListingHeader
        eyebrow="All sculptures"
        title="Everything in the catalogue."
        line="Twelve sculptures across four sacred realms. Every price includes GST, and every order ships insured in shock-proof foam."
      />
      <div className="container-page py-10 md:py-14">
        <Suspense fallback={<SkeletonGrid count={8} />}>
          <ListingView countryCode={countryCode} result={result} basePath={`/${countryCode}/shop`} />
        </Suspense>
      </div>
    </>
  )
}
