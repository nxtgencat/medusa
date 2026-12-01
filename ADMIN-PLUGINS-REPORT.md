# Final report: Agilo Analytics + Invoices integration

Branch `feature/admin-analytics-invoices`. Ten commits, one per phase plus fixes.
Nothing pushed, nothing merged to `main`.

## What was installed

| Package | Version | Why |
|---|---|---|
| `@agilo/medusa-analytics-plugin` | **1.4.1** | Analytics page (pinned exact) |
| `@agilo/medusa-invoices-plugin` | **1.0.0** | Invoices (pinned exact) |
| `@medusajs/icons` | 2.23.1 | Peer dependency of both plugins; was missing |
| `@medusajs/cache-inmemory` | 2.23.1 | Analytics resolves `Modules.CACHE`; it was absent |
| `@medusajs/file` | 2.23.1 | Invoices needs a File Module; none existed |
| `@medusajs/file-local` | 2.23.1 | Stores the PDFs on disk |

Pinned 2026-12-01. Project was already on Medusa **2.23.1**, above the 2.11.3
gate, so no upgrade was needed.

## What was configured

| Setting | Value |
|---|---|
| Caching Module | Always registered: Redis if `REDIS_URL` is set, in-memory otherwise |
| File Module | Local provider, `upload_dir` from `FILE_UPLOAD_DIR` |
| Analytics plugin | `options: {}` |
| Invoices plugin | `options: {}` |
| Invoice settings | Store name, Hyderabad address, tax id, `clean` template, no auto-trigger |

New environment variables:

| Variable | Purpose | Default |
|---|---|---|
| `FILE_UPLOAD_DIR` | Where invoice PDFs are written | `static` |
| `BACKEND_URL` | Origin for the PDF's public URL | `http://localhost:9000` |

Also added `@tanstack/react-query` under `pnpm.overrides` (see deviations).

## Two blockers that had to be fixed

**1. The analytics page crashed with "No QueryClient set."** The plugin pins
`@tanstack/react-query` to exactly `5.64.2`; the Medusa dashboard uses `5.107.1`,
so pnpm installed two copies and the plugin's `useQuery` read context from the
copy the dashboard never populates. Fixed with a pnpm override. No plugin code
edited.

**2. `Modules.CACHE` and `Modules.FILE` did not exist.** The cache was only
registered when `REDIS_URL` was set; the file module was never configured. Both
are now always present.

## Phase 3 gap table — final verdicts

| Requirement | Verdict | Reason |
|---|---|---|
| Sales by channel | **Skip** | Only one sales channel exists; plugin has no channel dimension |
| COD vs prepaid split | **Extend, no data** | `payment` table empty; rule is clear from `provider_id` |
| COD cash uncollected | **Extend, no data** | Needs deliveries + payments; neither exists |
| Net sales after refunds | **Built** | Rule implemented and unit-tested |
| Gross profit | **Skip** | No cost-price column exists anywhere in the schema |
| Outstanding instalment dues | **Skip** | No partial-payment model exists |
| Vendor purchases | **Skip** | No vendor/purchase tables exist |
| Top Regions | **Covered, low value** | Works, correctly shows India; one bar, never changes |
| GST invoice fields | **Skip** | Templates have IBAN/SWIFT and one free-text tax id only |
| Credit notes | **Skip** | No such concept in the plugin |

## Phase 4: what was built, what was skipped

**Built (1):** `GET /admin/sales-insights/net-sales` — gross minus refunds, with
the cancelled portion reported so it reconciles against the plugin. Arithmetic in
`lib/sales-insights/net-sales.ts` with 9 unit tests. Server-side aggregation,
validated query params, mixed-currency ranges rejected.

**Skipped (5), one line each:**
- Sales by channel — only one channel exists.
- Payment-method split — `payment` table is empty.
- Uncollected COD — same, no payment or delivery records.
- Gross profit — no cost price is stored anywhere.
- Outstanding dues / vendor purchases — neither model exists.

Building any of these would have meant inventing business data, which the brief
forbids.

## Invoice facts the owner must decide

1. **Trigger choice is unset.** I left `auto_generate_on` empty rather than guess
   a tax-relevant default. All three triggers were verified to exist in the
   subscriber; which one is correct depends on when the store considers a sale
   final. For a COD-heavy store, `order.completed` fires before cash is
   collected, which may not be what you want invoiced.

2. **GST compliance is not achievable with these templates.** No HSN/SAC, no
   place of supply, no CGST/SGST/IGST split, no GSTIN field (only a generic
   `store_tax_id`). A compliant Indian tax invoice needs a different template
   engine. I did not fake it.

3. **The rupee sign renders as `¹`** in the PDF. The templates use a PDF standard
   font with no U+20B9 glyph. Amounts are correct; the symbol is not.

4. **No credit notes.** A refund leaves the original invoice as the only
   document. For GST this is normally required.

5. **Guest orders cannot download invoices.** The store endpoint requires
   authentication and checks `order.customer_id`. This is correct and was not
   weakened; guests must ask the store.

## Where reality differed from the spec

- **No Dockerfile or compose file exists in this repo.** "The Docker production
  build" cannot be built or tested here. I verified `medusa build` and that both
  plugins are compiled into the admin bundle instead.
- **`medusa start` from `apps/backend` fails** on a missing admin `index.html` —
  pre-existing, unrelated to the plugins. The build output is in `.medusa/server`,
  which is the deployable app and needs its own env.
- **The store PDF route folder lost its underscore.** pnpm renamed
  `_order_id.pdf` to `order_id.pdf` (invalid filename character on Windows).
  Verified downloads still work: a real order id reaches the handler and is
  refused only for missing auth. Fragile, but not broken.
- **I made two verification mistakes and corrected them:** an incomplete date
  window that looked like the plugin excluded cancelled orders (it does not), and
  a text search that missed the invoice widget (it was present). Both are recorded
  in the notes rather than quietly fixed.

## Test results

| Check | Result |
|---|---|
| Unit tests | **110 passed** (was 101; +9 for net sales) |
| Type check | One **pre-existing** error in `order-cashfree-refunds.tsx` (`import.meta`) |
| Lint | **0 errors**, 5 pre-existing warnings |
| Production build | Succeeds; both plugins in the admin bundle |
| Storefront regression | `/in` 200, product page 200, store API working |
| Admin | 200; Analytics and Settings → Invoices both load |

## How to roll back

Each phase is its own commit, newest first:

```
43ef670  docs: widget verification
6403e0e  docs: production findings
79462ef  docs: production readiness
<net-sales>  feat: net sales route + tests
9fdcfa0  docs: invoice verification
2c0410c  docs: analytics verification
c542c4e  fix: React Query override
2ed068c  test: analytics seed script
2e80fa8  feat: install plugins, cache and file modules
71baa87  docs: recon notes
```

- Drop everything: `git revert --no-commit 71baa87^..HEAD`
- Remove only net sales: revert the net-sales commit
- Remove only the plugins: revert `2e80fa8` and `c542c4e`, then run
  `medusa db:migrate` is **not** needed to drop the invoice tables, but they will
  remain until dropped manually.

Deployment note: `FILE_UPLOAD_DIR` must point at a **persistent volume**, or every
invoice PDF 404s after a redeploy.
