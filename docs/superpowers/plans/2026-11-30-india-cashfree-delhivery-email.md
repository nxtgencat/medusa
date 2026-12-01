# India-Only Store with Cashfree, Delhivery and Transactional Email — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the existing EUR/Europe Medusa v2 starter into an India-only INR store, then add Cashfree payments, Delhivery calculated shipping and transactional email — each phase verified before the next begins.

**Architecture:** Cashfree and Delhivery are Medusa v2 *module providers* (`AbstractPaymentProvider`, `AbstractFulfillmentProviderService`) registered in `medusa-config.ts`. Cashfree uses Medusa's native payment-session and webhook machinery, including v2.23's `pending_authorization` status so orders can be created before a slow gateway settles. Delhivery uses calculated shipping options. Email is a Notification Module provider plus subscriber-driven sends. Custom code is limited to the three provider modules, subscribers, templates, a cart-lock workflow hook, a store payment-status route, and the Phase 0 seed/env edits.

**Tech Stack:** Medusa 2.23.1, Node 22.23+, PostgreSQL 15, pnpm 10.11.1, Next.js 16 storefront, Cashfree PG API `2026-01-01`, Delhivery B2C APIs, Nodemailer.

**Spec:** `todo.md` (this repo). Read it together with this plan — the plan argues from it.

## Global Constraints

- One region (India), one currency (INR), one country (`in`). No EUR/USD/other regions/countries/fallbacks.
- Medusa stores amounts in major units: ₹1,499 is `1499`. Never multiply/divide by 100 for INR.
- Package manager is **pnpm 10.11.1** (root `packageManager`). Never create a second lockfile.
- No semicolons, double quotes, 2-space indent, kebab-case files, `@/` aliases… backend has no `@/` alias configured; use relative imports as existing backend code does. Storefront uses `@lib/`, `@modules/`.
- No hand-typed dependency versions: always `pnpm add <pkg>` inside the app that needs it.
- Secrets only in `.env`; `.env.template` gets placeholders. Never commit `.env`.
- No emojis in code, comments or commits.
- Never commit to or push `main`; never merge. One commit minimum per phase.
- `@medusajs/*` ESLint rules must pass unchanged (no rule disables).
- Cashfree and Delhivery sandbox/staging only.
- Webhooks: Cashfree is unreachable from localhost, so `cloudflared` tunnel during verification.

## Review Focus

Five input classes most likely to bite, each pinned to the task that owns the code:

1. **A cart is edited while a Cashfree payment may still settle** — the refresh-payment-collection hook must block it and say why, without breaking COD or a cart that has no Cashfree session (Task 1.7).
2. **The Cashfree webhook is replayed or arrives out of order** — exactly one order, one capture, one email; a late FAILED must not cancel a PAID payment (Tasks 1.6, 3.4).
3. **Delhivery is down, rate-limited, or given an unserviceable PIN** — checkout must still complete at a documented flat rate (or with a clear message), never a crash (Task 2.2).
4. **A discounted-offer payment is refunded** — the cap is Cashfree's collected amount minus prior refunds, and the message names the numbers (Task 1.5).
5. **An INR amount with decimals or a large cart total** — `1499` must round-trip to Cashfree as `1499.00`, and refund math must not drift across multiple partials (Tasks 1.1, 1.5).

---

## File Structure

### Phase 0 (modify only)
- `apps/backend/src/migration-scripts/initial-data-seed.ts` — India seed
- `apps/backend/src/scripts/seed-demo-products.ts` — INR demo prices + dimensions
- `apps/backend/src/lib/region-store-policies.ts` — INR-realistic policy defaults
- `apps/storefront/.env.template`, `apps/storefront/src/middleware.ts`, `apps/storefront/src/lib/data/regions.ts`, `apps/storefront/src/lib/util/money.ts`

### Phase 1 (create unless noted)
- `apps/backend/src/lib/cashfree/status.ts` — status mapping (single source of truth)
- `apps/backend/src/lib/cashfree/signature.ts` — webhook HMAC verification + money helpers
- `apps/backend/src/modules/cashfree/client.ts` — HTTP client
- `apps/backend/src/modules/cashfree/service.ts` — payment provider
- `apps/backend/src/modules/cashfree/index.ts` — module definition
- `apps/backend/src/workflows/lock-cart-while-payment-pending.ts` — hook registration
- `apps/backend/src/api/store/carts/[id]/payment-status/route.ts` — live gateway status
- `apps/backend/src/api/store/cashfree/sync/route.ts` — return-URL and refresh sync
- `apps/backend/src/jobs/reconcile-pending-cashfree-payments.ts` — bounded reconciliation
- `apps/backend/src/admin/widgets/order-payment-refunds.tsx` — refund cap surface
- `apps/backend/medusa-config.ts` — register provider (modify)
- Storefront: `src/lib/data/cashfree.ts`, `src/modules/checkout/components/cashfree-payment/index.tsx`, `src/modules/checkout/components/payment-state/index.tsx`, plus modifications to `payment-button/index.tsx`, `payment/index.tsx`, `constants.tsx`

### Phase 2
- `apps/backend/src/modules/delhivery/{client,service,index}.ts`
- `apps/backend/src/lib/delhivery/weight.ts` — chargeable weight
- `apps/backend/medusa-config.ts` — register provider (modify)
- `apps/backend/src/migration-scripts/initial-data-seed.ts` — replace flat option (modify)
- Storefront: `src/modules/checkout/components/shipping/index.tsx` (unserviceable message)

### Phase 3
- `apps/backend/src/modules/notification-smtp/{service,index}.ts`
- `apps/backend/src/lib/email/{layout,render,templates.ts,text.ts}`
- `apps/backend/src/subscribers/email-*.ts` (6 files)
- `apps/backend/medusa-config.ts` — notification module (modify)

### Tests
- `apps/backend/src/lib/cashfree/__tests__/status.unit.spec.ts`
- `apps/backend/src/lib/cashfree/__tests__/signature.unit.spec.ts`
- `apps/backend/src/modules/cashfree/__tests__/refund-cap.unit.spec.ts`
- `apps/backend/src/lib/delhivery/__tests__/weight.unit.spec.ts`
- `apps/backend/src/lib/email/__tests__/render.unit.spec.ts`

---

## Phase 0: India baseline

### Task 0.1: India seed

**Files:**
- Modify: `apps/backend/src/migration-scripts/initial-data-seed.ts`
- Modify: `apps/backend/src/lib/region-store-policies.ts`
- Test: manual (fresh reset + seed)

**Interfaces:**
- Produces: region `India` (currency `inr`), store supporting only `inr`, tax region `in`, stock location `Kurnool Warehouse`, fulfillment set `Kurnool Warehouse delivery` + service zone `India`, one flat INR shipping option `Standard Shipping` at ₹79, 4 products with INR prices, every variant `weight: 300`, `length: 20`, `width: 15`, `height: 5`.

- [ ] **Step 1: Reset the database** (the container was recreated empty; nothing to preserve)

```bash
cd apps/backend
pnpm exec medusa db:migrate
```

Expected: migrations succeed, no seed data yet.

- [ ] **Step 2: Rewrite the seed's store/region/tax/location/shipping block**

Replace lines 39–290 of `initial-data-seed.ts` so that:

```ts
const countries = ["in"]
```

`createStoresWorkflow` gets `supported_currencies: [{ currency_code: "inr", is_default: true }]`.
`createRegionsWorkflow` gets one region `{ name: "India", currency_code: "inr", countries, payment_providers: ["pp_system_default"], metadata: DEFAULT_REGION_STORE_POLICIES }` and the tax region loop uses `provider_id: "tp_system"`.
`createStockLocationsWorkflow` gets:

```ts
{
  name: "Kurnool Warehouse",
  address: {
    address_1: "Ucon Plaza 40/384, Flat No 10 & 11, 2nd Floor",
    address_2: "Park Road",
    city: "Kurnool",
    province: "Andhra Pradesh",
    postal_code: "518001",
    country_code: "IN",
    phone: "+91 90000 00000",
  },
}
```

