# Plan: migrate the Srishti Artlier UI into the Medusa storefront

Branch: `feat/ui-migration` (from `main` @ `a0434d8`).

## Outcomes

1. Every Srishti page, section, component, style, font, icon, image and
   interaction exists in `apps/storefront`, visually equal at 390 / 768 / 1440.
2. All shop data comes from Medusa. No fixtures, no `localStorage` cart, no
   mock products.
3. Every Medusa capability listed in `.agents/architecture.md` still works.
4. Old starter UI deleted; the tree ends smaller than it started.
5. The backend is untouched.

## Decisions taken (with the owner)

| # | Decision | Why |
| --- | --- | --- |
| D1 | The 12 sculpture products and their 4 collections are created by a **storefront-local data script** (`apps/storefront/scripts/seed-srishti.ts`) that talks to the Admin API. Backend source untouched. | The backend has only apparel demo data; the UI needs a real catalogue. A script outside the backend satisfies both. |
| D2 | Checkout keeps the starter's provider-agnostic payment wiring (Cashfree/Adyen/Stripe/manual) and is restyled into Srishti's step design. | Least risk to a working payment path; no hard-coded provider. |
| D3 | Account features Medusa cannot back (wishlist/mandir list, reminders, saved payment methods) are **omitted** and recorded in `gaps.md`; their routes are not rendered. | "Never leave a dead control." |
| D4 | Contact note form: the backend has SMTP but no store-facing contact endpoint and the backend cannot change, so the form is replaced by real WhatsApp + mailto channels and a gap entry. | Honest, works today. |
| D5 | Package manager stays **pnpm**. The brief prefers Bun, but converting a pnpm workspace monorepo lockfile is a repo-wide change with no benefit to this task and would risk the backend install; documented as a deviation. Bun is not used. | The repo declares `packageManager: pnpm@10.11.1`; AGENTS.md requires using it. |
| D6 | Tailwind stays on **v3.4** for this migration. The source is Tailwind v4 but uses no v4-only syntax that cannot be expressed as v3 theme tokens; upgrading the storefront's whole Tailwind pipeline is a separate risk surface. Tokens are ported to `tailwind.config.js` + CSS variables. | Evidence: source utilities are standard; v4 features used are `@theme` and `@utility`, both replaceable. |
| D7 | `@medusajs/ui-preset` is **removed** once nothing in the migrated UI uses `ui-*` classes, per the brief. `@medusajs/icons` stays only where an icon is genuinely Medusa-specific (payment brand marks), replaced by `lucide-react` everywhere else. | 0 imports of `@medusajs/ui`. |

## Phase plan

### Phase 0 — research and baseline (this commit)
- `.agents/architecture.md`, `.agents/source-inventory.md` written.
- Local stack: Postgres container `dtc-postgres`, backend :9000 seeded, storefront :8000 running.
- Playwright baseline: `apps/storefront/e2e/baseline.spec.ts` covering browse,
  product detail with variant select, add/update/remove cart line, promo,
  region switch, register, login, logout, checkout (address → delivery →
  payment → place), confirmation, account profile/addresses/orders/detail, 404.
- `todo.md` created.
- Note the pre-existing drift: `node_modules` did not match `pnpm-lock.yaml`
  (extra packages, Tailwind 4 hoisted into the storefront). `pnpm install` was
  run; the only lockfile change is dropping a redundant override that was not
  in `package.json`. This is required to make the baseline reproducible.

### Phase 1 — foundation
- Theme tokens for Srishti in `tailwind.config.js` + `src/styles/tokens.css`.
- `next/font` for Marcellus, Tiro Devanagari Hindi, Hanken Grotesk.
- Install `lucide-react`, `radix-ui`, `vaul`, `sonner`, `class-variance-authority`,
  `tailwind-merge`, `zod`, `gsap`, `@gsap/react` in the storefront.
- Layout shell: announcement, header (nav, mega, search trigger, cart, mobile),
  footer, cart drawer, search modal, toasts.
- Verify baseline still passes.

### Phase 2 — mapping
- `.agents/migration-map.md` with one row per source view and a
  `## Flow reconciliation` table.

