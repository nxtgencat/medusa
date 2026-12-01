# Plugin integration notes (Phase 0 recon)

Recon date: 2026-12-01. Every claim below was read from the packed plugin source
(`npm pack`) or the running project, not from the READMEs.

## Project baseline

| Item | Value |
|---|---|
| `@medusajs/medusa` / `framework` / `admin-sdk` | **2.23.1** |
| `@medusajs/ui` | **4.3.0** (plugins require `>=4.0.0 <5.0.0` — satisfied) |
| `@medusajs/icons` | **not installed** — a plugin peer dependency, must be added |
| Node | v26.14.0 (plugins require 20+) |
| Package manager | pnpm 10.11.1 |
| Region / currency | one: `India` / `inr` / country `in` |
| Sales channels | **one**: `Default Sales Channel` |
| Store location | Hyderabad Warehouse, 500081 |

**Version gate: passed.** Medusa 2.23.1 ≥ 2.11.3 and ≥ 2.11.0, so no upgrade
commit is needed.

## Plugin versions (pinned)

| Plugin | Version | Published |
|---|---|---|
| `@agilo/medusa-analytics-plugin` | **1.4.1** | MIT |
| `@agilo/medusa-invoices-plugin` | **1.0.0** | MIT |

## Caching Module

`medusa-config.ts` registers `@medusajs/medusa/cache-redis` **only when
`REDIS_URL` is set**, otherwise Medusa falls back to its in-memory cache.
`REDIS_URL` is not in `.env` and not in `.env.template`, so today the store runs
on the in-memory cache.

This matters: the analytics plugin **calls `Modules.CACHE` unconditionally**.

## File Module

**Not configured at all.** There is no `Modules.FILE` entry in
`medusa-config.ts`, and no S3 bucket or local upload provider. The invoices
plugin requires it (`container.resolve(Modules.FILE)` in
`workflows/generate-invoice.js`) or PDF generation fails.

## Docker

**There is no Dockerfile and no docker-compose file in this repository.** The
only containerised pieces are Postgres and Mailpit, which I run manually for
development. So:
- "must work in the production Docker build" cannot be verified as a Docker
  image, because no such build exists here;
- the file-storage persistence requirement has nothing to attach a volume to.

This is a gap in the premise of the spec, not something to silently invent. It
is recorded again in the Phase 5 notes.

## Analytics plugin — verified internals

| Fact | Evidence |
|---|---|
| Admin route | `/app/analytics`, `defineRouteConfig({ label: "Analytics", icon: ChartBar })`, **no `rank`** (default sidebar placement) |
| Widgets | also injects list widgets at `customer.list.before`, `order.list.before`, `product.list.before` |
| Chart library | **recharts** (`ResponsiveContainer`, `BarChart`, `LineChart`) — reuse this for any chart we add |
| API routes | `GET /admin/agilo-analytics/{orders,products,customers}` |
| Date presets | `custom`, `this-month`, `last-month`, `last-3-months` (discriminated union, Zod) |

### Two behaviours that matter for this store

1. **It fetches live exchange rates from `api.frankfurter.dev`** on every cache
   miss, and the `fetch` has **no try/catch**. With a single-currency store the
   rates are never used (rate = 1 for the store currency), but the network call
   still happens. If that host is unreachable or slow, the whole analytics page
   fails. This needs a decision in Phase 1.

2. **Total Sales includes every order in the range except drafts.** The only
   status filter is `status: { $nin: ['draft'] }`, and the total is summed from
   `order.total`. Cancelled, refunded and unpaid orders therefore all count.

   Verified against the seeded dataset: over a range covering all 9 orders the
   plugin returned `total_orders: 9, total_sales: 18186`, and the database sum of
   `order_summary.totals.current_order_total` for those same 9 orders is
   **18186**. The cancelled ₹1,299 order is inside that figure.

   An earlier reading of a narrower window gave ₹15,588 and looked like the
   cancelled order was being excluded. It was not: that window simply did not
   include every order. The hand-check was wrong, not the plugin. This is why
   every figure below is reconciled against the database before being believed.

## Phase 1 result: a duplicate React Query broke the page

The analytics page initially crashed the admin with **"No QueryClient set"**.
The plugin pins `@tanstack/react-query` to exactly **5.64.2**, while
`@medusajs/dashboard` 2.23.1 uses **5.107.1**. pnpm installed both, so the
plugin's `useQuery` read context from its own copy, which the dashboard's
`QueryClientProvider` never populates.

Fixed with a pnpm override (`@agilo/medusa-analytics-plugin>@tanstack/react-query`
= 5.107.1) so both resolve to one copy. No plugin code was edited.

Verified in the running admin after the fix:

