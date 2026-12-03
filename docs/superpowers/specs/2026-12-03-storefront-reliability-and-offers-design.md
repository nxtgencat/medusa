# Storefront reliability, real offers, and the card/hero redesign

Date: 2026-12-03
Status: awaiting approval
Branch: `feat/ui-migration`

## Intent

Eight reported problems, four of which are one root cause each. The point of
this round is not to patch symptoms: the cart has two sources of truth, the
checkout has a payment button that renders nothing, the "free delivery" offer is
printed in eight places and enforced in none, and the catalogue's images live in
the storefront repository rather than in Medusa. Fixing those properly makes the
store honest and makes the admin the place where products and offers are edited.

The visual work (product cards, hero) is a restyle of existing sections against
two supplied reference images. It changes markup and spacing, not data.

## Goals

- The header badge and the cart drawer can never disagree, at any moment.
- Adding to cart opens the drawer. A toast appears only when something failed.
- The announcement offer, the cart's free-delivery progress, and the checkout's
  shipping price all derive from one Medusa promotion that actually applies.
- Checkout always offers a way to pay and place the order for every configured
  payment provider, including prepaid Cashfree.
- The header is sticky on every page, including account and static pages.
- Every product image is stored by Medusa's File Module, in RustFS, and the
  product record holds the storage URL.
- The database contains Srishti data only: no apparel demo products, no
  leftover carts or customers from the starter.
- Product cards and the home hero match the supplied references.

## Non-goals

- No wishlist. The reference card's heart is omitted rather than wired to
  nothing.
- No workflow or mutation added to the backend. The only backend addition is
  the read-only `/store/offers` route, which serves the promotion already in
  the database.
- No changes to `apps/backend/src/modules/{cashfree,delhivery,invoicing}` other
  than configuration required for the File Module.
- No visual redesign beyond the two named references.
- No attempt to make Delhivery serve an embargoed PIN.

## Constraints

- The backend is the source of truth for cart, offer, price and stock. The
  storefront never computes a total.
- `@medusajs/eslint-plugin` rules must pass; never disabled.
- Medusa's `StoreCollection` has no thumbnail; covers live in
  `metadata.cover`.
- Inventory is only mutated through the Admin API. Direct SQL on
  `inventory_level` desynchronises `raw_stocked_quantity`.
- Delhivery's serviceability answer is final: PIN 500081 and 500089 are
  returned with `remarks: "Embargo"` today.

## What is actually broken

### 1. Cart badge and drawer disagree

`Nav` reads `drawerCart()` and `cartItemCount()` in parallel and passes both
down. `Header` seeds `useState(initialCartCount)` once and never adopts a new
prop, so a server re-render with a new count is ignored. In parallel,
`CartDrawer` keeps rendering the `cart` prop it was given until the layout
re-renders. Two transports (a server action for the count, an RSC refresh for
the drawer) race each other.

Root cause: two independent snapshots of the same server state, one of them
write-once.

### 2. Cashfree review has no button

`payment-review.tsx` renders `<PaymentState>` *instead of* `<PaymentButton>`
when the provider is Cashfree. `PaymentState` starts with
`if (!payment || payment.state === "none") return null` and is never given an
`initial`, so on a fresh review step it returns nothing. There is no control to
pay with. The same file also never renders the COD button for Cashfree-free
providers when a pending session exists, and `PaymentState` is imported from a
component that expects a payment that does not exist yet.

Root cause: state display and the action that creates the state were treated as
alternatives rather than as two layers.

### 3. "Free delivery over ₹12,000" is enforced nowhere

The string appears in `brand.ts`, `announcement-bar.tsx`, `cart-drawer.tsx`,
`cart-body.tsx`, `checkout/layout.tsx`, the shipping page, the craft page and
the footer. No promotion exists with that threshold, and the Delhivery quote is
charged in full regardless of cart value.

Root cause: marketing copy was written before a promotion existed, and nothing
ties the copy to Medusa.

### 4. Images are not in Medusa

`seed-srishti.ts` writes `images: [{ url: "http://localhost:8000/media/..." }]`.
The bytes live in `apps/storefront/public`, so a product's photograph is a
property of the front-end build, not of the catalogue. Uploading in admin would
write to `apps/backend/static` and produce a different, inconsistent URL.

### 5. Sticky header

