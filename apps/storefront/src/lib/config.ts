import { getLocaleHeader } from "@lib/util/get-locale-header"
import Medusa, { FetchArgs, FetchInput } from "@medusajs/js-sdk"

// Defaults to standard port for Medusa server
let MEDUSA_BACKEND_URL = "http://localhost:9000"

if (process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL) {
  MEDUSA_BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
}

/**
 * The publishable key, resolved at run time.
 *
 * NEXT_PUBLIC_* values are compiled into the bundle, which made the key a
 * build-time dependency. A fresh deployment then needed the key before the
 * backend that creates it could run — and every change to the key meant a
 * rebuild. Fetching it from the backend once, on the server, removes both
 * problems: no build argument, no second deploy, and a redeploy of the
 * storefront is never needed to pick up a new key.
 *
 * The value is public by design; it is sent from the browser on every request.
 */
let keyPromise: Promise<string | undefined> | null = null

const loadPublishableKey = (): Promise<string | undefined> => {
  if (process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY) {
    return Promise.resolve(process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY)
  }

  if (!keyPromise) {
    keyPromise = fetch(`${MEDUSA_BACKEND_URL}/publishable-key`, {
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          return undefined
        }
        const body = (await response.json()) as { key?: string | null }
        return body.key ?? undefined
      })
      .catch(() => {
        // The backend may not be up yet on a cold start. Clearing the memo
        // means the next request tries again instead of caching the failure.
        keyPromise = null
        return undefined
      })
  }

  return keyPromise
}

export const sdk = new Medusa({
  baseUrl: MEDUSA_BACKEND_URL,
  debug: process.env.NODE_ENV === "development",
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
})

const originalFetch = sdk.client.fetch.bind(sdk.client)

sdk.client.fetch = async <T>(
  input: FetchInput,
  init?: FetchArgs
): Promise<T> => {
  const headers = init?.headers ?? {}
  let localeHeader: Record<string, string | null> | undefined
  try {
    localeHeader = await getLocaleHeader()
    headers["x-medusa-locale"] ??= localeHeader["x-medusa-locale"]
  } catch {}

  // Resolve the key lazily so a fresh deployment works with no build-time key,
  // and so a key created after the container started is picked up without a
  // rebuild.
  if (!headers["x-publishable-api-key"]) {
    const key = await loadPublishableKey()
    if (key) {
      headers["x-publishable-api-key"] = key
    }
  }

  const newHeaders = {
    ...localeHeader,
    ...headers,
  }
  init = {
    ...init,
    headers: newHeaders,
  }
  return originalFetch(input, init)
}