The fulfillment set becomes `name: "Kurnool Warehouse delivery"` with one service zone `{ name: "India", geo_zones: [{ country_code: "in", type: "country" }] }`.
`createShippingOptionsWorkflow` gets exactly one option:

```ts
{
  name: "Standard Shipping",
  price_type: "flat",
  provider_id: "manual_manual",
  service_zone_id: fulfillmentSet.service_zones[0].id,
  shipping_profile_id: shippingProfile.id,
  type: { label: "Standard", description: "Delivered in 3-5 days.", code: "standard" },
  prices: [{ currency_code: "inr", amount: 79 }],
  rules: [
    { attribute: "enabled_in_store", value: "true", operator: "eq" },
    { attribute: "is_return", value: "false", operator: "eq" },
  ],
}
```

- [ ] **Step 3: Rewrite the product block with INR prices and variant dimensions**

Each product keeps its existing `title`, `handle`, `description`, `images`, `options`, variants and `sales_channels`. Per-product price and dimensions:

| Product | Variant price (INR) | weight | length | width | height |
|---|---|---|---|---|---|
| Medusa T-Shirt | 1299 | 300 | 20 | 15 | 5 |
| Medusa Sweatshirt | 2499 | 300 | 20 | 15 | 5 |
| Medusa Sweatpants | 1999 | 300 | 20 | 15 | 5 |
| Medusa Shorts | 1499 | 300 | 20 | 15 | 5 |

Every variant gets `prices: [{ amount: <product price>, currency_code: "inr" }]` plus the four dimension fields. Product-level `weight` becomes `300`.

- [ ] **Step 4: Update the store policy defaults for INR**

In `src/lib/region-store-policies.ts`, set `shipping_rate: 79` and keep the rest; the type stays unchanged.

- [ ] **Step 5: Seed and verify**

```bash
cd apps/backend
pnpm exec medusa db:migrate
docker exec medusa-postgres psql -U medusa -d medusa-backend -t -c \
  "select (select count(*) from region) r, (select count(*) from store_currency) c, (select count(*) from region_country) rc;"
docker exec medusa-postgres psql -U medusa -d medusa-backend -t -c "select name, currency_code from region;"
docker exec medusa-postgres psql -U medusa -d medusa-backend -t -c "select currency_code, is_default from store_currency;"
```

Expected: `r=1`, `c=1`, `rc=1`, region `India|inr`, currency `inr|t`.

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/migration-scripts/initial-data-seed.ts apps/backend/src/lib/region-store-policies.ts
git commit -m "feat(phase-0): seed India region, INR currency and Indian fulfilment"
```

### Task 0.2: Demo products and storefront India defaults

**Files:**
- Modify: `apps/backend/src/scripts/seed-demo-products.ts`
- Modify: `apps/storefront/.env.template:9`
- Modify: `apps/storefront/src/middleware.ts:6`
- Modify: `apps/storefront/src/lib/data/regions.ts:56`
- Modify: `apps/storefront/src/lib/util/money.ts:15`

**Interfaces:**
- Produces: `NEXT_PUBLIC_DEFAULT_REGION=in` is the documented default; `convertToLocale` defaults to `en-IN`.

- [ ] **Step 1: Make demo product prices INR whole rupees**

In `seed-demo-products.ts`, change `const basePrice = 10 + Math.floor(random() * 90)` to `const basePrice = 199 + Math.floor(random() * 21) * 50` (whole rupees, ₹199–₹1,199) and replace the price mapping with a single INR price:

```ts
prices: [{ amount: basePrice, currency_code: "inr" }],
```

Keep `weight: 300 + Math.floor(random() * 200)` and add the default dimensions to each variant:

```ts
length: 20,
width: 15,
height: 5,
```

- [ ] **Step 2: Point the storefront at India and Indian formatting**

`apps/storefront/.env.template`: `NEXT_PUBLIC_DEFAULT_REGION=in`.
`middleware.ts`: `const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "in"`.
`regions.ts`: `: regionMap.get("in")` instead of `"us"`.
`money.ts`: `locale = "en-IN"`.

- [ ] **Step 3: Verify in the storefront**

```bash
pnpm run backend:dev    # terminal 1
pnpm run storefront:dev # terminal 2
```

With `playwright-cli`: open `http://localhost:8000`, assert `/in` in the URL, `₹` in product cards, and the country selector showing only `India`.

- [ ] **Step 4: Commit**

```bash
git add apps/backend/src/scripts/seed-demo-products.ts apps/storefront/.env.template apps/storefront/src/middleware.ts apps/storefront/src/lib/data/regions.ts apps/storefront/src/lib/util/money.ts
git commit -m "feat(phase-0): INR demo data and India storefront defaults"
```

---

## Phase 1: Cashfree payments

### Task 1.1: Status mapping and money/signature helpers

**Files:**
- Create: `apps/backend/src/lib/cashfree/status.ts`
- Create: `apps/backend/src/lib/cashfree/signature.ts`
- Test: `apps/backend/src/lib/cashfree/__tests__/status.unit.spec.ts`
- Test: `apps/backend/src/lib/cashfree/__tests__/signature.unit.spec.ts`
- Test: `apps/backend/src/lib/cashfree/__tests__/money.unit.spec.ts`

**Interfaces:**
- Produces:
  - `type CashfreeOrderStatus = "ACTIVE" | "PAID" | "EXPIRED" | "TERMINATED"`
  - `type CashfreePaymentStatus = "SUCCESS" | "FAILED" | "PENDING" | "USER_DROPPED" | "NOT_ATTEMPTED"`
  - `toSessionStatus(order: { order_status: CashfreeOrderStatus; payments?: Array<{ payment_status: CashfreePaymentStatus }> }): "captured" | "pending_authorization" | "canceled" | "failed"`
  - `isTerminalOrderStatus(s: CashfreeOrderStatus): boolean`
  - `isRetryablePaymentStatus(s: CashfreePaymentStatus): boolean`
  - `toPaymentSessionStatus(s: ReturnType<typeof toSessionStatus>): PaymentSessionStatus`
  - `toCashfreeAmount(amount: BigNumberInput): string` — always two decimals, never ×100
  - `verifyWebhookSignature(args: { signature?: string; timestamp?: string; rawBody: string; secret: string }): boolean` — constant-time compare
  - `computeRefundCap(args: { collectedAmount: number; refunds: Array<{ amount: number; status: string }> }): number`

- [ ] **Step 1: Write the failing tests**

```ts
// status.unit.spec.ts
import { toSessionStatus, isTerminalOrderStatus, toPaymentSessionStatus } from "../status"

describe("cashfree status mapping", () => {
  it("treats PAID with a SUCCESS payment as captured", () => {
    expect(toSessionStatus({ order_status: "PAID", payments: [{ payment_status: "SUCCESS" }] })).toBe("captured")
  })
  it("treats PAID without a successful payment as pending_authorization", () => {
    expect(toSessionStatus({ order_status: "PAID", payments: [] })).toBe("pending_authorization")
  })
  it("keeps ACTIVE retryable as pending_authorization", () => {
    expect(toSessionStatus({ order_status: "ACTIVE", payments: [] })).toBe("pending_authorization")
  })
  it("maps EXPIRED and TERMINATED to canceled", () => {
    expect(toSessionStatus({ order_status: "EXPIRED" })).toBe("canceled")
    expect(toSessionStatus({ order_status: "TERMINATED" })).toBe("canceled")
  })
  it("maps an ACTIVE order whose only payment failed to failed", () => {
    expect(toSessionStatus({ order_status: "ACTIVE", payments: [{ payment_status: "FAILED" }] })).toBe("failed")
  })
  it("marks PAID and TERMINATED as terminal, ACTIVE as not", () => {
    expect(isTerminalOrderStatus("PAID")).toBe(true)
    expect(isTerminalOrderStatus("TERMINATED")).toBe(true)
    expect(isTerminalOrderStatus("ACTIVE")).toBe(false)
  })
  it("maps provider results to Medusa payment session statuses", () => {
    expect(toPaymentSessionStatus("captured")).toBe("captured")
    expect(toPaymentSessionStatus("pending_authorization")).toBe("pending_authorization")
    expect(toPaymentSessionStatus("canceled")).toBe("canceled")
    expect(toPaymentSessionStatus("failed")).toBe("failed")
  })
})
```

