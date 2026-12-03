import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

/**
 * Public: no admin session, no publishable key. This route exists precisely to
 * hand the key to a client that does not have one yet.
 *
 * `AUTHENTICATE = false` is what makes Medusa skip the `user` middleware. A
 * route outside `/admin` and `/store` is otherwise treated as admin-only.
 */
export const AUTHENTICATE = false

/**
 * The store's publishable API key.
 *
 * A publishable key is public by design: the storefront sends it in a header on
 * every catalogue request, so it is visible in any browser's network tab.
 * Treating it as a build-time secret meant a fresh deployment could not start —
 * the key only exists once the backend has a database, and the storefront
 * refused to boot without it.
 *
 * The storefront fetches this once at run time instead, which removes that
 * ordering: deploy the containers, run the setup script, and the next request
 * picks the key up. No rebuild, no second deploy.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  // The response is read cross-origin by the storefront's server, so it must be
  // readable from the storefront origin rather than only same-origin.
  const allowed = (process.env.STORE_CORS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
  const requestOrigin = req.headers.origin

  if (requestOrigin && allowed.includes(requestOrigin)) {
    res.setHeader("access-control-allow-origin", requestOrigin)
    res.setHeader("vary", "origin")
  }

  const apiKeyService = req.scope.resolve(Modules.API_KEY)

  const keys = await apiKeyService.listApiKeys(
    { type: "publishable" },
    { take: 1 }
  )

  const key = keys[0]

  if (!key) {
    res.status(404).json({ key: null, reason: "no publishable key exists yet" })
    return
  }

  res.setHeader("cache-control", "public, max-age=60")
  res.json({ key: key.token })
}
