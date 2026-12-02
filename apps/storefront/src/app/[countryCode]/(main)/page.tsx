import { getSiteOrigin, listCountryCodes, STORE_NAME } from "@lib/util/site"
import { listRegions } from "@lib/data/regions"
import { toJsonLd } from "@lib/util/product-structured-data"
import { buildRegionsReturnPolicies } from "@lib/util/store-policies"
import HomeTemplate from "@modules/home/templates"
import { Metadata } from "next"
import { brand } from "@lib/brand"

export const dynamic = "force-static"
export const revalidate = 60

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])

  return {
    title: `${brand.name} — ${brand.tagline}`,
    description: brand.description,
    alternates: {
      canonical: `${origin}/${countryCode}`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}`,
          ])
        ),
        "x-default": origin,
      },
    },
    openGraph: {
      title: `${brand.name} — ${brand.tagline}`,
      description: brand.description,
      url: `${origin}/${countryCode}`,
      siteName: brand.name,
    },
  }
}

export default async function HomePage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])
  const homeUrl = `${origin}/${countryCode}`
  const returnPolicies = buildRegionsReturnPolicies(regions)

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: brand.name,
      url: origin,
      email: brand.email,
      slogan: brand.tagline,
      sameAs: [brand.instagram.href],
      ...(returnPolicies.length ? { hasMerchantReturnPolicy: returnPolicies } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: STORE_NAME,
      url: homeUrl,
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${homeUrl}/search?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
  ]

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <HomeTemplate countryCode={countryCode} />
    </>
  )
}