```ts
// signature.unit.spec.ts
import { createHmac } from "crypto"
import { verifyWebhookSignature } from "../signature"

const sign = (timestamp: string, body: string, secret: string) =>
  createHmac("sha256", secret).update(timestamp + body).digest("base64")

describe("cashfree webhook signature", () => {
  const secret = "test_secret"
  const body = '{"order_amount":170.00}'
  const timestamp = "1700000000"

  it("accepts a valid signature", () => {
    expect(verifyWebhookSignature({ signature: sign(timestamp, body, secret), timestamp, rawBody: body, secret })).toBe(true)
  })
  it("rejects a body changed after signing", () => {
    expect(verifyWebhookSignature({ signature: sign(timestamp, body, secret), timestamp, rawBody: '{"order_amount":170}', secret })).toBe(false)
  })
  it("rejects a mismatched timestamp", () => {
    expect(verifyWebhookSignature({ signature: sign(timestamp, body, secret), timestamp: "1700000001", rawBody: body, secret })).toBe(false)
  })
  it("rejects missing headers", () => {
    expect(verifyWebhookSignature({ timestamp, rawBody: body, secret })).toBe(false)
  })
})
```

```ts
// money.unit.spec.ts
import { toCashfreeAmount, computeRefundCap } from "../signature"

describe("cashfree money helpers", () => {
  it("formats major-unit amounts with two decimals and no scaling", () => {
    expect(toCashfreeAmount(1499)).toBe("1499.00")
    expect(toCashfreeAmount("1499.5")).toBe("1499.50")
  })
  it("caps refunds at the collected amount", () => {
    expect(computeRefundCap({ collectedAmount: 900, refunds: [] })).toBe(900)
  })
  it("subtracts successful and pending refunds from the cap", () => {
    expect(computeRefundCap({ collectedAmount: 900, refunds: [{ amount: 200, status: "SUCCESS" }, { amount: 100, status: "PENDING" }, { amount: 50, status: "FAILED" }] })).toBe(600)
  })
  it("never returns a negative cap", () => {
    expect(computeRefundCap({ collectedAmount: 900, refunds: [{ amount: 900, status: "SUCCESS" }] })).toBe(0)
  })
})
```

- [ ] **Step 2: Run the tests and watch them fail**

```bash
cd apps/backend && pnpm run test:unit -- src/lib/cashfree/__tests__
```

Expected: FAIL — `Cannot find module '../status'`.

- [ ] **Step 3: Implement the three helpers**

`status.ts` — pure mapping functions, no imports beyond types. `PAID` + any `SUCCESS` payment → `captured`; `PAID` otherwise → `pending_authorization`; `EXPIRED`/`TERMINATED` → `canceled`; otherwise if every attempt is `FAILED` or `USER_DROPPED` → `failed`, else `pending_authorization`. `toPaymentSessionStatus` maps `failed` → `PaymentSessionStatus.ERROR` (imported from `@medusajs/framework/utils`), `captured` → `CAPTURED`, `canceled` → `CANCELED`, `pending_authorization` → `PENDING_AUTHORIZATION`.

`signature.ts` — `verifyWebhookSignature` uses `createHmac("sha256", secret).update(timestamp + rawBody).digest("base64")` and `timingSafeEqual` after checking both buffers are the same length. `toCashfreeAmount` uses `Number(amount).toFixed(2)`. `computeRefundCap` sums refunds whose status is `SUCCESS` or `PENDING`, subtracts from `collectedAmount`, and clamps with `Math.max(0, …)`.

- [ ] **Step 4: Run the tests to verify they pass**

```bash
cd apps/backend && pnpm run test:unit -- src/lib/cashfree/__tests__
```

Expected: PASS, 15 tests.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/lib/cashfree
git commit -m "feat(phase-1): cashfree status map, webhook signature and refund cap"
```

### Task 1.2: Cashfree HTTP client

**Files:**
- Create: `apps/backend/src/modules/cashfree/client.ts`
- Modify: `apps/backend/medusa-config.ts`
- Modify: `apps/backend/.env.template`

**Interfaces:**
- Consumes: `toCashfreeAmount` from `@lib/cashfree/signature` (backend uses relative imports: `../../lib/cashfree/signature`).
- Produces: `class CashfreeClient { constructor(options: CashfreeClientOptions) }` with
  - `createOrder(input: CreateCashfreeOrderInput): Promise<CashfreeOrder>`
  - `fetchOrder(orderId: string): Promise<CashfreeOrder>`
  - `updateOrder(orderId: string, patch: { order_amount?: number; order_status?: "TERMINATED" }): Promise<CashfreeOrder>`
  - `createRefund(orderId: string, input: { refundId: string; amount: number; note?: string; speed?: "STANDARD" | "INSTANT" }): Promise<CashfreeRefund>`
  - `fetchRefund(orderId: string, refundId: string): Promise<CashfreeRefund>`
  - `listRefunds(orderId: string): Promise<CashfreeRefund[]>`
  - `fetchPayments(orderId: string): Promise<CashfreePayment[]>`

- [ ] **Step 1: Write the client**

Base URL from `environment === "sandbox" ? "https://sandbox.cashfree.com/pg" : "https://api.cashfree.com/pg"`. Every request sends `x-client-id`, `x-client-secret`, `x-api-version: "2026-01-01"`, `Content-Type: application/json`. Timeout 10 s via `AbortSignal.timeout`. Retry at most 2 times, only on network errors and HTTP 429/5xx, waiting 300 ms then 900 ms. Parse Cashfree's error body (`{ message, code, type }`) into a `MedusaError` with `Types.INVALID_DATA` and a message that names the Cashfree code, never the secret.

`CreateCashfreeOrderInput`:

```ts
type CreateCashfreeOrderInput = {
  orderId: string
  amount: number
  customer: { id: string; email: string; phone?: string; name?: string }
  returnUrl: string
  notifyUrl: string
  tags: Record<string, string>
  note?: string
}
```

Send `order_amount: Number(amount)`, `order_currency: "INR"`, `customer_details`, `order_meta: { return_url, notify_url }`, `order_tags: tags`, `order_note`.

- [ ] **Step 2: Register the provider in `medusa-config.ts`**

```ts
modules: [
  {
    resolve: "@medusajs/medusa/payment",
    options: {
      providers: [
        {
          resolve: "./src/modules/cashfree",
          id: "cashfree",
          options: {
            environment: process.env.CASHFREE_ENVIRONMENT ?? "sandbox",
            clientId: process.env.CASHFREE_CLIENT_ID,
            clientSecret: process.env.CASHFREE_CLIENT_SECRET,
            returnUrl: process.env.CASHFREE_RETURN_URL,
            webhookUrl: process.env.CASHFREE_WEBHOOK_URL,
          },
        },
      ],
    },
  },
]
```

- [ ] **Step 3: Document env vars**

Add to `apps/backend/.env.template`:

```
CASHFREE_ENVIRONMENT=sandbox
CASHFREE_CLIENT_ID=
CASHFREE_CLIENT_SECRET=
CASHFREE_RETURN_URL=http://localhost:8000/in/checkout/cashfree-return
CASHFREE_WEBHOOK_URL=https://<your-tunnel>.trycloudflare.com/hooks/payment/cashfree_cashfree
```

Also add a comment that `/hooks/payment/cashfree_cashfree` is the Medusa webhook route (see `apps/backend/node_modules/@medusajs/medusa/dist/api/hooks/payment/[provider]/route.js`) and that `notify_url` must point at it.

- [ ] **Step 4: Verify the client against the sandbox**

Write `apps/backend/src/scripts/cashfree-smoke.ts` using `ExecArgs`, create a ₹1499 order, fetch it, then terminate it. Run:

```bash
cd apps/backend && pnpm exec medusa exec ./src/scripts/cashfree-smoke.ts
```

Expected: `ACTIVE` then `TERMINATED`; delete the script afterwards.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/modules/cashfree/client.ts apps/backend/medusa-config.ts apps/backend/.env.template
git commit -m "feat(phase-1): cashfree HTTP client and provider registration"
```

