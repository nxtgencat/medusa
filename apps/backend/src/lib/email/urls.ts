/**
 * Every customer-facing link that goes into an email is built here, so a
 * deployment only has to set the storefront origin once and no subscriber
 * invents its own URL shape.
 */

/**
 * The storefront origin without a trailing slash.
 *
 * `STOREFRONT_URL` wins because it is explicit. The Cashfree return URL is the
 * fallback that already exists in every deployment, since checkout cannot work
 * without it. Returns undefined when neither is set, and callers then omit the
 * link rather than emailing a broken one.
 */
export function storefrontBase(): string | undefined {
  const base =
    process.env.STOREFRONT_URL ??
    process.env.CASHFREE_RETURN_URL?.split("/in/")[0]

  return base ? base.replace(/\/+$/, "") : undefined
}

/**
 * The reset-password page for a token.
 *
 * The token goes in the query string, not a path segment: it is a JWT and
 * contains dots and characters that are awkward to route on.
 */
export function resetPasswordUrl(token: string): string | undefined {
  const base = storefrontBase()

  if (!base) {
    return undefined
  }

  return `${base}/in/reset-password?token=${encodeURIComponent(token)}`
}