`header.tsx` uses `relative z-40`. The announcement bar scrolls away and the
header follows it.

### 6. Leftover starter data

Four apparel products (`sweatshirt`, `sweatpants`, `shorts`, `t-shirt`), 117
carts and 78 customers remain from the starter seed and test runs.

## Approaches considered

### Cart state

**A. One server snapshot in a provider (chosen).** One server component reads
the cart once and passes a single `CartSnapshot { lines, count, subtotalPaise }`
into a client provider placed above the header and drawer. Every mutation calls
a server action that returns the new snapshot, and the provider replaces its
state with that return value. The header badge and the drawer both read from the
provider.

B was a shared `router.refresh()` plus `useOptimistic`. Rejected: refresh is
async and unordered, so a fast second mutation can be overwritten by the first
one's response.

C was a client store (Zustand) hydrated from the server. Rejected: it is a second
source of truth by construction, which is the bug.

### Offer copy

**A. A read-only `/store/offers` route in the backend (chosen).** The route
resolves the promotion module, finds the active free-shipping promotion, and
returns the threshold, the code, and whether it is automatic. The storefront
fetches it with the publishable key like any other Store API read, caches it by
tag, and one module builds the sentence from it. Because the same promotion is
what Medusa applies to the cart, the copy cannot drift from the charge.

B was reading the Admin API from the storefront. Rejected: it would put admin
credentials in the storefront runtime, and the admin surface is not meant for
storefront reads.

C was region metadata holding the threshold. Rejected: metadata is not what
Medusa applies, so the two can still diverge, and it cannot express a
free-shipping promotion.

This is the one backend change in the round, and it is read-only: no workflow,
no mutation, no new data model. `apps/backend/src/api/store/offers/route.ts`
uses `MedusaRequest`/`MedusaResponse` and the promotion module's list method.

### Image storage

**RustFS with the S3 File Module (chosen).** A RustFS container on ports 9100
and 9101 (Medusa owns 9000), an `images` bucket, the S3 provider in
`medusa-config.ts` with `forcePathStyle: true`, and a seed that uploads each
local photograph through `POST /admin/uploads` before creating the product with
the returned URL.

