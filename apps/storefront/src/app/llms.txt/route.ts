import { listCollections } from "@lib/data/collections"
import { listRegions } from "@lib/data/regions"
import { UCP_MCP_PATH, UCP_REST_BASE_PATH } from "@lib/ucp/ucp"
import {
  getDefaultCountryCode,
  getRequestOrigin,
  listCountryCodes,
  STORE_NAME,
} from "@lib/util/site"

/**
 * The agent index. It lists the pages this storefront actually serves: the
 * shop, the collection realms, search, the buying form and the policies. The
 * starter's `/store` and category routes are gone, so they are not advertised.
 */
export async function GET(request: Request) {
  const origin = getRequestOrigin(request)

  const [regions, { collections }] = await Promise.all([
    listRegions(),
    listCollections({ fields: "title,handle", limit: "50" }),
  ])

  const countries = listCountryCodes(regions)
  const base = `${origin}/${getDefaultCountryCode(regions)}`
  const currencies = Array.from(
    new Set(regions.map((r) => r.currency_code?.toUpperCase()).filter(Boolean))
  )

  const links = collections.map((c) => `- [${c.title}](${base}/collections/${c.handle})`)

  const body = `# ${STORE_NAME}

> Devotional sculptures, 3D printed and finished by hand. Ships to ${countries.length} ${
    countries.length === 1 ? "country" : "countries"
  }. Prices in ${currencies.join(", ")}.

URLs are prefixed with a two-letter country code that sets currency and pricing, for example \`${base}\`. Available country codes: ${countries.join(", ")}.

## Shop
- [All sculptures](${base}/shop)
${links.join("\n")}
- [Our story](${base}/craft)
- Search: ${base}/search?q={query}

## Buying
- Product pages contain an add-to-cart form that posts \`variant_id\` and \`quantity\` to ${base}/cart/add.
- Preselect a variant with \`?v_id={variant_id}\` on a product URL.
- Append \`.md\` to a product URL (or send \`Accept: text/markdown\`) for a Markdown version with variant IDs, prices and stock.
- Checkout link: ${origin}/buy/{variant_id}:{quantity},{variant_id}:{quantity}
- [Cart](${base}/cart)

## Policies
- [Shipping and packing](${base}/shipping)
- [Returns](${base}/returns)
- [Care guide](${base}/care)
- [FAQ](${base}/faq)
- [Terms of service](${base}/terms)
- [Privacy policy](${base}/privacy)
- [Contact](${base}/contact)

## For agents
- [Sitemap](${origin}/sitemap.xml)
- [UCP profile](${origin}/.well-known/ucp)
- UCP MCP endpoint: ${origin}${UCP_MCP_PATH}
- UCP REST endpoint: ${origin}${UCP_REST_BASE_PATH}
`

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  })
}