### Task 1.3: Payment provider service

**Files:**
- Create: `apps/backend/src/modules/cashfree/service.ts`
- Create: `apps/backend/src/modules/cashfree/index.ts`
- Test: `apps/backend/src/modules/cashfree/__tests__/refund-cap.unit.spec.ts`

**Interfaces:**
- Consumes: `CashfreeClient`, `toSessionStatus`, `toPaymentSessionStatus`, `toCashfreeAmount`, `computeRefundCap`.
- Produces: `CashfreePaymentService extends AbstractPaymentProvider<CashfreeOptions>` with `static identifier = "cashfree"`, registered as `pp_cashfree_cashfree`. `initiatePayment` returns `{ id, data: { cashfree_order_id, payment_session_id, order_amount, order_status, session_id } }`.

- [ ] **Step 1: Implement the lifecycle**

`initiatePayment`: read `input.data.session_id` (Medusa injects it) and `context.idempotency_key`. The Cashfree order id is `mds_${session_id}`. Call `fetchOrder` first; if it exists with `ACTIVE` or `PAID`, return it instead of creating (idempotent). Otherwise `createOrder` with `return_url` plus `order_id` appended, `notify_url` from options, and tags `{ session_id, cart_id? }`. Return `{ id: order.order_id, data: order }`.

`updatePayment`: `fetchOrder` by `data.cashfree_order_id`. If `PAID` return `{ data }`. If `ACTIVE` and the amount changed, `updateOrder({ order_amount })` and return. If terminal, create a fresh order id `mds_${session_id}_r${n}` where `n` counts previous attempts stored in `data.attempt ?? 0`, and return it.

`authorizePayment`: `fetchOrder`, map with `toSessionStatus`, return `{ status: mapped, data: { ...order, captured: mapped === "captured" } }`. If the order is `PAID` but no `SUCCESS` payment yet, return `pending_authorization` so the webhook/cron promotes it later.

`capturePayment`: Cashfree has no separate capture for a successful payment. Return `{ data }` unchanged.

`cancelPayment`: `fetchOrder`; if `ACTIVE`, `updateOrder(orderStatus: "TERMINATED")`; if `PAID`, issue a full refund and return the refund in `data`. If already terminal, no-op.

`deletePayment`: `TERMINATED` only if `ACTIVE`; ignore 404.

`refundPayment`: this is the important one.
1. `fetchOrder` → `collectedAmount = order.order_amount`.
2. `listRefunds` → build `{ amount, status }[]`.
3. `requested = Number(input.amount)`.
4. `cap = computeRefundCap({ collectedAmount, refunds })`.
5. If `requested > cap`, throw `new MedusaError(MedusaError.Types.INVALID_DATA, "Cashfree recorded ₹{collected} for this payment, so you can refund up to ₹{cap} (₹{refunded} already refunded).")` with the numbers formatted by `Intl.NumberFormat("en-IN")`.
6. Otherwise `createRefund` with `refundId = String(input.context?.idempotency_key ?? ...)`.
7. If the created refund is `FAILED`/`CANCELLED`, throw. If `PENDING`, return `data` and let `REFUND_STATUS_WEBHOOK` (Task 1.6) settle it.

`retrievePayment`: `{ data: await fetchOrder(...) }`.
`getPaymentStatus`: `{ status: toPaymentSessionStatus(toSessionStatus(order)) }`.
`getWebhookActionAndData`: verify signature first (Task 1.4 wires the raw body); on failure return `{ action: "not_supported", data: { session_id: "", amount: 0 } }` **after** the route has already returned 200 — see Task 1.6 for where rejection happens. Then `fetchOrder`, read `session_id` from `order_tags`, and map: `captured` → `"captured"`, `pending_authorization` → `"pending"`, `canceled` → `"canceled"`, `failed` → `"failed"`, using `new BigNumber(order.order_amount)`.

- [ ] **Step 2: Write the failing refund-cap test**

```ts
// refund-cap.unit.spec.ts
import { computeRefundCap } from "../../../lib/cashfree/signature"

describe("refund cap across partial refunds", () => {
  it("allows the full cap in one refund when nothing was refunded", () => {
    expect(computeRefundCap({ collectedAmount: 900, refunds: [] })).toBe(900)
  })
  it("allows the remainder after a successful partial", () => {
    expect(computeRefundCap({ collectedAmount: 900, refunds: [{ amount: 400, status: "SUCCESS" }] })).toBe(500)
  })
  it("counts a pending refund against the cap", () => {
    expect(computeRefundCap({ collectedAmount: 900, refunds: [{ amount: 400, status: "SUCCESS" }, { amount: 500, status: "PENDING" }] })).toBe(0)
  })
  it("ignores failed and cancelled refunds", () => {
    expect(computeRefundCap({ collectedAmount: 900, refunds: [{ amount: 900, status: "FAILED" }, { amount: 900, status: "CANCELLED" }] })).toBe(900)
  })
  it("equals the full amount when no offer was applied", () => {
    expect(computeRefundCap({ collectedAmount: 1000, refunds: [] })).toBe(1000)
  })
})
```

- [ ] **Step 3: Run it, watch it pass (helper already exists), then commit the provider**

```bash
cd apps/backend && pnpm run test:unit -- src/modules/cashfree/__tests__
```

Expected: PASS, 5 tests.

- [ ] **Step 4: Create the module definition**

```ts
// index.ts
import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import CashfreePaymentService from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [CashfreePaymentService],
})
```

- [ ] **Step 5: Enable Cashfree in the region, then verify it boots**

Patch the seed to include `"pp_cashfree_cashfree"` in `payment_providers`, re-run `pnpm exec medusa db:migrate`, restart the backend and check:

```bash
curl -s -H "x-publishable-api-key: $KEY" "http://localhost:9000/store/payment-providers?region_id=$REGION" | jq '.payment_providers[].id'
```

Expected: `pp_system_default` and `pp_cashfree_cashfree`.

- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/modules/cashfree apps/backend/src/migration-scripts/initial-data-seed.ts
git commit -m "feat(phase-1): cashfree payment provider with refund cap"
```

### Task 1.4: Webhook signature gate

**Files:**
- Modify: `apps/backend/src/modules/cashfree/service.ts`
- Modify: `todo.md` (record the native route finding)

**Interfaces:**
- Consumes: nothing new.
- Produces: the existing route `/hooks/payment/cashfree_cashfree` responds 200 and enqueues `PaymentWebhookEvents.WebhookReceived`, and the provider rejects unsigned events.

- [ ] **Step 1: Confirm the native route forwards the raw body, then implement the check**

Read `apps/backend/node_modules/@medusajs/medusa/dist/api/hooks/payment/[provider]/route.js`. It builds `payload: { data: req.body, rawData: req.rawBody, headers: req.headers }`. `req.rawBody` is the exact bytes, so the provider's `getWebhookActionAndData` can verify the HMAC without a custom route. Record that finding in `todo.md` under "native primitives used" and make **no** route change.

- [ ] **Step 2: Make the guard reject bad signatures hard**

In `service.ts`, `getWebhookActionAndData` reads `rawData`, `headers["x-webhook-timestamp"]` and `headers["x-webhook-signature"]`, converts `rawData` to a string (`Buffer.isBuffer` → `toString("utf8")`), and calls `verifyWebhookSignature`. On failure, throw `new MedusaError(MedusaError.Types.NOT_ALLOWED, "Invalid Cashfree webhook signature")` so the event bus records a failed attempt and does not run `processPaymentWorkflow`.

- [ ] **Step 3: Verify with a real signed request**

```bash
BODY='{"type":"PAYMENT_SUCCESS_WEBHOOK","data":{"order":{"order_id":"mds_..."},"payment":{"payment_status":"SUCCESS"}}}'
TS=$(date +%s)
SIG=$(printf '%s%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$CASHFREE_CLIENT_SECRET" -binary | base64)
curl -i -X POST http://localhost:9000/hooks/payment/cashfree_cashfree \
  -H "Content-Type: application/json" \
  -H "x-webhook-timestamp: $TS" -H "x-webhook-signature: $SIG" -d "$BODY"
```

Expected: `200`. Repeat with a wrong signature: the route still returns 200 (Cashfree contract) but the backend log shows the signature error and no order changes.

- [ ] **Step 4: Commit** (only the `todo.md` note and any service edit)

```bash
git add todo.md apps/backend/src/modules/cashfree/service.ts
git commit -m "feat(phase-1): verify cashfree webhook signatures on the native route"
```

### Task 1.5: Storefront payment-status route and Cashfree return sync

**Files:**
- Create: `apps/backend/src/api/store/carts/[id]/payment-status/route.ts`
- Create: `apps/backend/src/api/store/cashfree/sync/route.ts`
- Modify: `apps/backend/src/api/middlewares.ts` (only if a validator is needed)

**Interfaces:**
- Produces:
  - `GET /store/carts/:id/payment-status` → `{ payment: { state: "paid" | "pending" | "failed" | "dropped" | "expired" | "none"; order_id?: string; order_status?: string; message?: string } }`
  - `POST /store/cashfree/sync` with `{ cart_id: string }` → runs the same live check and, when paid, completes the cart idempotently; returns `{ state, order_id? }`

- [ ] **Step 1: Implement the live status resolver**

A shared helper `src/lib/cashfree/resolve-payment-state.ts`:
1. Load the cart's payment collection and the latest Cashfree session (`provider_id = "pp_cashfree_cashfree"`).
2. If none → `{ state: "none" }`.
3. `fetchOrder(data.cashfree_order_id)` as the source of truth.
4. If `order_status === "PAID"` → `{ state: "paid", order_status: "PAID" }`.
5. If `ACTIVE` → read `payments[0]?.payment_status`: `FAILED` → `failed`, `USER_DROPPED` → `dropped`, otherwise `pending` (this includes a debit still settling).
6. `EXPIRED`/`TERMINATED` → `expired`.
7. If an order already exists for the cart (`order_cart` link) include its `order_id`.

- [ ] **Step 2: Implement the two routes**

`GET /store/carts/:id/payment-status` authenticates like other store routes and returns the resolver result. `POST /store/cashfree/sync` runs the resolver and, when `state === "paid"` and no order exists, runs `completeCartWorkflow` (imported from `@medusajs/core-flows`), then re-reads the order id. Wrap completion in a try/catch that re-reads the order on failure: a concurrent webhook may have won the race, and that is success, not an error.

- [ ] **Step 3: Verify**

```bash
curl -s -c cookies.txt -H "x-publishable-api-key: $KEY" \
  "http://localhost:9000/store/carts/$CART/payment-status" | jq
```

Expected with no session: `{"payment":{"state":"none"}}`. After initiating Cashfree: `{"payment":{"state":"pending"}}`.

- [ ] **Step 4: Commit**

```bash
git add apps/backend/src/api/store apps/backend/src/lib/cashfree/resolve-payment-state.ts
git commit -m "feat(phase-1): store payment-status and cashfree sync endpoints"
```

### Task 1.6: Reconciliation job and cart lock

**Files:**
- Create: `apps/backend/src/jobs/reconcile-pending-cashfree-payments.ts`
- Create: `apps/backend/src/workflows/lock-cart-while-payment-pending.ts`
- Create: `apps/backend/src/subscribers/cart-payment-guard.ts` (imports the workflow file so the hook registers at boot; Medusa has no loader that imports workflow files for their side effects, and subscriber files are loaded unconditionally)

**Interfaces:**
- Produces: `GET`-free cron job `*/5 * * * *` that resolves paid sessions and expires stale ones; a hook that throws `MedusaError` on cart-changing workflows while a Cashfree attempt may settle.

- [ ] **Step 1: Write the scheduled job**

```ts
export const config = { name: "reconcile-pending-cashfree-payments", schedule: "*/5 * * * *" }
```

Query payment sessions where `provider_id = "pp_cashfree_cashfree"` and `status in ("pending", "pending_authorization")`, older than 2 minutes and younger than 24 hours, limit 50 (bounded). For each: `fetchOrder`. If `PAID`, run `processPaymentWorkflow` with `{ action: "captured", data: { session_id, amount } }`. If `EXPIRED`/`TERMINATED`, leave the session for a retry. Never throw out of the loop — log and continue.

- [ ] **Step 2: Write the cart lock hook**

```ts
import { refreshPaymentCollectionForCartWorkflow } from "@medusajs/medusa/core-flows"
import { MedusaError } from "@medusajs/framework/utils"
```

Register a `validate` hook that runs when `input.cart_id` (or `input.cart.id`) is present, loads the payment collection's Cashfree session, and if its order is `ACTIVE` **or** `PAID` while the cart is still a cart, throws:

> "A payment for this cart is still being confirmed. Wait a moment, or complete the payment before changing items, delivery or address."

`PAID` also blocks editing because completing is what should happen next. Allow editing when the only sessions are non-Cashfree (COD) so COD regression stays at zero. **Important:** the hook must not run for the cart-completion path; check that `cart.completed_at` is null and skip otherwise.

- [ ] **Step 3: Verify**

- Change a cart's quantity while a Cashfree attempt is `ACTIVE` → 400 with the message.
- Same cart with COD → edit succeeds.
- Stop the backend after paying via the gateway, restart, wait up to 5 minutes → order exists without the webhook.

- [ ] **Step 4: Commit**

```bash
git add apps/backend/src/jobs apps/backend/src/subscribers/cart-payment-guard.ts apps/backend/src/workflows
git commit -m "feat(phase-1): pending-payment reconciliation and cart lock"
```

### Task 1.7: Storefront Cashfree checkout

**Files:**
- Create: `apps/storefront/src/lib/data/cashfree.ts`
- Create: `apps/storefront/src/modules/checkout/components/cashfree-payment/index.tsx`
- Create: `apps/storefront/src/modules/checkout/components/payment-state/index.tsx`
- Modify: `apps/storefront/src/lib/constants.tsx`
- Modify: `apps/storefront/src/modules/checkout/components/payment-button/index.tsx`
- Modify: `apps/storefront/src/modules/checkout/components/payment/index.tsx`
- Modify: `apps/storefront/src/modules/checkout/components/review/index.tsx`
- Modify: `apps/storefront/src/app/[countryCode]/(checkout)/checkout/page.tsx` (to accept a return/sync step)

**Interfaces:**
- Consumes: `GET /store/carts/:id/payment-status`, `POST /store/cashfree/sync`.
- Produces: `<CashfreePaymentButton cart={cart} data-testid=… />`, `<PaymentState state=… message=… />`.

- [ ] **Step 1: Add the provider to the storefront map**

`constants.tsx`:

```ts
export const CASHFREE_PROVIDER_ID = "pp_cashfree_cashfree"
export const isCashfree = (providerId?: string) => providerId === CASHFREE_PROVIDER_ID
```

and a `paymentInfoMap` entry `{ title: "UPI, cards and netbanking", icon: <CreditCard /> }`.

- [ ] **Step 2: Load Cashfree.js once and expose the session id**

`lib/data/cashfree.ts` (server action) returns `{ payment_session_id, order_status }` read from `cart.payment_collection.payment_sessions[0].data`. In the component, load `https://sdk.cashfree.com/js/v3/cashfree.js` once through a module-level promise, then `Cashfree({ mode: process.env.NEXT_PUBLIC_CASHFREE_MODE ?? "sandbox" })`.

- [ ] **Step 3: Implement the button**

On click: `cashfree.checkout({ paymentSessionId, redirectTarget: "_modal" })`. Handle all three outcomes:
- `result.error` → call `syncCashfreePayment(cart.id)`; if the server says `paid`, navigate to the order; otherwise show "Payment was not completed." and keep the pay button.
- `result.redirect` → return; the return page handles it.
- `result.paymentDetails` → `syncCashfreePayment(cart.id)`, then navigate to the returned `order_id` or show the pending state.

Never label a modal dismissal as "failed".

- [ ] **Step 4: Render the payment states**

`PaymentState` takes `state` from the server route and renders one message plus one action per row of the spec's table: `paid` → "Order confirmed" + View order; `pending` → "Payment is processing. Do not pay again; we will email you." + Check status (re-query, capped at 6 polls then stop); `failed` → friendly reason from `data.message` or generic + Retry; `dropped` → "Payment was not completed. Your cart is saved." + Resume; `expired` → "Payment session expired." + Start again.

`payment-button` gains the Cashfree branch; `payment/index.tsx` skips the "Enter payment details" step for Cashfree; `review/index.tsx` renders `PaymentState` above the button and disables the button while `pending`.

- [ ] **Step 5: Verify with Playwright**

```bash
playwright-cli open http://localhost:8000
```

Complete a COD order (unchanged), then a Cashfree order with `testsuccess@gocash`, and assert the confirmation URL contains the order id. Then repeat with `testfailure@gocash` and assert the retry message.

- [ ] **Step 6: Commit**

```bash
git add apps/storefront/src
git commit -m "feat(phase-1): cashfree checkout with payment-state UI"
```

### Task 1.8: Admin refund surface

**Files:**
- Create: `apps/backend/src/admin/widgets/order-payment-refunds.tsx`
- Create: `apps/backend/src/api/admin/orders/[id]/cashfree-refund-cap/route.ts`

**Interfaces:**
- Produces: `GET /admin/orders/:id/cashfree-refund-cap` → `{ collected: number, refunded: number, cap: number, currency_code: "inr", offer_difference: number }`.

- [ ] **Step 1: Implement the admin route**

Load the order's payment, its session data (`cashfree_order_id`), call `fetchOrder` + `listRefunds`, compute the cap with the same helper, and return the numbers plus `offer_difference = order.total - collected` when positive.

- [ ] **Step 2: Implement the widget**

Register on `order.details.side.after`. Show a "Cashfree refunds" card: collected, refundable now, and, when the offer difference is positive, "₹100 of this order was funded by a Cashfree offer and cannot be refunded through the gateway." Load with `sdk.client.fetch("/admin/orders/${order.id}/cashfree-refund-cap")`.

- [ ] **Step 3: Verify in admin**

Open the paid order, confirm the card matches the gateway numbers, attempt a refund above the cap, and confirm the Medusa toast shows the exact sentence from the provider (`Cashfree recorded ₹900 …`).

- [ ] **Step 4: Commit**

```bash
git add apps/backend/src/admin apps/backend/src/api/admin
git commit -m "feat(phase-1): admin refund cap widget for cashfree orders"
```

### Task 1.9: Phase 1 UI scenario sweep

**Files:** none (verification only; screenshots into `docs/verification/phase-1/`).

- [ ] **Step 1: Run scenarios 1–18 from `todo.md` through Playwright**, capturing a screenshot per scenario and a pass/fail row. Scenarios 4, 5, 6 need a slow path, so use Cashfree's sandbox bank flow for `testsuccess@gocash`.
- [ ] **Step 2: Record the matrix in `docs/verification/phase-1/matrix.md`.**
- [ ] **Step 3: Commit**

```bash
git add docs/verification
git commit -m "test(phase-1): cashfree scenario matrix and screenshots"
```

---

## Phase 2: Delhivery shipping

### Task 2.1: Chargeable weight

**Files:**
- Create: `apps/backend/src/lib/delhivery/weight.ts`
- Test: `apps/backend/src/lib/delhivery/__tests__/weight.unit.spec.ts`

**Interfaces:**
- Produces: `chargeableWeightGrams(items: Array<{ quantity: number; weight?: number | null; length?: number | null; width?: number | null; height?: number | null }>, divisor = 5000): number`

- [ ] **Step 1: Write the failing test**

```ts
import { chargeableWeightGrams } from "../weight"

describe("chargeable weight", () => {
  it("uses actual weight when it exceeds volumetric weight", () => {
    expect(chargeableWeightGrams([{ quantity: 1, weight: 3000, length: 20, width: 15, height: 5 }])).toBe(3000)
  })
  it("uses volumetric weight when it exceeds actual weight", () => {
    expect(chargeableWeightGrams([{ quantity: 1, weight: 300, length: 60, width: 40, height: 30 }])).toBe(14400)
  })
  it("sums across lines after taking the max per line", () => {
    expect(chargeableWeightGrams([
      { quantity: 2, weight: 300, length: 20, width: 15, height: 5 },
      { quantity: 1, weight: 300, length: 60, width: 40, height: 30 },
    ])).toBe(15000)
  })
  it("falls back to actual weight when dimensions are missing", () => {
    expect(chargeableWeightGrams([{ quantity: 1, weight: 300 }])).toBe(300)
  })
  it("never returns zero for a non-empty cart", () => {
    expect(chargeableWeightGrams([{ quantity: 1 }])).toBe(100)
  })
})
```

- [ ] **Step 2: Implement**

Per line: `volumetric = (length * width * height) / divisor * 1000` grams when all three dimensions exist, else `0`. Line grams = `Math.ceil(Math.max(weight ?? 0, volumetric)) * quantity`. Total = `Math.max(sum, 100)` when any line exists. Document the 5000 divisor source (Delhivery rate response `divisor`).

- [ ] **Step 3: Run tests and commit**

```bash
cd apps/backend && pnpm run test:unit -- src/lib/delhivery/__tests__
```

Expected: PASS, 5 tests.

```bash
git add apps/backend/src/lib/delhivery
git commit -m "feat(phase-2): delhivery chargeable weight"
```

### Task 2.2: Delhivery fulfillment provider

**Files:**
- Create: `apps/backend/src/modules/delhivery/client.ts`
- Create: `apps/backend/src/modules/delhivery/service.ts`
- Create: `apps/backend/src/modules/delhivery/index.ts`
- Modify: `apps/backend/medusa-config.ts`
- Modify: `apps/backend/.env.template`

**Interfaces:**
- Produces: `fp_delhivery_delhivery` with fulfillment options `[{ id: "surface", name: "Delhivery Surface", md: "S" }, { id: "express", name: "Delhivery Express", md: "E" }]`.

- [ ] **Step 1: Implement the client**

`checkServiceability(pin): Promise<boolean>` calls `GET {base}/c/api/pin-codes/json/?filter_codes={pin}` with `Authorization: Token ${token}`; a PIN is serviceable when `delivery_codes.length > 0` and the record has `pre_paid === "Y"`. `calculateRate({ md, originPin, destinationPin, grams, cod }): Promise<{ amount: number; chargedWeightGrams: number; raw: unknown }>` calls `GET {base}/api/kinko/v1/invoice/charges/.json?md={md}&ss=Delivered&d_pin={dest}&o_pin={origin}&cgm={grams}&pt={Pre-paid|COD}&cod={0|1}` and returns `total_amount` (rupees, GST included; **no** ×100). Both use a 6 s timeout, retry twice on 429/5xx with 300/900 ms backoff, and surface a typed `DelhiveryUnavailableError` on network/timeout.

- [ ] **Step 2: Implement the provider**

```ts
class DelhiveryFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "delhivery"
```

`getFulfillmentOptions` returns the two descriptors. `canCalculate` returns `["S", "E"].includes(data.md)`. `validateOption` mirrors it. `calculatePrice(optionData, data, context)`:
1. Read destination PIN from `context.shipping_address?.postal_code`; if missing, return the surface fallback (checkout has not got an address yet).
2. `checkServiceability`. If unserviceable, return `{ calculated_amount: NaN }`? **No** — Medusa treats a non-number as unresolvable and disables the option; instead return `{ calculated_amount: null as unknown as number }` is invalid typing. Resolve the contract: the storefront disables an option when `typeof amount !== "number"` (`shipping/index.tsx:248-250`), and Medusa renders `amount: undefined`. So return `{ calculated_amount: undefined, is_calculated_price_tax_inclusive: true }` and document the contract in `todo.md`.
3. Otherwise compute chargeable grams with `chargeableWeightGrams(context.items)`, look up the Cache Module with key `delhivery:rate:{md}:{origin}:{dest}:{grams}:{cod}`, and on a miss call the API (adding `markupPercent` from options), then `set` for 300 s.
4. On `DelhiveryUnavailableError`, return the flat fallback amount from options for that mode.
5. Return `{ calculated_amount: Math.round(amount), is_calculated_price_tax_inclusive: true }` — whole rupees are the store's pricing convention.

`createFulfillment` stores `{ awb, provider: "delhivery", manual: true }` from `additionalData` and performs **no** API call. `cancelFulfillment`, `getFulfillmentDocuments`, `createReturnFulfillment`, `getReturnDocuments`, `getShipmentDocuments`, `retrieveDocuments` return empty results. `validateFulfillmentData` passes `data` through.

- [ ] **Step 3: Register the module and env**

`medusa-config.ts` adds a `fulfillment` module entry with `providers: [{ resolve: "./src/modules/delhivery", id: "delhivery", options: { token, baseUrl, originPincode, fallbackSurfaceAmount, fallbackExpressAmount, markupPercent } }]`. Env template:

```
DELHIVERY_TOKEN=
DELHIVERY_BASE_URL=https://track.delhivery.com
DELHIVERY_PICKUP_PINCODE=518001
DELHIVERY_FALLBACK_SURFACE_AMOUNT=79
DELHIVERY_FALLBACK_EXPRESS_AMOUNT=149
DELHIVERY_RATE_MARKUP_PERCENT=0
```

- [ ] **Step 4: Verify both modes price a real cart**

```bash
cd apps/backend && pnpm exec medusa exec ./src/scripts/delhivery-smoke.ts
```

Create the smoke script: `checkServiceability("560001")` → true, `calculateRate` for S and E at 500 g → numbers > 0; `checkServiceability("999999")` → false. Expected surface ~₹45.68, express ~₹48.04 for 500 g (values from the live API), proving the call works. Delete the script after.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/modules/delhivery apps/backend/medusa-config.ts apps/backend/.env.template
git commit -m "feat(phase-2): delhivery calculated shipping provider"
```

### Task 2.3: Seed Delhivery shipping options

**Files:**
- Modify: `apps/backend/src/migration-scripts/initial-data-seed.ts`

- [ ] **Step 1: Replace the flat option**

Delete the Phase 0 `Standard Shipping` option and create two calculated options:

```ts
{
  name: "Delhivery Surface",
  price_type: "calculated",
  provider_id: "fp_delhivery_delhivery",
  service_zone_id: fulfillmentSet.service_zones[0].id,
  shipping_profile_id: shippingProfile.id,
  type: { label: "Surface", description: "Delivered in 4-6 days.", code: "delhivery-surface" },
  data: { md: "S" },
  rules: [/* enabled_in_store, is_return same as before */],
}
```

and the Express twin with `data: { md: "E" }`, `code: "delhivery-express"`, `description: "Delivered in 1-3 days."`. The fulfillment-provider link for the stock location keeps `manual_manual` and adds `fp_delhivery_delhivery` (an array create, one `link.create` per provider).

- [ ] **Step 2: Reinstate the location link and reseed**

```bash
cd apps/backend && pnpm exec medusa db:migrate
docker exec medusa-postgres psql -U medusa -d medusa-backend -t -c \
  "select name, price_type, provider_id from shipping_option order by name;"
```

Expected: two rows, `calculated`, `fp_delhivery_delhivery`.

- [ ] **Step 3: Commit**

```bash
git add apps/backend/src/migration-scripts/initial-data-seed.ts
git commit -m "feat(phase-2): seed delhivery surface and express options"
```

### Task 2.4: Storefront unserviceable handling + Phase 2 sweep

**Files:**
- Modify: `apps/storefront/src/modules/checkout/components/shipping/index.tsx`

- [ ] **Step 1: Show a clear message when nothing is serviceable**

After prices resolve, if every calculated option has no number, render: "We do not deliver to this PIN code yet. Try a different address." and keep the Continue button disabled. Do not throw, do not blank the section.

- [ ] **Step 2: Run the Phase 2 scenario list** (both modes, light/heavy/volumetric carts, unserviceable PIN, timeout via `DELHIVERY_BASE_URL=http://10.255.255.1`, rate-limit by temporarily setting an invalid token to force 401 → fallback, COD + Cashfree). Screenshot each into `docs/verification/phase-2/`.

- [ ] **Step 3: Commit**

```bash
git add apps/storefront/src/modules/checkout/components/shipping/index.tsx docs/verification/phase-2
git commit -m "feat(phase-2): unserviceable-pin message and scenario evidence"
```

---

## Phase 3: Transactional email

### Task 3.1: SMTP notification provider

**Files:**
- Create: `apps/backend/src/modules/notification-smtp/service.ts`
- Create: `apps/backend/src/modules/notification-smtp/index.ts`
- Test: `apps/backend/src/lib/email/__tests__/render.unit.spec.ts`

**Interfaces:**
- Produces: `identifier = "smtp"`, registered as `notification.eq_smtp` for channel `email`.

- [ ] **Step 1: Implement the provider**

```ts
class SmtpNotificationService extends AbstractNotificationProviderService {
  static identifier = "smtp"
  async send(notification: NotificationTypes.ProviderSendNotificationDTO) {
    const { html, text, subject } = renderTemplate(notification.template, notification.data)
    const info = await this.transporter.sendMail({
      from: this.options.from,
      to: notification.to,
      subject,
      html,
      text,
      cc: notification.provider_data?.cc,
      bcc: notification.provider_data?.bcc,
    })
    return { id: info.messageId }
  }
}
```

Transport: `nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } })`. `validateOptions` throws when host/user/pass/from are missing. `send` catches SMTP errors, logs `to`/`template`/message id, and rethrows so the notification module records a failed delivery (a failed email must never roll back commerce work — the subscriber calls notifications with `noNotification`-style isolation, see Task 3.4).

- [ ] **Step 2: Register the notification module**

```ts
{
  resolve: "@medusajs/medusa/notification",
  options: {
    providers: [
      { resolve: "@medusajs/medusa/notification-local", id: "local", options: { channels: ["feed"] } },
      { resolve: "./src/modules/notification-smtp", id: "smtp", options: { channels: ["email"], host, port, user, pass, from } },
    ],
  },
}
```

- [ ] **Step 3: Install Nodemailer in the backend**

```bash
cd apps/backend && pnpm add nodemailer && pnpm add -D @types/nodemailer
```

(Take versions from the package manager — do not type them by hand.)

- [ ] **Step 4: Verify with a mail catcher**

Run a local mail catcher, point `SMTP_HOST`/`SMTP_PORT` at it, send one `order-placed` render, and assert the received HTML contains the order number and `₹`.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/modules/notification-smtp apps/backend/package.json pnpm-lock.yaml
git commit -m "feat(phase-3): smtp notification provider"
```

### Task 3.2: Email layout and templates

**Files:**
- Create: `apps/backend/src/lib/email/layout.ts`
- Create: `apps/backend/src/lib/email/render.ts`
- Create: `apps/backend/src/lib/email/templates.ts`
- Create: `apps/backend/src/lib/email/text.ts`
- Test: `apps/backend/src/lib/email/__tests__/render.unit.spec.ts`

**Interfaces:**
- Produces: `renderTemplate(template: string, data: Record<string, unknown>): { subject: string; html: string; text: string }` supporting the nine template ids in `todo.md`.

- [ ] **Step 1: Write the failing test**

```ts
import { renderTemplate } from "../render"

describe("email render", () => {
  it("includes the order number in the subject", () => {
    const { subject } = renderTemplate("order-placed", { order: { display_id: 1042 } })
    expect(subject).toContain("#1042")
  })
  it("renders amounts in rupees", () => {
    const { html } = renderTemplate("order-placed", { order: { display_id: 1042, total: 1499, currency_code: "inr", items: [] } })
    expect(html).toContain("₹1,499")
  })
  it("produces a plain-text alternative", () => {
    const { text } = renderTemplate("order-placed", { order: { display_id: 1042, total: 1499, currency_code: "inr", items: [] } })
    expect(text).toContain("#1042")
    expect(text).not.toContain("<div")
  })
  it("never renders internal ids", () => {
    const { html } = renderTemplate("order-placed", { order: { id: "order_01ABC", display_id: 1042, total: 0, currency_code: "inr", items: [] } })
    expect(html).not.toContain("order_01ABC")
  })
})
```

- [ ] **Step 2: Implement the layout**

One table-based, 600 px-wide, inline-styled HTML layout with a header (store name), a status headline block, a content slot and a footer ("Questions? Reply to this email."). Dark-mode-safe colours, no external CSS, no images that block. `text.ts` renders the same content as plain text.

- [ ] **Step 3: Implement the nine templates**

Each has `subject`, one-line headline and the required fields from `todo.md`. Use a shared `money(amount, "inr")` helper with `Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })`. The refund template explicitly states "Refunded ₹{amount} to your original payment method" and, when `offerDifference > 0`, "₹{difference} of your order was funded by a Cashfree offer and is not refundable through the payment gateway."

- [ ] **Step 4: Run the tests and commit**

```bash
cd apps/backend && pnpm run test:unit -- src/lib/email/__tests__
```

Expected: PASS, 4 tests.

```bash
git add apps/backend/src/lib/email
git commit -m "feat(phase-3): shared email layout and nine templates"
```

### Task 3.3: Order and payment subscribers

**Files:**
- Create: `apps/backend/src/subscribers/email-order-placed.ts`
- Create: `apps/backend/src/subscribers/email-payment-state.ts`
- Create: `apps/backend/src/subscribers/email-order-canceled.ts`

**Interfaces:**
- Consumes: `Modules.NOTIFICATION.createNotifications` and `renderTemplate`; event payloads `{ id }` for `order.placed`, `payment.captured`, `order.canceled`.

- [ ] **Step 1: Order placed**

Subscribe to `order.placed`. Load the order with `query.graph` (items, shipping address, shipping methods, payment collection, totals). Send `order-placed` when the order's payment is authorized/captured and `payment-pending` when its payment sessions are `pending_authorization`. Use `idempotency_key: "order-placed:" + order.id` so a replayed event sends once.

- [ ] **Step 2: Payment state**

Subscribe to `payment.captured` and to the Cashfree webhook failure path. `payment.captured` → send `payment-pending-resolved` only when the order was previously pending (compare `order.metadata.cashfree_pending_email_sent`). Because that metadata write must not fail the payment, wrap it in try/catch and log.

Simplest correct split: `order.placed` sends exactly one of `order-placed`/`payment-pending` based on the payment status at that moment, and `payment.captured` sends `order-placed` when the pending flag exists. One mail per order end state, both idempotency-keyed.

- [ ] **Step 3: Cancelled**

`order.canceled` → `order-canceled` with a refund paragraph when the order has a captured payment, using the refund amount from the order's payment records.

- [ ] **Step 4: Verify**

Place a COD order → one `order-placed` mail. Pay with `testsuccess@gocash` → one mail. Replay the webhook with `curl` → still one mail (notification idempotency key). Fail the SMTP password temporarily → order still created, log shows the failure.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/subscribers/email-order-placed.ts apps/backend/src/subscribers/email-payment-state.ts apps/backend/src/subscribers/email-order-canceled.ts
git commit -m "feat(phase-3): order and payment emails"
```

