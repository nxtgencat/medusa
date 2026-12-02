import { Metadata } from "next"

import { listAllProducts } from "@lib/data/catalog"
import { toCardProduct } from "@lib/catalog/card"
import { getSiteOrigin } from "@lib/util/site"

import { ListingView } from "@modules/catalog/components/listing-view"
import { SearchField } from "@modules/catalog/components/search-field"
import { EmptyState } from "@modules/design/states"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ q?: string | string[] }>
}

const getQuery = (value?: string | string[]) =>
  (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 200) ?? ""

export async function generateMetadata(props: Props): Promise<Metadata> {
  const query = getQuery((await props.searchParams).q)
  const { countryCode } = await props.params
  const origin = await getSiteOrigin()
  return {
    title: query ? `Search results for “${query}”` : "Search",
    robots: { index: false, follow: true },
    alternates: { canonical: `${origin}/${countryCode}/search` },
  }
}

export default async function SearchPage(props: Props) {
  const [{ countryCode }, searchParams] = await Promise.all([props.params, props.searchParams])
  const query = getQuery(searchParams.q)

  const products = query ? await listAllProducts({ countryCode, query, limit: 50 }) : []
  const cards = products.map(toCardProduct)

  return (
    <div className="bg-white">
      <div className="container-page py-10 md:py-14">
        <p className="text-[12px] font-medium text-kumkum-500">Search</p>
        <h1 className="mt-2 font-display text-[clamp(28px,4vw,44px)] leading-tight text-clay-800">
          {query ? `Results for “${query}”` : "Look for an object."}
        </h1>

        <SearchField initialQuery={query} basePath={`/${countryCode}/search`} />

        <div className="mt-10">
          {!query ? (
            <EmptyState
              title="Type a name, a realm, or a piece"
              body="Search covers the catalogue, the collections and the copy on each product."
            />
          ) : cards.length === 0 ? (
            <EmptyState
              title={`Nothing matches “${query}”`}
              body="Try a shorter word, or browse the catalogue."
              action={{ label: "Browse all", href: `/${countryCode}/shop` }}
            />
          ) : (
            <ListingView
              countryCode={countryCode}
              basePath={`/${countryCode}/search`}
              fixedParams={{ q: query }}
              result={{
                items: cards,
                total: cards.length,
                pageCount: 1,
                page: 1,
                unfilteredTotal: cards.length,
                availableBands: [],
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
