# Storefront architecture, as it is before the migration

Facts read from `apps/storefront` at commit `a0434d8` (branch `main`), then
`feat/ui-migration`. Everything below was verified in the files named.

## Stack

| Item | Value | Source |
| --- | --- | --- |
| Framework | Next.js 16.3.8, App Router, Turbopack dev server | `package.json`, `next.config.js` |
| React | 19.0.5 | `package.json` |
| Styling | Tailwind 3.4.19 via PostCSS + `@medusajs/ui-preset` | `postcss.config.js`, `tailwind.config.js` |
| Data | `@medusajs/js-sdk` 2.23.1 wrapped in `src/lib/config.ts` | `src/lib/config.ts` |
| Search | `@medusajs/instantsearch-adapter` + `instantsearch.js` + `react-instantsearch` on `/store/search` | `src/lib/search-client.ts` |
| Payment SDKs | `@stripe/*`, `@adyen/adyen-web`, Cashfree Drop-in v3 (script) | `package.json`, `src/modules/checkout/components` |
| Package manager | pnpm 10.11.1 (root `packageManager`) | root `package.json` |

`@medusajs/ui` is **not imported anywhere** in `src` (0 matches). Only
`@medusajs/ui-preset` is referenced, by `tailwind.config.js`. `@medusajs/icons`
is imported 25 times. `@headlessui/react` 12 times.

## Routing

```
src/app
  layout.tsx                       root html/body, imports styles/globals.css
  not-found.tsx                    global 404
  robots.ts, sitemap.ts             metadata routes
  opengraph-image.jpg, twitter-image.jpg
  proxy.ts                         (this version places middleware in src/proxy.ts)
  api/payment-return/route.ts      Stripe/redirect return handler
  buy/[items]/route.ts             agent-friendly direct checkout entry
  llms.txt/route.ts                agent index
  .well-known/ucp/route.ts         UCP discovery
  ucp/...                          UCP/MCP endpoints
  [countryCode]
    (checkout)/layout.tsx          minimal header: back to cart + store name
    (checkout)/checkout/page.tsx   server component; PaymentWrapper + form + summary
    (checkout)/not-found.tsx
    (main)/layout.tsx              <Nav/>, CartMismatchBanner, FreeShippingPriceNudge, <Footer/>
    (main)/page.tsx                home: <Hero/>, FeaturedProducts (collections rail)
    (main)/account/...             @dashboard + @login parallel routes
    (main)/cart/page.tsx           cart page, add/resume route handlers
    (main)/categories/[...category]  category listing (search adapter template)
    (main)/checkout/cashfree-return  Cashfree return page
    (main)/collections/[handle]    collection listing
    (main)/contact, privacy, returns, shipping, terms   policy pages
    (main)/order/[id]/confirmed    confirmation
    (main)/order/[id]/transfer/[token]/{,accept,decline}  order transfer
    (main)/products/[handle]       product detail; also /markdown variant
    (main)/reset-password, verify-account
    (main)/search                  server-rendered search results
    (main)/store                   "All products" (search adapter template)
```

There is **no `/shop`, no `/craft`, no `/faq`, no `/care`, no `/help`, no
`/collections` index, no `/login` page** — login lives inside
`/account` via the `@login` parallel slot.

### Region routing

`src/proxy.ts` is the middleware. It fetches `/store/regions` (1 h cache keyed
by the `_medusa_cache_id` cookie), maps country → region, and:

- `/{validCountry}/...` → passes through;
- `/` → **rewrites** to `/{defaultCountry}` (no redirect, for crawlers);
- any other path → 307 redirect to `/{country}/{path}`.

`NEXT_PUBLIC_DEFAULT_REGION` defaults to `in`. The matcher excludes
`api|ucp|buy|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp`.

## Data flow

All data access is server-side, in `src/lib/data/*` which is
`"use server"` where it mutates. No client-side Medusa SDK calls except through
server actions.

