import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

/**
 * The store's publishable API key.
 *
 * A publishable key is public by design: the storefront sends it in a header
 * from the browser on every catalogue request. It is not a secret, and hiding
 * it behind an admin session created a bootstrapping problem — the storefront
 * needed the key at build time, but the key only exists after the backend has a
 * database, so a fresh deployment could not build or start.
 *
 * Returning it here lets the storefront resolve it at run time and removes that
 * ordering entirely.
 *
 * The route sits outside /store so it does not itself require the key.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const apiKeyService = req.scope.resolve(Modules.API_KEY)

  const keys = await apiKeyService.listApiKeys(
    { type: "publishable" },
    { take: 1 }
  )

  const key = keys[0]

  if (!key) {
    // A deployment before the store is seeded. The storefront treats this as
    // "no key yet" and shows an empty catalogue rather than failing.
    res.status(404).json({ key: null, reason: "no publishable key exists yet" })
    return
  }

  res.setHeader("cache-control", "public, max-age=60")
  res.json({ key: key.token })
}