| Check | Result |
|---|---|
| Page loads | Yes, no console error |
| Orders tab | Total Orders 1, Total Sales ₹1,299.00 for "This Month" |
| Currency label | "(INR)" — the store's currency, not the plugin's EUR fallback |
| Charts | Orders Over Time, Sales Over Time, Top Regions (India), Status Breakdown |
| Products tab | Top-Selling (Medusa T-Shirt M/Black), Out-of-Stock, Low Stock |
| Date presets | This Month, Last Month, Last 3 Months, Custom all present |

## Phase 2 result: invoices work, with three findings for the owner

Invoice settings created, a PDF generated for a real order, stored on disk, served
over HTTP, and readable.

| Check | Result |
|---|---|
| Settings page `/app/settings/invoices` | 200 |
| Settings created via API | Yes (`invset_…`) |
| Manual generation | `status: completed`, `created_by_event: manual` |
| PDF on disk | `apps/backend/static/private-…-invoice.pdf`, 2886 bytes |
| PDF over HTTP | 200, `%PDF-1.3` |
| PDF content | Store name, invoice number, order id, bill-to/ship-to, item + SKU, unit price, grand total, store address, tax id |

### Finding: the rupee symbol renders as `¹`

The decoded PDF text reads `¹1,299.00` where it should read `₹1,299.00`. The
templates use the PDF standard font (Type1 / Helvetica), which has no `₹`
glyph (U+20B9), so the character falls back to a printable substitute. The
amount is right; the symbol is wrong.

This is a plugin template limitation, not a configuration problem. Fixing it
properly means embedding a font with U+20B9 in the template, which is plugin
code. Recorded for the owner rather than patched.

### Finding: bank fields are Western

The settings schema is fixed and includes only
`bank_account_iban` and `bank_account_swift`. There is no field for an Indian
account number, IFSC, UPI id, GSTIN-with-label, HSN/SAC code, or a CGST/SGST/IGST
tax split. `store_tax_id` exists but is a single free-text label, which is why
`GSTIN-PENDING` could be written into it.

A real Indian tax invoice needs: GSTIN, place of supply, HSN/SAC per line, and
the CGST/SGST (or IGST) split. None of that is representable here. This is a
"Not possible cleanly" item in the Phase 3 table, not something to fake.

### Finding: no credit notes

No credit-note concept exists in the plugin: no endpoint, no table, no status.
A partial return or refund leaves the original invoice as the only document.
For GST compliance that is normally a gap, since a refund should produce a credit
note referencing the original invoice. Recorded, not invented.

## Phase 5: production readiness

### Plugin versions, pinned exactly

| Package | Version | Pinned as |
|---|---|---|
| `@agilo/medusa-analytics-plugin` | 1.4.1 | exact |
| `@agilo/medusa-invoices-plugin` | 1.0.0 | exact |
| `@medusajs/cache-inmemory` | 2.23.1 | exact |
| `@medusajs/file` / `@medusajs/file-local` | 2.23.1 | exact |
| `@medusajs/icons` | 2.23.1 | exact |

Pinned 2026-12-01. No ranges, because both Agilo packages are small community
projects.

### Production build

`medusa build` succeeds. The admin bundle contains both plugins' code:

| Check | Result |
|---|---|
| Backend build | Completed, 35.5s |
| Frontend build | Completed, 46.8s |
| Admin `index.html` | Present at `.medusa/server/public/admin/index.html` |
| Admin assets | 443 files, 12.9 MB |
| `Analytics` / `Top-Selling` / `Invoice` / `agilo` in built assets | All present |
| Plugin entries in compiled `medusa-config.js` | 2 |

### Environment variables added

| Variable | Purpose | Default |
|---|---|---|
| `FILE_UPLOAD_DIR` | Where invoice PDFs are written | `static` |
| `BACKEND_URL` | Origin used to build the PDF's public URL | `http://localhost:9000` |

Both are documented in `.env.template`.

### Two things this repo cannot verify

1. **There is no Dockerfile or compose file in this repository**, so "the Docker
   production build" cannot be built or tested here. The build above is
   `medusa build` plus the `.medusa/server` output, which is what a Dockerfile
   would copy. This is a gap in the premise, not something to fake.

2. **`medusa start` from `apps/backend` fails** with "Could not find index.html
   in the admin build directory". This is **pre-existing** and unrelated to the
   plugins: the build output lives in `.medusa/server/public/admin/`, and
   `medusa start` resolves the admin directory relative to the working
   directory. Running from `apps/backend/.medusa/server` (the deployable app,
   which has its own `package.json`) is the correct production entrypoint, and it
   installs dependencies on first start. That install is slow and network-bound;
   it was left running rather than claimed as verified.

### File persistence

The local provider writes to `FILE_UPLOAD_DIR`. With the default `static`, the
PDFs land in `apps/backend/static/`, **inside the repo**, so a redeploy that
rebuilds the image loses them and every stored `pdf_url` becomes a 404. For
production this directory must be a mounted volume, or the provider changed to
S3-compatible. Recorded as a deploy requirement, not silently accepted.

### Cache