### Task 3.4: Fulfilment, return and refund subscribers

**Files:**
- Create: `apps/backend/src/subscribers/email-fulfillment.ts`
- Create: `apps/backend/src/subscribers/email-return.ts`
- Create: `apps/backend/src/subscribers/email-refund.ts`

- [ ] **Step 1: Fulfilment**

Subscribe to `shipment.created` and `delivery.created`. Load the fulfillment with items, labels and tracking numbers, plus the order address. `shipment.created` → `shipment-created` with the AWB from the label's `tracking_number` and `https://www.delhivery.com/track/package/{awb}`. `delivery.created` → `order-delivered`.

- [ ] **Step 2: Returns**

`order.return_requested` → `return-requested`; `order.return_received` → `return-received`, both with the return's items and the next step.

- [ ] **Step 3: Refunds**

`payment.refunded` → `refund-issued`, reading the refund amount from the payment record and the Cashfree order's `order_amount` for the offer difference. Idempotency key `refund-issued:{refund.id}`.

- [ ] **Step 4: Verify each mail from real UI flows**

Admin: create a fulfillment, add an AWB, mark shipped → one mail. Mark delivered → one mail. Create and confirm a return → two mails. Refund ₹100 twice → two distinct mails, no duplicates on webhook replay.

- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/subscribers/email-fulfillment.ts apps/backend/src/subscribers/email-return.ts apps/backend/src/subscribers/email-refund.ts
git commit -m "feat(phase-3): fulfilment, return and refund emails"
```

### Task 3.5: Final verification, README and report

**Files:**
- Create: `README.md` (repo root)
- Modify: `todo.md` (status column)

- [ ] **Step 1: Re-run every scenario** from all three phases through Playwright, plus the baseline no-regression click-through (browse, cart, COD checkout, admin order view).
- [ ] **Step 2: Run lint, build and unit tests**

```bash
pnpm run lint
cd apps/backend && pnpm run build && pnpm run test:unit
```

Expected: all pass.

- [ ] **Step 3: Write `README.md`** with a tree view of the added files and one bullet per area (payments, shipping, email, env, testing, decisions, known limits).
- [ ] **Step 4: Commit and leave the branch unmerged**

```bash
git add README.md todo.md docs/verification
git commit -m "docs: README and final verification report"
git log --oneline main..HEAD
```

---

## Self-Review

**Spec coverage:** Phase 0 (tasks 0.1–0.2), Phase 1 architecture/status mapping/pending+doubles/refunds+cap/scenarios (1.1–1.9), Phase 2 architecture/resilience/scenarios (2.1–2.4), Phase 3 provider/templates/events/quality (3.1–3.4), definition of done (3.5). Every phase has its own commit.

**Step scan:** each step names the file, the exact signature or value, and the command whose output proves it. Verification-only tasks (1.9, 2.4 step 2) produce artefacts instead of code, which is what the brief asks for.

**Type consistency:** `toSessionStatus` → `"captured" | "pending_authorization" | "canceled" | "failed"`, consumed by `toPaymentSessionStatus` and both the provider and the resolver. `computeRefundCap` takes `{ collectedAmount, refunds }` in tests and the provider. `chargeableWeightGrams` is imported by the Delhivery service and only there.

**Review Focus:** cart-edit-while-pending → Task 1.6; webhook replay/out-of-order → Tasks 1.4, 1.6, 3.3, 3.4; Delhivery down/unserviceable → Task 2.2 + 2.4; offer refund cap → Tasks 1.3, 1.5, 1.8, 3.2; INR decimals/large totals → Tasks 1.1, 1.3, 3.2.