### Phase 3 — page by page
home → shop/collections/search → product → cart → checkout → account →
confirmation → static/policy → 404/error.
Per page: build, wire to Medusa, verify states, run baseline + new checks,
commit, delete the old equivalent.

### Phase 4 — brand
Logo, favicon, manifest, theme colour, metadata, copy, business details,
images, leftover sweep.

### Phase 5 — remove the old
Delete unreferenced starter modules, unused tokens, unused deps; run a
detector; final build/lint/tests; README; final report.

## Files to create (high level)

```
apps/storefront
  scripts/seed-srishti.ts                  Admin-API catalogue seed
  src/styles/tokens.css                    design tokens
  src/lib/brand.ts                         brand + business constants
  src/lib/design/*                         cn, money, reveal helpers
  src/modules/design/*                     Button, Field, Badge, Sheet, Accordion...
  src/modules/layout/...                   announcement, header, mega, mobile menu,
                                            search modal, cart drawer, footer
  src/modules/home/...                     hero, medallions, featured, craft, quote, dock
  src/modules/catalog/...                  listing, filters, card, pagination
  src/modules/product/...                  gallery, purchase, accordions, related
  src/modules/cart/...                     page view, line row, summary, coupon
  src/modules/checkout/...                 steps, address, delivery, payment, review
  src/modules/account/...                  nav, overview, orders, order, addresses, profile
  src/modules/content/...                  static pages, contact, craft
  src/app/[countryCode]/(main)/shop/page.tsx
  src/app/[countryCode]/(main)/craft/page.tsx
  src/app/[countryCode]/(main)/faq/page.tsx
  src/app/[countryCode]/(main)/care/page.tsx
  src/app/[countryCode]/(main)/help/page.tsx
  src/app/[countryCode]/(main)/collections/page.tsx
  apps/storefront/e2e/*.spec.ts            migrated-page tests
  gaps.md, README.md, todo.md
```

## Files to delete

- `src/modules/home/components/hero`, `featured-products`
- `src/modules/layout/components/medusa-cta`, `language-select`,
  `country-select` (replaced by a Srishti-styled region switch),
  `cart-mismatch-banner`, `free-shipping-price-nudge` (replaced)
- `src/modules/store/**`, `src/modules/categories/**` (replaced by the new
  listing)
- `src/modules/products/**` (replaced by the new product module)
- `src/modules/skeletons/**` (replaced by Srishti skeletons)
- `src/modules/common/**` icons that are replaced by lucide,
  `native-select`, `radio`, `checkbox`, `filter-radio-group`,
  `ui/index.tsx` (replaced by the design system)
- `src/modules/order/**` pieces replaced by the new confirmation design
- `src/modules/policies/**` (replaced by static pages)
- `src/modules/account/**` (rebuilt on the same data functions)
- unused env template entries (Adyen/Stripe/Medusa Payments only if the
  provider handling is removed — not removed, since provider-agnostic payment
  stays)
- `postcss.config.js` preset reference and `@medusajs/ui-preset` dependency

## Order of work and commits

1. `chore(deps): reconcile install with the lockfile`
2. `docs: phase 0 architecture and source inventory, todo, baseline tests`
3. `feat(theme): Srishti design tokens, fonts, primitives`
4. `feat(layout): branded shell — announcement, header, footer, menus, drawers`
5. `docs: migration map and flow reconciliation`
6. `feat(catalog): shop, collections, search on Medusa data`
7. `feat(product): product detail with variants and Medusa pricing`
8. `feat(cart): cart page and drawer on the Medusa cart`
9. `feat(checkout): four template steps over Medusa's workflow`
10. `feat(account): login, profile, addresses, orders`
11. `feat(order): confirmation`
12. `feat(content): craft, contact, policies, 404`
13. `feat(brand): metadata, manifest, copy, business details`
14. `refactor: remove old starter UI and unused dependencies`
15. `docs: README, gaps, final report`

## Checks after every phase

- `pnpm run build`, `pnpm run lint` in `apps/storefront`
- `playwright-cli` walkthrough of the pages changed
- baseline spec still green