| File | Responsibility |
| --- | --- |
| `config.ts` | SDK singleton; wraps `fetch` to attach `x-medusa-locale` |
| `cookies.ts` | `_medusa_jwt` (auth), `_medusa_cart_id`, `_medusa_cache_id`, `_medusa_pending_customer`; `getCacheTag`, `getCacheOptions`, `getAuthHeaders` |
| `regions.ts` | `listRegions`, `retrieveRegion`, `getRegion(countryCode)` with a process-local map |
| `products.ts` | `listProducts` (fields include `*variants.calculated_price,+variants.inventory_quantity`), `listProductsWithSort` (fetch 100, sort in process, paginate) |
| `collections.ts` | `retrieveCollection`, `listCollections`, `getCollectionByHandle` |
| `categories.ts` | `listCategories`, `getCategoryByHandle` |
| `cart.ts` | `retrieveCart`, `getOrSetCart`, `updateCart`, `addToCart`, `updateLineItem`, `deleteLineItem`, `setShippingMethod`, `initiatePaymentSession`, `applyPromotions`, `setAddresses` (server action that redirects to `?step=delivery`), `placeOrder` (completes cart, clears cart cookie, redirects to `/{cc}/order/{id}/confirmed`), `updateRegion`, `listCartOptions` |
| `customer.ts` | `retrieveCustomer`, `updateCustomer`, `signup`, `login`, `confirmEmailVerification`, `requestPasswordReset`, `resetPassword`, `updatePassword`, `signout`, `transferCart`, address CRUD |
| `orders.ts` | order list/detail for the account area |
| `fulfillment.ts` | `listCartShippingMethods` |
| `payment.ts` | `listCartPaymentMethods` |
| `cashfree.ts`, `adyen.ts` | server actions for those providers |
| `store-policies.ts`, `locales.ts`, `locale-actions.ts`, `onboarding.ts`, `variants.ts` | supporting |

### Caching

`getCacheTag(kind)` returns `kind-<cacheId>`; `getCacheOptions(kind)` returns
`{ tags: [tag] }`. Fetches are `cache: "force-cache"`. Mutations call
`revalidateTag(tag, { expire: 0 })` for `carts`, `fulfillment`, `orders`,
`products`, `regions`, `collections`, `categories` as appropriate.

`products/[handle]` and the home page are `dynamic = "force-static"` with
`revalidate = 60`.

### Cart cookie

`_medusa_cart_id`, httpOnly, `sameSite: "lax"` (deliberate: a returning
redirect-based payment must still present the cart), 7 days.
`placeOrder` and the Cashfree return page clear it.

### Auth cookie

`_medusa_jwt`, httpOnly, `sameSite: "lax"`, 7 days. `getAuthHeaders()` reads it
and returns `{ authorization: "Bearer …" }` or `{}`.

## Checkout: what actually exists

The starter's checkout is **step-driven by a `?step=` search param**, not a
multi-page flow:

| Step (`?step=`) | Component | Medusa calls |
| --- | --- | --- |
| `addresses` (default) | `checkout/components/addresses` + `shipping-address` + `billing_address` | `setAddresses` → `PUT /store/carts/{id}` with shipping/billing/email, then redirects to `?step=delivery` |
| `delivery` | `checkout/components/shipping` (18 KB) | lists cart shipping options, `setShippingMethod`; re-quotes when items change; shows Delhivery estimates, unserviceable and fallback states |
| `payment` | `checkout/components/payment` | `listCartPaymentMethods`, `initiatePaymentSession` for Stripe-like and Cashfree |
| `review` | `checkout/components/review` + `payment-button` | `placeOrder` (or provider-specific button: Stripe confirm, Adyen, Cashfree Drop-in, manual COD) |

Payment provider handling is already provider-agnostic:
`src/lib/constants.tsx` has `isStripeLike`, `isAdyen`, `isCashfree`,
`isManual`, `getPaymentInfo`. Cashfree renders the Drop-in v3 script, waits for
`paymentSessionId`, then a server action re-checks status and completes the
cart.

## Storefront features that must keep working

- region/country routing and region-scoped calculated prices
- variant selection (`?v_id=` sync), stock/availability
- add to cart, quantity update, line removal, promo codes, cart totals
- the four checkout steps above, all providers, Cashfree, COD
- register / login / verify / reset password / logout
- account: overview, profile (name, email, phone, password, billing address),
  addresses, orders list, order detail, order transfer
- search: nav drawer (InstantSearch) and `/search` server page
- policies: shipping, returns, terms, privacy, contact
- SEO: canonical + hreflang, product OG, JSON-LD (org, website, product with
  merchant return policy), sitemap, robots
- agent surfaces: `/llms.txt`, `/buy/[items]`, `/ucp/*`, `.well-known/ucp`,
  product `.md` route
- 404 via `notFound()` in both route groups

## Gaps in the starter that the source UI expects

- No `/shop` listing route. Closest is `/store` (client InstantSearch).
- No order confirmation page that shows order details from the server; it
  exists and does show them (`order-completed-template`).
- No wishlist, reminders, saved payment methods, or a message-sending contact
  form (the backend has SMTP but no store-facing contact endpoint).
