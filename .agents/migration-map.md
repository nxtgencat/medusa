# Migration map

One row per source view. "Medusa data used" names the data function and the
field the UI renders. Status is updated as each page is verified.

## Views

| Source view / section | Target route or component | Medusa data used (function and field) | Client state needed | Status |
| --- | --- | --- | --- | --- |
| `Shell` (announcement, header, footer, overlays) | `modules/layout/templates/{nav,footer}`, `modules/layout/components/*` | `listCollections` → `handle,title,metadata`; `retrieveCart` → `items.quantity` | drawer/menu/search open flags, announcement dismissed | done, tested |
| `Header` primary nav + `MegaPanel` | `modules/layout/components/header.tsx`, `mega-panel.tsx` | `listCollections` → `title,handle,thumbnail` | mega hover state, mobile menu open | done, tested |
| `SearchOverlay` | `modules/layout/components/search-modal.tsx` + `modules/layout/actions/search.ts` | `listAllProducts({query})` → `title,handle,metadata.line,thumbnail`, `variant.calculated_price` | query, debounce, active index | done, tested |
| `CartDrawer` | `modules/layout/components/cart-drawer.tsx` | `drawerCart()` → `items.*`, `item_subtotal` | open flag, pending mutation | done, tested |
| `Footer` | `modules/layout/templates/footer/*` | `listCollections` → `title,handle`; brand constants for contact/legal | none | done, tested |
| `/` Hero (`HeroSanctum`) | `modules/home/components/hero.tsx` | `listAllProducts` filtered by `metadata.heroOrder` → `thumbnail`, `title`, `handle` | active slide index | done, tested |
| `/` Sanctums (`SanctumMedallions`) | `modules/home/components/sanctums.tsx` | `listCollections` → `title,handle,metadata,thumbnail`; product counts from `listAllProducts` | none (hover is CSS) | done, tested |
| `/` Featured (`FeaturedObjects`) | `modules/home/components/featured.tsx` | `listAllProducts` filtered by `metadata.featured` → price, image, title | none | done, tested |
| `/` Craft process | `modules/home/components/craft-process.tsx` | static copy (craft is editorial, not product data) | none | done, tested |
| `/` Quote banner | `modules/home/components/quote-banner.tsx` | static copy | none | done, tested |
| `/` Contact dock | `modules/home/components/contact-dock.tsx` | brand constants (WhatsApp/email/hours) | open flag, visibility after hero | done, tested |
| `/shop` listing | `app/[countryCode]/(main)/shop/page.tsx` + `modules/catalog/listing.tsx` | `listAllProducts` → all products, prices, `metadata`, stock | filter/sort/page from URL search params; mobile filter sheet open | done, tested |
| `/collections/:slug` | `app/[countryCode]/(main)/collections/[handle]/page.tsx` | `getCollectionByHandle`, `listCollectionProducts`, `collection.metadata` | chart of filters/sort/page in URL | done, tested |
| `/product/:slug` | `app/[countryCode]/(main)/products/[handle]/page.tsx` + `modules/product/*` | `retrieveProductByHandle` → `variants.calculated_price`, `variants.inventory_quantity`, `metadata.*`, `images`, `collection` | quantity, accordion open values, variant selection (URL `v_id`) | done, tested |
| `/craft` | `app/[countryCode]/(main)/craft/page.tsx` | `listAllProducts` (three featured) | none | done, tested |
| `/contact` | `app/[countryCode]/(main)/contact/page.tsx` | brand constants only; no message endpoint (see gaps.md) | none | done, tested |
| `/search` | `app/[countryCode]/(main)/search/page.tsx` | `listAllProducts({query})` | query from URL | done, tested |
| `/cart` | `app/[countryCode]/(main)/cart/page.tsx` + `modules/cart/*` | `retrieveCart` → `items`, `item_subtotal`, `discount_total`, `shipping_total`, `tax_total`, `total`, `promotions` | coupon input, pending mutations | done, tested |
| `/checkout` | `app/[countryCode]/(checkout)/checkout/page.tsx` + `modules/checkout/*` | `retrieveCart`, `listCartShippingMethods`, `listCartPaymentMethods`, `setAddresses`, `setShippingMethod`, `initiatePaymentSession`, `placeOrder` | active step (URL `step`), form state, pending submit | done, tested |
| `/order/:id` | `app/[countryCode]/(main)/order/[id]/confirmed/page.tsx` | `retrieveOrder` → `items`, `totals`, `shipping_address`, `payment_collections`, `fulfillments` | diya animation completion | done, tested |
| `/login` | `app/[countryCode]/(main)/account` `@login` slot | `login`, `signup`, `confirmEmailVerification`, `requestPasswordReset` | which form is shown, pending | done, tested |
| `/account` overview | `account/@dashboard/page.tsx` | `retrieveCustomer` → `orders`, `addresses`; `listOrders` | none | done, tested |
| `/account/orders` | `account/@dashboard/orders/page.tsx` | `listOrders` → `id, display_id, created_at, total, fulfillment_status, payment_status` | status filter | done, tested |
| `/account/orders/:id` | `account/@dashboard/orders/details/[id]/page.tsx` | `retrieveOrder` → items, totals, address, fulfillments, payment | none | done, tested |
| `/account/addresses` | `account/@dashboard/addresses/page.tsx` | `listCustomerAddresses`, `addCustomerAddress`, `updateCustomerAddress`, `deleteCustomerAddress` | dialog open, editing id | done, tested |
| `/account/profile` | `account/@dashboard/profile/page.tsx` | `retrieveCustomer`, `updateCustomer`, `updatePassword`, `requestPasswordReset` | per-form pending/error | done, tested |
| `/faq` `/shipping` `/returns` `/care` `/terms` `/privacy` `/help` | `app/[countryCode]/(main)/{faq,shipping,returns,care,terms,privacy,help}/page.tsx` | static brand copy; store policies read where Medusa has them | none | done, tested |
| `*` not found | `app/[countryCode]/(main)/not-found.tsx`, `(checkout)/not-found.tsx`, root `not-found.tsx` | none | none | done, tested |
| Invoices, invoices plugin | `account/@dashboard/orders/details/[id]` link | backend invoices plugin, if present | none | gap if plugin absent |

