import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"

const BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "in"

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now(),
}

/**
 * The publishable key for the middleware.
 *
 * Middleware runs before the app and cannot use the SDK's fetch wrapper, so it
 * resolves the key itself. It is read from the environment when set, and
 * otherwise fetched once from the backend — the same rule the SDK follows.
 * Without this, every page load sent an empty key and Medusa answered 400
 * before any page could render.
 */
let keyPromise: Promise<string | undefined> | null = null

async function resolvePublishableKey(): Promise<string | undefined> {
  const fromEnv = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  if (fromEnv) return fromEnv

  if (!BACKEND_URL) return undefined

  if (!keyPromise) {
    keyPromise = fetch(`${BACKEND_URL}/publishable-key`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return undefined
        const body = (await response.json()) as { key?: string | null }
        return body.key ?? undefined
      })
      .catch(() => {
        // The backend may still be starting. Try again next request rather than
        // caching the failure.
        keyPromise = null
        return undefined
      })
  }

  return keyPromise
}

async function getRegionMap(cacheId: string) {
  const { regionMap, regionMapUpdated } = regionMapCache

  if (!BACKEND_URL) {
    throw new Error(
      "proxy.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a NEXT_PUBLIC_MEDUSA_BACKEND_URL environment variable."
    )
  }

  if (
    !regionMap.keys().next().value ||
    regionMapUpdated < Date.now() - 3600 * 1000
  ) {
    const key = await resolvePublishableKey()

    // Fetch regions from Medusa directly: the JS SDK is built for the Node
    // request path, and this runs before the app does.
    const response = await fetch(`${BACKEND_URL}/store/regions`, {
      method: "GET",
      headers: key ? { "x-publishable-api-key": key } : {},
      next: {
        revalidate: 3600,
        tags: [`regions-${cacheId}`],
      },
      cache: "force-cache",
    })

    if (!response.ok) {
      // A deployment before the store is seeded has no region yet, and a 404
      // here is expected. Failing the request would take the whole storefront
      // down, so it falls through to an empty map and the default region, and
      // the next request after setup succeeds.
      if (response.status === 400 || response.status === 404) {
        return regionMapCache.regionMap
      }

      throw new Error(`Backend returned ${response.status}`)
    }

    const json = await response.json()

    const { regions } = json

    if (!regions?.length) {
      return new Map<string, HttpTypes.StoreRegion>()
    }

    // Create a map of country codes to regions.
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        regionMapCache.regionMap.set(c.iso_2 ?? "", region)
      })
    })

    regionMapCache.regionMapUpdated = Date.now()
  }

  return regionMapCache.regionMap
}

/**
 * Resolves the country code from the URL, falling back to the store default.
 * Not IP-based, so crawlers and AI agents get a stable redirect.
 */
async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  let countryCode

  const urlCountryCode = request.nextUrl.pathname.split("/")[1]?.toLowerCase()

  if (urlCountryCode && regionMap.has(urlCountryCode)) {
    countryCode = urlCountryCode
  } else if (regionMap.has(DEFAULT_REGION)) {
    countryCode = DEFAULT_REGION
  } else if (regionMap.keys().next().value) {
    countryCode = regionMap.keys().next().value
  }

  return countryCode
}

/**
 * Resolves the region's country code and keeps the URL in sync with it, so
 * every request reaches a route that has a region.
 */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.includes(".")) {
    return NextResponse.next()
  }

  const cacheIdCookie = request.cookies.get("_medusa_cache_id")
  const cacheId = cacheIdCookie?.value || crypto.randomUUID()

  const regionMap = await getRegionMap(cacheId)
  const countryCode = await getCountryCode(request, regionMap)

  // if the country code is available, use it, otherwise use the default region
  const country = countryCode || DEFAULT_REGION
  const firstPathSegment = request.nextUrl.pathname.split("/")[1]?.toLowerCase()
  const urlHasCountry = firstPathSegment === country.toLowerCase()

  // Serve the default region at "/" instead of redirecting, so agents and
  // crawlers get the storefront content directly from the root URL.
  if (urlHasCountry || request.nextUrl.pathname === "/") {
    const response = urlHasCountry
      ? NextResponse.next()
      : NextResponse.rewrite(new URL(`/${country}`, request.url))
    if (!cacheIdCookie) {
      response.cookies.set("_medusa_cache_id", cacheId, {
        maxAge: 60 * 60 * 24,
      })
    }
    return response
  }

  // if the url doesn't have the country, redirect to it
  const redirectPath =
    request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname
  const queryString = request.nextUrl.search || ""
  const redirectUrl = `${request.nextUrl.origin}/${country}${redirectPath}${queryString}`

  return NextResponse.redirect(redirectUrl, 307)
}

export const config = {
  // Route handlers that are served from the app root, not from a country
  // segment, must stay out of this matcher: the proxy would otherwise rewrite
  // them into `/{country}/...` and they would 404. `opengraph-image` and
  // `twitter-image` are generated by the metadata file convention.
  matcher: [
    "/((?!api|ucp|buy|_next/static|_next/image|opengraph-image|twitter-image|favicon.ico|favicon-32.png|apple-touch-icon.png|icon-192.png|icon-512.png|site.webmanifest|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}
