# Storefront — Srishti Artlier on Medusa

The Next.js storefront for the Srishti Artlier shop: a Medusa v2 backend behind
a storefront whose design is the separately built Srishti UI, migrated page for
page. Every price, product, cart, order and customer comes from Medusa; there is
no mock data, no `localStorage` cart and no second source of truth.

## Run

From the repo root, with the backend running on :9000:

```bash
pnpm install
pnpm run storefront:dev        # http://localhost:8000
```

Environment lives in `.env.local`; `.env.template` documents every variable,
including the two the catalogue seed needs.

```bash
# once, to create the twelve sculptures and four collections
cd apps/storefront
MEDUSA_ADMIN_EMAIL=... MEDUSA_ADMIN_PASSWORD=... pnpm run seed:catalogue
```

## Checks

```bash
cd apps/storefront
pnpm exec tsc --noEmit     # types
pnpm run lint              # eslint, zero warnings
pnpm run build             # production build
pnpm exec playwright test  # e2e against the running stack
```

The end-to-end suite runs against a live backend and storefront. It registers
its own customer, places real orders and quotes real courier rates, so it needs
both servers up and a seeded catalogue.

```bash
node scripts/compare-shots.mjs   # source UI vs this storefront, 3 widths
node scripts/contact-sheet.mjs home shop product   # side-by-side sheets
```

## Structure

```text
apps/storefront
├── e2e/                        Playwright: baseline, account, responsive
├── public/
│   ├── media/brand/            wordmark and mark (from the source UI)
│   ├── media/products/         the twelve product photographs
│   ├── media/posters/          larger editorial photographs
│   ├── favicon-32.png, apple-touch-icon.png, icon-*.png
│   └── site.webmanifest
├── scripts/
│   ├── seed-srishti.ts         creates the catalogue through the Admin API
│   ├── compare-shots.mjs       source vs migrated captures
│   └── contact-sheet.mjs       builds the side-by-side images
└── src/
    ├── app/
    │   ├── layout.tsx          fonts, metadata, theme colour, manifest
    │   ├── opengraph-image.tsx generated social card from brand constants
    │   ├── robots.ts, sitemap.ts
    │   ├── api/payment-return/ Stripe-style return handler
    │   ├── buy/, ucp/          agent-friendly entry and UCP endpoints
    │   ├── proxy.ts            country routing (region per request)
    │   └── [countryCode]/
    │       ├── (main)/         header+footer shell: home, shop, collections,
    │       │                   products, search, cart, craft, contact,
    │       │                   policies, account, order confirmation, 404
    │       └── (checkout)/     minimal checkout shell
    ├── lib/
    │   ├── brand.ts            name, contact, shipping and returns rules
    │   ├── fonts.ts            Marcellus, Tiro Devanagari, Hanken Grotesk
    │   ├── catalog/            product → view mappers (price, card, detail)
    │   ├── data/               server data functions (SDK calls, cookies)
    │   ├── util/               site origin, money, sorting, search helpers
    │   └── checkout-shipping.ts  quote classification and messages
    ├── modules/
    │   ├── design/             Button, Field, Badge, Sheet, Accordion, Select,
    │   │                       Dialog, QuantityStepper, Skeletons, states,
    │   │                       Toaster, Reveal, LocalizedLink
    │   ├── layout/             announcement, header, mega panel, cart drawer,
    │   │                       search modal, footer, nav
    │   ├── home/               hero, sanctums, featured, craft, quote, dock
    │   ├── catalog/            listing, filters, pagination, product card
    │   ├── product/            detail page and purchase panel
    │   ├── cart/               cart page and its server actions
    │   ├── checkout/           four steps, shipping quote, payment review,
    │   │                       Cashfree and Adyen buttons
    │   ├── account/            auth forms, shell, overview, orders, addresses,
    │   │                       profile, reset, verify, adapter actions
    │   ├── order/              confirmation, diya, petals, timeline, transfer
    │   └── content/            the policy page template
    ├── styles/
    │   ├── globals.css         tokens, velvet effect, sanctums, reveals
    │   └── fonts/              the three faces, self-hosted
    └── types/
```

## How it fits together

**Data flows one way.** Server components call `lib/data/*`, which calls the
Medusa SDK. Client islands receive plain objects and call server actions for
mutations. Nothing fetches on the client.

**The URL is the state.** Listing filters, sort and page live in search params.
The checkout step is `?step=`. Refresh, back and deep links reproduce the page;
the server does the filtering.

**Medusa owns the workflow.** The template's four checkout steps are a view over
Medusa's operations: address on the address step, shipping method on the
delivery step, payment session on the payment step, cart completion on review.
Providers are whatever the backend returns; Cashfree, Adyen, Stripe and cash on
delivery each keep their own completion path.

**Prices are converted once.** Medusa's `calculated_amount` is in major units
while the store's arithmetic is in paise; `lib/catalog/product.ts` is the only
place that converts.

**Brand copy is central.** `lib/brand.ts` holds the name, contact details,
shipping threshold and returns window. Components read it rather than repeating
a string.
