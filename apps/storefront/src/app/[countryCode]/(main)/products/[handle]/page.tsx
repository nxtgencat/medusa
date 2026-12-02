import { Metadata } from "next"
import { notFound } from "next/navigation"

import { listProducts } from "@lib/data/products"
import { getRegion, listRegions } from "@lib/data/regions"
import { isVariantInStock } from "@lib/util/inventory"
import {
  buildProductStructuredData,
  getPricedVariants,
  toJsonLd,
} from "@lib/util/product-structured-data"
import { getSiteOrigin, listCountryCodes } from "@lib/util/site"
import { brand } from "@lib/brand"
import { productMeta } from "@lib/catalog/product"

import ProductDetailBody from "@modules/product/templates/detail"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
}

export const dynamic = "force-static"
export const revalidate = 60

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const region = await getRegion(params.countryCode)
  if (!region) notFound()

  const product = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle: params.handle },
  }).then(({ response }) => response.products[0])
  if (!product) notFound()

  const [origin, regions] = await Promise.all([getSiteOrigin(), listRegions()])
  const path = `/products/${product.handle}`
  const productUrl = `${origin}/${params.countryCode}${path}`
  const meta = productMeta(product)
  const description = meta.line || product.description || product.title

  return {
    title: `${product.title} | ${brand.name}`,
    description,
    alternates: {
      canonical: productUrl,
      languages: Object.fromEntries(
        listCountryCodes(regions).map((code) => [
          `en-${code.toUpperCase()}`,
          `${origin}/${code}${path}`,
        ])
      ),
      types: { "text/markdown": `${productUrl}.md` },
    },
    openGraph: {
      title: `${product.title} | ${brand.name}`,
      description,
      url: productUrl,
      images: product.thumbnail ? [product.thumbnail] : [],
      type: "website",
    },
  }
}

const ProductMetaTags = ({
  product,
  region,
}: {
  product: Awaited<ReturnType<typeof listProducts>>["response"]["products"][number]
  region: { currency_code: string }
}) => {
  const variants = getPricedVariants(product)
  const cheapest = variants.reduce<(typeof variants)[number] | undefined>(
    (min, variant) =>
      !min ||
      variant.calculated_price!.calculated_amount! < min.calculated_price!.calculated_amount!
        ? variant
        : min,
    undefined
  )
  const currency = region.currency_code.toUpperCase()
  const amount = cheapest?.calculated_price?.calculated_amount?.toFixed(2)

  return (
    <>
      <meta property="og:type" content="product" />
      {amount ? (
        <>
          <meta property="product:price:amount" content={amount} />
          <meta property="product:price:currency" content={currency} />
          <meta property="og:price:amount" content={amount} />
          <meta property="og:price:currency" content={currency} />
        </>
      ) : null}
      <meta
        property="product:availability"
        content={variants.some(isVariantInStock) ? "in stock" : "out of stock"}
      />
    </>
  )
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const region = await getRegion(params.countryCode)
  if (!region) notFound()

  const product = await listProducts({
    countryCode: params.countryCode,
    queryParams: { handle: params.handle },
  }).then(({ response }) => response.products[0])
  if (!product) notFound()

  const origin = await getSiteOrigin()
  const structuredData = buildProductStructuredData({
    product,
    region,
    countryCode: params.countryCode,
    productUrl: `${origin}/${params.countryCode}/products/${product.handle}`,
  })

  return (
    <>
      <ProductMetaTags product={product} region={region} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(structuredData) }}
      />
      <ProductDetailBody countryCode={params.countryCode} handle={params.handle} />
    </>
  )
}