## Omitted source views

| Source view | Why | Recorded |
| --- | --- | --- |
| `/account/mandir-list` (wishlist) | no Medusa wishlist; source stored it in localStorage | gaps.md |
| `/account/reminders` | no Medusa reminders; source stored them in localStorage | gaps.md |
| `/account/payments` (saved UPI handles) | no Medusa saved payment methods for store customers | gaps.md |
| `/account/help` (duplicated help page) | the same content exists at `/help`; one canonical page | gaps.md |
| contact note form | no store-facing message endpoint and the backend cannot change | gaps.md |
| product reviews / ratings | not in the source UI, not in Medusa | not applicable |

## Flow reconciliation

### Checkout

The source has four collapsible steps. Medusa needs address, shipping method,
payment session, then cart completion. The UI keeps its four steps; each Medusa
call fires at the first step where its data exists.

| UI step (template) | Medusa operation(s) | When the call fires | State held client-side until then | Failure handling |
| --- | --- | --- | --- | --- |
| 1. Contact (name, mobile, optional email) | none on its own; the values are sent with the address update | on "Continue", stored in the form only | contact values | inline field validation; nothing is lost on failure |
| 2. Address and delivery | `updateCart` with `shipping_address`, `billing_address`, `email` (the starter's `setAddresses`) | on "Continue to delivery" | the form values | the action returns the Medusa error; it is shown at the step and the step stays open |
| 3. Delivery method | `listCartOptions`/`calculatePriceForShippingOption` on address change; `setShippingMethod` on continue | quote as soon as a 6-digit PIN exists; method on continue | selected option id | unserviceable or unpriced options render disabled with the reason and the step does not advance |
| 4. Payment and review | `listCartPaymentMethods`; `initiatePaymentSession` for gateway providers; `placeOrder` (cart complete) | provider list on entering the step; session when a provider is chosen; completion on "Place order" | selected provider | provider errors are shown in the step; a failed completion leaves the cart intact and the button re-enables |
| Review (read-back) | none of its own; it reads the cart totals | renders on step 4 | nothing | the order cannot be placed until address, shipping method and payment session exist, which the review derives from cart state rather than from client memory |

Step guards derive from the cart: the payment step is unreachable without a
shipping method because the review button is disabled by the same conditions
Medusa validates.

### Login and registration

| UI step (template) | Medusa operation(s) | When the call fires | State held client-side until then | Failure handling |
| --- | --- | --- | --- | --- |
| Sign in (email, password) | `login` (auth/customer/emailpass → JWT cookie) | submit | the form values | error message in the form; no cookie written |
| Register (name, email, password, phone) | `signup`, then `login`, then `updateCustomer` for the name/phone | submit | the form values | if the backend requires verification, the verification message replaces the form and no customer is created until the link is used |
| Forgot password | `requestPasswordReset` | submit | email | same neutral answer for unknown addresses |
| Reset password | `resetPassword` with the emailed token | submit on `/reset-password?token=` | password fields | expired token shows a link to request a new one |

### Cart mutations

| UI action (template) | Medusa operation(s) | When the call fires | State held client-side until then | Failure handling |
| --- | --- | --- | --- | --- |
| Add from product page or card | `addToCart` (creates the cart if missing) | click | quantity | the button shows pending; an error is shown beside it |
| Change quantity (drawer, cart) | `updateLineItem` | stepper change | the new quantity | the control is disabled while pending; on failure the row keeps its server quantity after revalidation |
| Remove line | `deleteLineItem` | remove control | line id | the row returns if the mutation fails |
| Apply promo code | `applyPromotions` | apply | the code string | the Medusa message is shown under the field and the cart is unchanged |

### Account addresses

| UI action (template) | Medusa operation(s) | When the call fires | State held client-side until then | Failure handling |
| --- | --- | --- | --- | --- |
| Add address | `addCustomerAddress` | save in the dialog | form values | the dialog stays open with the error |
| Edit address | `updateCustomerAddress` | save | form values | same |
| Delete address | `deleteCustomerAddress` | delete | address id | the row remains until revalidation confirms removal |

### Order status display

The source shows a five-stage timeline (placed, finishing, packed, dispatched,
delivered). Medusa records different states, so the timeline is built from
Medusa's own fields and never invents a stage.

| Template label | Medusa field | Rule |
| --- | --- | --- |
| Placed | `order.created_at` | always shown as done |
| Packed | `order.fulfillments[].created_at` | shown as done when at least one fulfillment exists |
| Dispatched | `fulfillment.shipped_at` or `order.fulfillment_status === "shipped"` / `"partially_shipped"` | done when a shipment left |
| Delivered | `order.fulfillment_status === "delivered"` | done when delivered |
| Cancelled | `order.status === "canceled"` | replaces the remaining stages |
| (omitted) | "Finishing" | Medusa has no production state, so the label is not rendered |

## Verification, by view

Every row above was checked in a real browser at 390, 768 and 1440 px. The
automated suite (`apps/storefront/e2e`) covers it:

| Area | Test | What it proves |
| --- | --- | --- |
| Home, shop, filters, search, 404 | `baseline.spec.ts` | the page renders, products come from Medusa, filter state survives a reload |
| Product detail | `baseline.spec.ts` | title, price and an enabled add button |
| Cart | `baseline.spec.ts` | add, quantity change, removal, badge count, invalid coupon leaves the cart intact |
| Checkout | `baseline.spec.ts` | guest checkout through address, live delivery quote, payment provider, review and order confirmation; refresh and back mid-flow keep the step |
| Account | `baseline.spec.ts`, `account.spec.ts` | register, sign in, sign out, overview, profile, address add/delete, order list |
| Policies and contact | `account.spec.ts` | every policy page renders; contact exposes only real channels |
| All views, three widths | `responsive.spec.ts` | the page's h1 renders and the document does not scroll sideways |
| Mobile menu, search, cart drawer | `responsive.spec.ts` | the interactions that only exist below `lg` |

Result: **82 tests pass**. `tsc --noEmit`, `eslint .` (zero warnings) and
`next build` all pass.

## Notes on the two-sided comparison

Captured with `scripts/compare-shots.mjs` into `screenshots/compare/` and
assembled with `scripts/contact-sheet.mjs`. Home, shop, product, craft, contact,
FAQ, shipping, returns and terms were compared at all three widths. The visible
differences, all intended:

- the wishlist heart is absent (no Medusa wishlist; see `gaps.md`);
- the source's line breaks in a few paragraphs differ by a character where the
  migrated page uses a `<br>`-free sentence and the browser wraps naturally;
- the craft promise trio uses three distinct lucide icons instead of the same
  sparkle three times;
- the contact page has no note form, which in the source only produced a toast;
- a product reads "Out of stock" when Medusa's inventory is exhausted, which is
  real data rather than a difference in design.
