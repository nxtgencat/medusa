# Source UI inventory: Srishti Artlier (vanilla React + Vite)

`SOURCE_UI = C:\Users\thesu\Space\Dev\si-1\sthapana`. Read-only. It is not
vanilla DOM JavaScript: it is React 19 + Vite 8 + Tailwind v4 + TypeScript,
with no SSR. Everything below is read from that tree.

## Stack the source implies

| Area | Source choice | Consequence for the migration |
| --- | --- | --- |
| Framework | React 19 + Vite, client-rendered SPA, React Router 8 | port to App Router server components |
| Styling | Tailwind v4 (`@tailwindcss/vite`), tokens in CSS `@theme` | storefront is Tailwind 3.4 → tokens must be expressed for v3 unless upgraded |
| Fonts | `@fontsource` Marcellus 400, Tiro Devanagari Hindi 400, Hanken Grotesk Variable | `next/font` |
| Icons | `lucide-react` only | same package (already available) |
| Motion | GSAP (`gsap`, `@gsap/react`) for the diya; CSS/IntersectionObserver for reveals | client leaves only |
| Overlays | Radix (`radix-ui` meta package) for accordion/select/dialog, `vaul` for sheets | package not currently installed |
| State | Zustand for cart/auth/ui/checkout drafts; TanStack Query for fixtures | replaced by server data + URL params |
| Forms | react-hook-form + zod | keep zod for validation, forms can stay server actions |
| Toasts | sonner | keep, restyled |
| Commerce data | local `src/data/*` fixtures in `localStorage` | replaced entirely by Medusa |

## Routes and pages

| Route | Page file | Sections / behaviour |
| --- | --- | --- |
| `/` | `pages/HomePage.tsx` | `HeroSanctum` (velvet hero, rotating featured photograph, 1/9 counter, dot pager), `SanctumMedallions` (4 circular collections), `FeaturedObjects` (4 cards on pearl), `CraftProcess` (4 numbered stages), `QuoteBanner` (velvet quote), `ContactDock` (floating, appears after hero) |
| `/shop` | `pages/ShopPage.tsx` → `ListingHeader` + `ListingView` | 12-per-page grid, filter column (price bands, in-stock), sort select, chips, numbered pagination, mobile filter sheet |
| `/collections/:slug` | `pages/CollectionPage.tsx` | same listing scoped to a collection + "About this collection" pearl panel |
| `/product/:slug` | `pages/ProductPage.tsx` | square photograph left (sticky), breadcrumb, deva name, title, line, price, stock badge, quantity stepper + add, accordions (material, care, shipping, returns), story, related grid, mobile sticky add bar |
| `/craft` | `pages/CraftPage.tsx` | velvet header, promise trio, four stages on pearl, three featured pieces, packing section |
| `/contact` | `pages/ContactPage.tsx` | header, three contact cards (WhatsApp/email/hours), studio card, note form (toast only), bottom CTA band |
| `/search` | `pages/SearchPage.tsx` | debounced query in URL, results grid, collection chips, empty/error states |
| `/cart` | `pages/CartPage.tsx` → `CartView` | free-delivery progress, line rows, order note, summary card, coupon field, checkout CTA |
| `/checkout` | `pages/CheckoutPage.tsx` | 4 collapsible steps: contact → address+delivery → delivery method → payment/review; sticky `OrderSummary` |
| `/order/:id` | `pages/OrderConfirmationPage.tsx` | diya GSAP moment, petals, order card + copy, status timeline, items, totals, address, dispatch, print |
| `/login` | `pages/LoginPage.tsx` | phone → OTP → email phases; side panel "Why sign in" |
| `/account` | `AccountLayout` + `AccountPage` | breadcrumb, "Namaste", stat tiles, recent order, where to next |
| `/account/orders` | `pages/AccountOrdersPage.tsx` | filter pills, order cards, compact timeline, details/reorder/receipt |
| `/account/orders/:id` | `AccountOrderDetailPage.tsx` | status timeline, items+bill, address, invoice stub |
| `/account/addresses` | `AccountAddressesPage.tsx` | list + add/edit dialog + delete |
| `/account/mandir-list` | `AccountMandirListPage.tsx` | saved items (wishlist) |
| `/account/reminders` | `AccountRemindersPage.tsx` | occasion reminders |
| `/account/profile` | `AccountProfilePage.tsx` | name/email form, sign out |
| `/account/payments` | `AccountPaymentsPage.tsx` | saved UPI handles |
| `/account/help` | `AccountHelpPage.tsx` | help links |
| `/faq` `/shipping` `/returns` `/care` `/terms` `/privacy` `/help` | `pages/StaticPage.tsx` | one template, per-page copy object, gold rule, sections |
| `*` | `NotFoundPage.tsx` | dark panel, flame glyph, single CTA |

## Shell components

- `Shell`: SkipLink, dismissible dark announcement bar, Header, main, Footer,
  MenuOverlay, SearchOverlay, CartDrawer.
- `Header`: wordmark, primary nav (Shop / Collections with mega panel / Our
  story), search button, saved-items heart, account, cart button with count
  badge, mobile menu button.
- `MegaPanel`: four collection links with cover thumbnails.
- `MenuOverlay`: full-screen white mobile menu, large display links, collection
  grid, WhatsApp + account.
- `SearchOverlay`: modal search with debounce, recent searches (localStorage),
  "often looked for", keyboard up/down, "see all results".