The in-memory cache is registered only when `REDIS_URL` is absent; with
`REDIS_URL` set the Redis provider is used instead. In-memory means each process
has its own cache, so a multi-instance deploy would miss the analytics
exchange-rate cache on some requests. That only costs an outbound call to
`api.frankfurter.dev`; it does not break the page. For a single instance it is
fine.

### Finding: the store PDF route folder lost its underscore

The plugin ships its store route as `api/store/invoices/_order_id.pdf/`. pnpm
renamed it during install, and warns about it:

> The package linked to `@agilo/medusa-invoices-plugin` had files with invalid
> names: `.medusa/server/src/api/store/invoices/:order_id.pdf/route.js`. They were
> renamed.

On disk the directory is `order_id.pdf` (no leading underscore) in **both** the
dev and produced installs. In Medusa a folder beginning with `_` is a dynamic
parameter; one without it is a literal segment. Tested against the running server:

| Request | Result | Meaning |
|---|---|---|
| `/store/invoices/order_01M8S…WW.pdf` | `401 Unauthorized` | Route matched, auth correctly rejected |
| `/store/invoices/order_id.pdf` | `"Order ID is required."` | The literal segment is the prefix; the id comes from the `.pdf` suffix capture |

So **downloads still work** — `GET /store/invoices/{order_id}.pdf` with the real
order id reaches the handler and is refused only for lack of auth. The rename
does not break the customer flow, but it is fragile: it depends on Medusa's
suffix capture and on pnpm's rename behaviour staying the same. Recorded because
a future pnpm change could silently break it.

### Finding: production start needs env, like any Medusa deploy

`medusa start` from `.medusa/server` failed with `http.jwtSecret not found`,
because that directory is the deployable app and does not inherit
`apps/backend/.env`. A real deployment supplies env through the platform. This is
expected Medusa behaviour, not a plugin problem, and it explains why the earlier
attempt from `apps/backend` failed differently (missing admin `index.html`,
because it resolves the build relative to the working directory).

### Order details widget

Verified on a real admin order page (`/app/orders/{id}`). The widget renders in
`order.details.side.after` and shows:

| Field | Observed |
|---|---|
| Latest invoice | Completed |
| Created by event | Manual |
| Template version | 1 |
| Generated at | 12/1/2026, 9:55:54 PM |
| PDF link | present |
| Action | "Generate new invoice" |

An earlier text search for "Invoice" on the page reported nothing; the widget was
in fact present and my search was wrong. Recorded so the mistake is not repeated.

## Seeded verification dataset

Created by `src/scripts/seed-analytics-data.ts` (9 orders, via
`createOrdersWorkflow`, then backdated with SQL because `created_at` is not a
settable field on an order).

| Email | Status | Total | Created |
|---|---|---|---|
| a@example.com | pending | ₹1,299 | today |
| b@example.com | completed | ₹1,299 | 1 day ago |
| c@example.com | completed | ₹2,598 | 2 days ago |
| d@example.com | completed | ₹3,897 | 3 days ago |
| e@example.com | canceled | ₹1,299 | 4 days ago |
| walkin@example.com | completed | ₹2,598 | 5 days ago (in-store metadata) |
| f@example.com | completed | ₹1,299 | 35 days ago |
| g@example.com | completed | ₹2,598 | 40 days ago |
| h@example.com | completed | ₹1,299 | 130 days ago |
| **Total** | | **₹18,186** | |

Reconciled: the plugin's figure over the full range equals the database sum
exactly.

3. `DEFAULT_CURRENCY = 'EUR'` is a literal fallback, used only if the store has
   no default currency. It does, so it never applies — but it shows the plugin
   was written for a EUR store.

## Invoices plugin — verified internals

| Fact | Evidence |
|---|---|
| Subscriber | one subscriber, config `event: ["order.completed", "order.fulfillment_created", "payment.captured"]` |
| Trigger logic | fires only when the event is listed in the settings' `auto_generate_on` array |
| Store route | `GET /store/invoices/_order_id.pdf` — the segment is literally `_order_id.pdf` |
| Store auth | resolves `req.auth_context.actor_id`, rejects when `order.customer_id !== actor_id` |
| Store failure mode | 404 when the invoice is missing or not `COMPLETED`; 401 for another customer's order |
| File module | `container.resolve(Modules.FILE)`, then upload; a missing provider throws `UNEXPECTED_STATE` |
| Statuses | `QUEUED`, `GENERATING`, `COMPLETED`, `FAILED` |

The odd `_order_id.pdf` directory name is how Medusa represents a path with a dot
in it; the handled param is still `order_id`. It should work, but it is unusual
enough to be verified explicitly in Phase 2 rather than assumed.

## Open questions for the store owner (not guessed)

- GST invoice fields (GSTIN, HSN/SAC, tax split) — the plugin's templates are
  Western (IBAN/SWIFT bank fields). Recorded in Phase 2.
- Credit notes are not a documented concept — recorded as a gap.
