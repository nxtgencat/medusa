# Migrating the Srishti Artlier UI into the Medusa storefront

Branch: `feat/ui-migration` from `main`. The backend is untouched.

Status: **complete**. 82 end-to-end tests pass, types and lint are clean, the
build is green, and every page was compared side by side with the source UI at
390, 768 and 1440 px.

## Decisions taken with the owner

| # | Decision | Why |
| --- | --- | --- |
| D1 | The 12 sculpture products and 4 collections are created by a storefront-local script (`apps/storefront/scripts/seed-srishti.ts`) through the Admin API. Backend source untouched. | The backend seeds apparel only; the UI needs its real catalogue. |
| D2 | Checkout keeps the provider-agnostic payment wiring (Cashfree/Adyen/Stripe/manual), restyled into Srishti's steps. | Least risk to a working payment path; no hard-coded provider. |
| D3 | Account features Medusa cannot back (wishlist, reminders, saved payment methods) are omitted and recorded in `gaps.md`. | No dead controls. |
| D4 | The contact note form is replaced by real WhatsApp and email channels. | No store-facing message endpoint exists and the backend cannot change. |
| D5 | Package manager stays **pnpm**, as the repo declares. | Converting a pnpm workspace to Bun would risk the backend install for no benefit. Recorded as a deviation from the brief's Bun preference. |
| D6 | Tailwind stays on **v3.4**; the source's v4 tokens were expressed as v3 theme tokens and CSS variables. | The source uses no v4-only syntax that needs lying about; upgrading the whole pipeline is separate risk. |
| D7 | `@medusajs/ui-preset` removed, `@medusajs/icons` kept only for payment brand marks. | Nothing imports a Medusa UI component. |

## Phase log

### Phase 0 — research and baseline (commits `6b5afbb`, `83e976f`)
- `.agents/architecture.md` and `.agents/source-inventory.md` written from the
  actual trees.
- Local stack: Postgres container, backend seeded, storefront running.
- 22 Playwright tests captured the untouched starter's behaviour and passed
  before any UI change.
- Found and fixed pre-existing dependency drift: the install did not match
  `pnpm-lock.yaml`, and Tailwind 4 had been hoisted into a storefront that
  declares Tailwind 3, so `next dev` could not start.

### Phase 1 — foundation (`477550f`, `ffdc923`)
- Tokens for the whole source palette, radii, shadows, easing and the crimson
  velvet effect, in one stylesheet plus `tailwind.config.js`.
- The three faces self-hosted through `next/font/local` from the source's own
  woff2 files.
- Primitives ported one for one: Button, Field, Badge/Chip, Sheet, Accordion,
  Select, Dialog, QuantityStepper, Skeletons, states, Toaster, Reveal,
  LocalizedLink.
- Shell wired to Medusa: nav collections, cart badge and drawer, search, footer.
- Catalogue seed script; the backend's apparel demo products are set to draft,
  not deleted.

### Phase 2 — mapping
- `.agents/migration-map.md`: one row per source view with its target, the
  Medusa data it reads, the client state it needs, and status; plus the
  `## Flow reconciliation` tables for checkout, auth, cart mutations, addresses
  and order status.

### Phase 3 — pages (`b280832`, `7089d01`, `a711c2b`, `91f59f0`)
Home → shop/collections/search → product → cart → checkout → account →
confirmation → content → 404, each connected to Medusa and verified before
moving on. The starter UI was deleted with the pages that replaced it.

### Phase 4 — brand (`8feabcc`, `62584fd`)
Generated OG card from the brand constants, real site metadata, icons, manifest,
theme colour, branded copy throughout, and a sweep that leaves no starter or
placeholder string.

### Phase 5 — remove the old
Dead starter modules, pages and utilities deleted; unused packages removed with
`pnpm remove`; knip run and its real findings fixed. The three files knip still
reports are the Playwright setup project and the two comparison scripts.

## What changed, by the numbers

| Kind | Detail |
| --- | --- |
| Pages migrated | 20 routes (home, shop, collections index and detail, product, search, cart, checkout, 4 account pages, auth, reset, verify, confirmation, craft, contact, 7 policies, 404) |
| Components deleted | the starter's common, skeletons, store, categories, products, policies, shipping, search, cart, checkout, account, order, home and layout modules |
| Dependencies added | lucide-react, radix-ui, vaul, sonner, gsap, @gsap/react, class-variance-authority, tailwind-merge, zod, @playwright/test, tsx, knip |
| Dependencies removed | @medusajs/ui-preset, tailwindcss-radix, @headlessui/react, @radix-ui/react-accordion, @radix-ui/react-slider, instantsearch.js, react-instantsearch, @medusajs/instantsearch-adapter, qs, pg, react-country-flag, and their type packages |

## Bugs found and fixed during verification

| Bug | Cause | Fix |
| --- | --- | --- |
| Every price showed a hundredth of its value (₹30 for ₹3,000) | Medusa's `calculated_amount` is in major units; the source's arithmetic is in paise | One converter in `lib/catalog/product.ts` |
| Cart totals were all zero | Medusa needs `+item_subtotal`, `+discount_total`, `+shipping_total`, `+tax_total`, `+total` requested explicitly | Added to the cart field set |
| A cart line claimed "no longer available" | the cart's variant payload does not carry `inventory_quantity`; the check read a field that was not there | only treat a line as gone when the variant is absent |
| The delivery step looped forever and never showed options | the quote server action called `revalidatePath` on its own page, which re-rendered and re-ran the quote effect | a quote is a read: it no longer revalidates |
| The delivery step could also re-quote forever without a page loop | the effect depended on arrays that are new objects every render | keyed on option ids and cart lines |
| `/opengraph-image` returned 404 | the country proxy rewrote it into `/{country}/...` | excluded the metadata image routes from the matcher |
| The order confirmation showed raw starter markup | it still used the starter template | rebuilt on the template design with real order data |
| The OG card rendered in a fallback font | `ImageResponse` rejects woff2 | uses the system serif stack and says so |
| Every account sub-page had no page-specific heading | the shell's heading was the only h1 | each page keeps its own heading; the shell labels the section |

## What still needs the owner

- Legal pages, contact details, GSTIN and address need review (`gaps.md`).
- Promotions: none exist, so the coupon field can only error today.
- Wishlist, reminders, saved payment methods and a contact endpoint need backend
  work; each is scoped in `gaps.md`.
- Logo and favicon originals: the source ships PNG only.