- `CartDrawer`: right sheet, free-delivery progress, lines with stepper, remove,
  subtotal, View cart / Checkout.
- `Footer`: velvet, wordmark, socials, hours/email, three link columns, payment
  chips, legal line.
- `CheckoutLayout`: minimal membership-free checkout header.
- `AccountLayout`: header + breadcrumb + 8-item account nav.

## Reusable UI primitives

`Button` (cva: primary/light/dark/outline/light-outline/ghost/link; sizes
sm/md/lg/icon), `Field`+`Input`+`Textarea`+`Select`, `Badge`+`Chip`,
`Sheet` (vaul), `Dialog` (Radix), `Accordion` (Radix), `Tabs` (Radix),
`Select` (Radix), `QuantityStepper`, `Price`, `Skeleton`, `EmptyState` +
`ErrorState`, `BackLink`, `SectionMark`, `Wordmark`/`BrandMark`,
`InstagramGlyph`, `Toaster` (sonner, unstyled).

## Design tokens (from `styles/tokens.css`)

| Role | Token | Value |
| --- | --- | --- |
| page | `landing` | `#ffffff` |
| pearl section | `sandal-50` | `#fbf8f4` |
| sandal | `sandal-100` | `#f6f0e8` |
| sandal-200 | | `#f0e6da` |
| sandal-300 | | `#ddd0c0` |
| body text | `clay-800` | `#2a1113` |
| secondary text | `clay-600` | `#6f5153` |
| primary | `kumkum-500` | `#94181a` |
| deep crimson | `kumkum-700` | `#5e0c0e` |
| gold text | `gold-700` | `#7e5410` |
| gold metal | `gold-500` | `#d4a038` |
| bright gold | `gold-300` | `#e8c882` |
| hero CTA | `saffron-500` | `#cda656` |
| hero CTA hover | `ember-400` | `#dfc073` |
| success | `tulsi-700` | `#2f4a3a` |
| hairline light | | `rgb(42 17 19 / 0.12)` |
| hairline dark | | `rgb(42 17 19 / 0.16)` |
| velvet base / vein / shadow / deep / lift / glow | | `#8e1618` / `#b11216` / `#4d0a0c` / `#380407` / `#c41a1e` / `#e0be74` |

Fonts:

- display: Marcellus, then Tiro Devanagari Hindi, serif
- deva: Tiro Devanagari Hindi
- sans: Hanken Grotesk Variable
- mono: system mono

Shape: card radius 16, inner 8, control 10, pill 999. Shadows `lit`,
`lit-hover`, `sandal`, `deep` (defined in tokens, used by cards, drawers,
dialogs).

Spacing: container max 87.5rem with 20 / 32 / 44 px gutters at base / md / xl.
Type scale observed in markup: 11, 12, 12.5, 13, 13.5, 14, 15, 16.5, 17,
18, 19, 20, 21, 22, 24, 26, 28, 30, 32, 34–78 px display sizes via `clamp()`.

## Motion

- `.reveal` / `.reveal-heading`: opacity + 12 px rise, 0.7–0.8 s
  `cubic-bezier(0.16,1,0.3,1)`, driven by IntersectionObserver, disabled under
  `prefers-reduced-motion`.
- `.crimson-velvet`: six layered radial gradients, blend modes, optional 34 s
  drift (`--alive`) disabled under reduced motion.
- Sanctum medallions: halo rotates 32° and disc scales 1.09 on hover; thumbs
  lift; pill fills crimson.
- Product card: lifts 4 px, border and shadow change, image scales 1.035.
- Hero: auto-advance every 6.5 s, dot pager, counter.
- Diya moment: GSAP timeline (glow, flame `back.out`, halo), reduced-motion
  short-circuits to done.
- Petal fall: ≤18 canvas petals, once, ≤4 s, off under reduced motion.
- Toasts: sonner, bottom-right, white card with 3 px accent rule.

## States the source defines

loading (skeletons for product grid and product page, "Looking…" in search),
empty (cart, saved items, orders, search, filters), error (`ErrorState` with
retry), not found (dedicated page), out of stock (badge + disabled add),
pending mutation (disabled buttons, spinner in place order), session (login
prompt blocks in account).

## Breakpoints used

Tailwind defaults with explicit `sm 640`, `md 768`, `lg 1024`, `xl 1280`.
Notable responsive switches: header nav at `lg`, hero two-column at `lg`,
listing filter column at `lg`, grid 2→3→4 at `sm/md/lg`, medallions 4→2 at
`1024`, account nav horizontal→vertical at `lg`.

## Assets

- brand: `public/media/brand/{mark,mark-full,wordmark,wordmark-full}.png`,
  `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`,
  `site.webmanifest`
- products: 12 photographs `public/media/products/<slug>.jpg`
- posters: 13 larger `public/media/posters/*.jpg`
- texture: `public/media/texture/crimson-fabric.jpg`
- no SVG logo file exists (PNG only), no favicon.svg

## Behaviours that must be reproduced

menus (mega panel, mobile overlay), drawers (cart, mobile filters), modals
(search, address dialog), carousels (hero rotation), filters (price band,
in-stock), sort, numbered pagination, chips, forms and validation (contact,
address, checkout, login), sticky add bar, sticky summary, accordions,
scroll reveals, diya timeline, petals, free-delivery progress, coupon apply,
order timeline states, toasts.