Rejected: local provider (the user asked for S3), and committing URLs to files
in the storefront (today's state).

### Database reset

Full wipe of commerce data, then migrate, then seed. Not a partial delete:
leftover carts reference products that will no longer exist, and their presence
is what made the stale-inventory bug take an hour to find.

## Design

### Cart: one snapshot, one transport

`src/lib/data/cart-snapshot.ts` (server-only)

```ts
export type CartSnapshot = {
  id: string | null
  count: number
  subtotalPaise: number
  lines: DrawerLine[]
  currencyCode: string
}
export const cartSnapshot = async (): Promise<CartSnapshot>
```

It replaces `drawerCart` and `cartItemCount` and is derived from one
`retrieveCart` call, so `count` and `lines` are computed from the same array.

`src/modules/cart/context/cart-provider.tsx` (client) holds the snapshot and
exposes `{ snapshot, replace(snapshot), pending }`.

`src/modules/cart/actions/mutations.ts` (server) returns the new snapshot from
every mutation: add, update quantity, remove, clear. `revalidatePath("/",
"layout")` stays so server-rendered cart and checkout pages update.

`Header` and `CartDrawer` take no cart props; both read the provider.
`initialCartCount` and the `srishti:cart-updated` event are deleted. The
`useCartCount` hook and `actions/cart-count.ts` are deleted.

The provider additionally owns the drawer's open state, so "add to cart opens
the drawer" is a single call rather than a window event.

### Add to cart opens the drawer

`ProductCard`, `ProductPurchase` and the buy-now route call
`addToCart` through the provider:

```
try: snapshot = await addLine({ variantId, quantity })
     replace(snapshot); setDrawerOpen(true)
catch: toast.error(message)
```

No success toast anywhere. Failure toasts remain for add failures, quantity
failures and payment failures. The drawer itself confirms the result visually,
which is the feedback a toast was duplicating.

### Checkout payment

`payment-review.tsx` always renders the action for the selected provider, and
renders `PaymentState` above it as status, never instead of it:

```
<PaymentState cartId countryCode initial={payment} />
<PaymentButton cart />          // Cashfree, Stripe, Adyen, COD
```

`PaymentState` currently returns `null` whenever its `payment` prop is unset,
and `payment-review.tsx` never passes one, so the review step renders nothing
for Cashfree. The initial state is read on the server from
`GET /store/carts/:id/payment-status` (the only source of `StorePayment`;
a cart's payment collection does not carry it) and passed in. `PaymentState`
keeps rendering nothing only when the server says the state is `none`.

`PaymentButton` reads `payment_sessions[0]`; it is changed to select the
pending session, the same way `PaymentReview` does, so switching providers
cannot mount the wrong gateway.

`notReady` keeps requiring `billing_address`; the address step always sets it
(`same_as_billing` is a hidden default), so the guard stays and a test asserts
the button is enabled after a normal checkout.

If the server reports a pending payment, `PaymentState` explains it and offers
"Check status", and the pay button is not rendered — otherwise paying twice is
one click away. That rule lives in `payment-review.tsx` and is decided from
the server's state, not from the provider type.

### Offers from the promotion

`apps/backend/src/api/store/offers/route.ts` (new, read-only):

```ts
// GET /store/offers
// { offers: { kind: "free_shipping", threshold: number | null,
//             code: string | null, automatic: boolean }[] }
```

It resolves `Modules.PROMOTION`, lists active promotions whose application
method targets `shipping_methods`, reads the **`item_subtotal`** `gte` rule for
the threshold, and returns plain data. No admin credentials, no mutation,
publishable-key protected like the rest of the Store API.

### The offer, proven rather than assumed

Medusa 2.23 does not expose a numeric cart-total condition in the admin UI: the
five cart rule attributes offered are customer group, region, country, sales
channel and currency. The API accepts any path into the cart context, and the
module evaluates it with `pickValueFromObject`, so a spend threshold has to be
written by script.

`shipping_methods.subtotal` — the obvious-looking choice — is the **shipping
charge**, not the goods value, so it can never express "orders over ₹12,000".
`item_subtotal` is the goods value and evaluates correctly at cart level.

Verified against the running backend on a real cart:

| Cart | Goods | Shipping before | Discount | Shipping after | Promotions |
|---|---|---|---|---|---|
| 1 × Nataraja | ₹2,000 | ₹219 | ₹0 | ₹219 | — |
| 6 × Nataraja | ₹12,000 | ₹479 | ₹479 | ₹0 | `SHIPFREE` |

The ₹479 in the two right-hand columns is not a contradiction: Delhivery's
quote for six pieces is ₹479 (weight-based), the promotion refunds all of it,
and the cart's `shipping_total` becomes 0. The single-piece cart is quoted
₹219 and pays it.

The threshold rule is stored in major units (`12000`), matching the cart
context. The **route converts to paise** (`× 100`) so the storefront and
`formatMoney` never deal in two units. The creation and clean-up live in one
place: `scripts/install-free-shipping.ts` in the storefront, idempotent, run by
the reset and by the seed.

**The consequence for the admin:** the promotion is editable (value, status,
dates, whether it is automatic) but its spend threshold is a rule the admin UI
does not surface. That is recorded in `gaps.md` and in the script's comment, so
nobody hunts for a field that is not there.

`brand.shipping.freeThresholdPaise` is `200_000` (₹2,000) today and is the
number both cart progress bars use, so they currently unlock at ₹2,000 while
the banner says ₹12,000. The constant is deleted; the progress bars take the
offer's threshold, and render no progress bar at all when no offer exists.

`src/lib/data/offers.ts` (server-only, cached, tagged `offers`):

```ts
export type StoreOffer = {
  kind: "free_shipping"
  thresholdPaise: number | null   // null = no minimum
  code: string | null
  automatic: boolean
  label: string                   // "Free standard delivery on orders over ₹12,000."
  shortLabel: string              // "Free delivery over ₹12,000."
}
export const freeShippingOffer = async (): Promise<StoreOffer | null>
```

One module owns the sentence; the announcement bar, cart progress, checkout
footer and policy pages all call it, and the number is formatted with
`formatMoney`. When no offer exists they render nothing rather than a stale
number.

The seed creates that promotion, `SHIPFREE`, automatic, active, with the
threshold as an `item_subtotal` rule, so the store matches its copy from the
first run. The user can edit its value, status and dates in admin; the
threshold itself is set by the script because the admin form has no numeric
cart-total condition.

**Verification that it is enforced, not just announced:** a cart below the
threshold keeps Delhivery's charge; above it, the charge becomes zero through
the promotion's shipping-method discount. Asserted in a test against the real
backend.

### Delhivery embargo

No code change to the carrier. `classifyAvailability` and
`unserviceableMessage` already exist in `lib/checkout-shipping.ts` but are dead:
`shipping-options.tsx` never reads the quote's `reason` and prints its own
generic sentence. The fix is to wire the reason through those helpers, then
change the copy: an embargoed PIN is named, the courier is named, and the
customer is told what to do.

The cause is documented in `gaps.md` with the live API evidence, so this is not
reinvestigated later.

### Sticky header

The announcement bar is **not** sticky: it scrolls away, which is what a
dismissible strip should do. The header is `sticky top-0 z-40`, so it settles at
the top the moment the bar leaves. Scroll padding is added so `#` anchors are
not hidden behind it. A test scrolls on every main route and asserts the
header's computed `position` is `sticky` and its top edge is at 0.

### Files and images through RustFS

Compose gains a `rustfs` service:

- image `rustfs/rustfs:latest`
- API `9100:9000`, console `9101:9001`
- named volume `rustfs-data:/data`
- `RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY` from env

`medusa-config.ts`:

```
{ resolve: "@medusajs/medusa/file-s3", id: "s3", options: {
  file_url: process.env.S3_FILE_URL,
  access_key_id, secret_access_key, region: "us-east-1",
  bucket: process.env.S3_BUCKET ?? "srishti-media",
  endpoint: process.env.S3_ENDPOINT,
  additional_client_config: { forcePathStyle: true },
  acl: false,
}}
```

`file_url` is `http://localhost:9100/srishti-media`. `acl: false` because a
fresh RustFS bucket is not configured for canned ACLs; public read is granted
by a bucket policy in `create-bucket.ts`, which the upload test proved is
required (an object uploaded without it returns `AccessDenied` on an
anonymous `GET`).

`@aws-sdk/client-s3`, `@aws-sdk/lib-storage` and
`@aws-sdk/s3-request-presigner` are installed in `apps/backend` through pnpm.
The `file-s3` provider imports the AWS SDK but does not declare it in a way
pnpm exposes to the app, so without these three it fails at boot with a module
resolution error. Verified by starting the backend after installing them.

`apps/backend/src/scripts/create-bucket.ts` creates the bucket if missing and
applies the read policy. Verified end to end on this machine:

| Step | Result |
|---|---|
| `docker run rustfs/rustfs` on 9100/9101 | healthy, `/health/ready` 200 |
| create bucket + policy | `srishti-media` created, policy applied |
| `POST /admin/uploads` via Medusa's File Module | returns a RustFS URL |
| anonymous `GET` of that URL | 200, 123,301 bytes, identical to the source |

`POST /admin/uploads` takes multipart field name `files`, not a JSON base64
body: a base64 body fails with `request entity too large`.

The seed then does:

1. read `public/media/products/<handle>.jpg`
2. `POST /admin/uploads` with the file
3. create the product with `thumbnail` and `images[0].url` set to the returned
   URL

The storefront's `next.config.js` needs `images.remotePatterns` only if we use
`next/image`; we do not, so `<img>` is unaffected. The `public/media` copies
stay in git as the seed's source material, not as the served images.

### Database reset

The reset is one script, `scripts/reset-and-seed.ts`, run through the
storefront. It refuses to run without `--yes`.

1. **Stop the backend.** Dropping `public` under a live server leaves prepared
   statements and pooled connections pointing at dropped tables.
2. `docker exec dtc-postgres psql -U medusa -d medusa-backend -c "drop schema public cascade; create schema public;"`
   (`dtc-postgres` is the existing container; there is no Postgres service in
   the repo's compose, and the script does not create one.)
3. `cd apps/backend && pnpm exec medusa db:migrate` — migrations only.
4. Create the admin user.
5. Create a publishable key and link it to the Default Sales Channel.
6. **Write the new key into `apps/storefront/.env.local`** and into the
   running shell. Every Store API call fails with a publishable-key error
   otherwise, and the key is new after a wipe.
7. `pnpm run create:bucket` (RustFS bucket + public-read policy).
8. `pnpm run install:offer` (`SHIPFREE`).
9. `pnpm run seed:catalogue` (products, images uploaded to RustFS).
10. Assert: 12 products, 4 collections, 1 promotion, zero carts, zero
    customers, no handle in `["sweatshirt","sweatpants","shorts","t-shirt"]`.

The starter's own seeding must not reintroduce apparel: `initial-data-seed.ts`
is trimmed so `db:migrate` creates only store, region, currency, sales channel,
shipping profile and the API key — no products. That is what makes step 3 safe
to run before step 9.

**The reset is destructive and was approved without a dump.** It removes the
starter's apparel products, every cart and every customer.

### Product card and hero

Both are restyled to the references and keep their behaviour.

Card: rounded 16px white shell, pill badge top-left overlaying the photograph,
title in the display face at ~20px on the left with the price to its right at
the same optical weight, then a full-width dark red "Add to cart" button with a
bag glyph and a square outline button with a diagonal arrow beside it. No heart.
The photo well keeps its square aspect and velvet background.

Hero: two columns on the dark velvet ground, the eyebrow with its rule, the
headline at the reference size with "art." in gold italic, one paragraph, the
gold pill CTA and the underlined secondary link, the rotating framed sculpture
with its gold ring, the overlapping product plate at the lower edge, the
`01 / 09` counter with its rule and caption, the dash pagination on the right,
and the scrolling deity marquee along the bottom.

## Files touched

Backend: `medusa-config.ts`, `apps/backend/package.json`,
`src/api/store/offers/route.ts` (new), `docker-compose.yml` (new),
`.env.template`.

Storefront data: `lib/data/cart-snapshot.ts` (new), `lib/data/offers.ts` (new),
`lib/data/cart.ts` (mutations return snapshot), delete `lib/data/drawer-cart.ts`
and `lib/data/cart-count.ts`.

Storefront UI: `cart-provider.tsx` (new), `header.tsx`, `cart-drawer.tsx`,
`announcement-bar.tsx`, `product-card.tsx`, `product-purchase.tsx`,
`hero.tsx`, `checkout-view.tsx`, `payment-review.tsx`, `payment-state/index.tsx`,
`shipping-options.tsx`, `(checkout)/layout.tsx`, `footer-client.tsx`,
`static-page.tsx`, `craft/page.tsx`.

Scripts: `seed-srishti.ts`, `create-bucket.ts` (new),
`install-free-shipping.ts` (new), `reset-and-seed.ts` (new),
`fix-inventory.ts` (kept).

Tests: `e2e/baseline.spec.ts`, `e2e/responsive.spec.ts`, `e2e/helpers.ts`,
plus a new `e2e/commerce.spec.ts` for cart parity, drawer-on-add, prepay button,
offer enforcement, sticky header.

## Risks

- **Reset is destructive.** Everything in the database goes. The user chose
  this; the plan runs it explicitly and confirms before the drop.
- **RustFS is new infrastructure.** If the container is not up, uploads fail
  and the seed stops rather than writing broken URLs.
- **`/store/offers` is new backend surface**, but read-only: it resolves the
  promotion module and lists. It adds no workflow and no table.
- **Sticky header changes scroll offset for anchors**; scroll padding is part of
  the change, and the responsive test covers it.
- **Delhivery embargo is external.** The store will keep refusing those PINs;
  the change is only that it says so accurately.

## How success is checked

Every existing end-to-end spec (`baseline`, `responsive`, `account`, 28 tests)
plus the new `commerce.spec.ts` passes under
`cd apps/storefront && pnpm exec playwright test`. There is no `test:e2e`
script today; the plan adds none, because one command already runs them all.

1. Add a product: the drawer opens and both badge and drawer read `1`. Add
   another, remove one, change quantity: both always equal.
2. Checkout with Cashfree: "Pay and place order" is present on the review step
   and opens the modal.
3. A cart of ₹2,000 pays Delhivery's charge; a cart of ₹12,000 or more pays
   zero for shipping, and the banner says the same number.
4. Every product image URL begins with the RustFS endpoint and loads.
5. The header's computed `position` is `sticky` and its top edge is 0 after a
   scroll, on home, shop, product, collections, account, cart and policies.
6. The database has 12 products, 4 collections, and no apparel handles.
7. `pnpm exec tsc --noEmit`, `pnpm run lint` (zero warnings) and
   `pnpm run build` are clean. `tsc` has no script; a `typecheck` script is
   added so the check is one command rather than a remembered incantation.
