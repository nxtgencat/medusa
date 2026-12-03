import { sdk } from "@lib/config"
import { listRegions } from "@lib/data/regions"
import { getSiteOrigin, listCountryCodes } from "@lib/util/site"
import type { MetadataRoute } from "next"

const STATIC_PATHS = [
  "",
  "/shop",
  "/collections",
  "/craft",
  "/faq",
  "/shipping",
  "/returns",
  "/care",
  "/terms",
  "/privacy",
  "/contact",
  "/help",
]
const PAGE_SIZE = 200

type Page<T> = { items: T[]; count: number }

async function listAll<T>(fetchPage: (offset: number) => Promise<Page<T>>) {
  const all: T[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { items, count } = await fetchPage(offset)
    all.push(...items)
    if (offset + PAGE_SIZE >= count || !items.length) {
      return all
    }
  }
}

type Entry = { handle?: string | null; updated_at?: string | Date | null }

/**
 * The sitemap is generated on demand, not baked at build time.
 *
 * A static build ran these catalogue queries during `next build`, which fails
 * whenever the backend is not reachable from the build machine — a normal
 * situation in CI and in a Docker image built before the API exists. It also
 * froze the product list at build time, so a newly added product never appeared
 * until the next deploy.
 *
 * With this, the route runs per request and keeps a short cache. The catalogue
 * is public, so a stale sitemap for a few minutes is harmless.
 */
export const dynamic = "force-dynamic"
export const revalidate = 300

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const query = { fields: "handle,updated_at", limit: PAGE_SIZE }

  try {
    const [origin, regions, products, collections] = await Promise.all([
      getSiteOrigin(),
      listRegions(),
      listAll<Entry>((offset) =>
        sdk.store.product
          .list({ ...query, offset })
          .then((res) => ({ items: res.products, count: res.count }))
      ),
      listAll<Entry>((offset) =>
        sdk.store.collection
          .list({ ...query, offset })
          .then((res) => ({ items: res.collections, count: res.count }))
      ),
    ])

    const toEntries = (base: string, prefix: string, items: Entry[]) =>
      items
        .filter((item) => item.handle)
        .map((item) => ({
          url: `${base}/${prefix}/${item.handle}`,
          lastModified: item.updated_at ? new Date(item.updated_at) : undefined,
        }))

    return listCountryCodes(regions).flatMap((countryCode) => {
      const base = `${origin}/${countryCode}`
      return [
        ...STATIC_PATHS.map((path) => ({ url: `${base}${path}` })),
        ...toEntries(base, "products", products),
        ...toEntries(base, "collections", collections),
      ]
    })
  } catch {
    // The storefront must serve pages even when the catalogue is unreachable;
    // a sitemap is not a reason to fail the request. The static paths are
    // still useful to a crawler.
    const origin = await getSiteOrigin().catch(() => process.env.NEXT_PUBLIC_BASE_URL ?? "")
    return STATIC_PATHS.map((path) => ({ url: `${origin}/in${path}` }))
  }
}
