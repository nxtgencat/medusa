# Storefront reliability, real offers, and the card/hero redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the cart's badge and drawer share one truth, give checkout a working pay button, replace eight hardcoded offer strings with the `SHIPFREE` promotion that actually applies, move every product image into RustFS through Medusa, reset the database to brand data only, and restyle the product card and home hero to the supplied references.

**Architecture:** One server read produces a `CartSnapshot`; one client provider owns it and replaces it with the value every mutation returns. Offers come from a read-only `/store/offers` route that reads the promotion module. Images are uploaded through Medusa's File Module into RustFS during the seed. The two visual changes are markup and CSS in existing components.

**Tech Stack:** Medusa 2.23.1, Next.js 16.3.8 (App Router), TypeScript, Tailwind v4, Playwright, pnpm 10.11.1, RustFS (S3-compatible), Docker.

**Spec:** `docs/superpowers/specs/2026-12-03-storefront-reliability-and-offers-design.md`

## Global Constraints

- Package manager is `pnpm` 10.11.1. Never create a second lockfile. Dependencies go in the app that needs them.
- No semicolons. Double quotes. 2-space indent. Kebab-case files, PascalCase types, camelCase functions.
- The backend must pass `@medusajs/eslint-plugin` recommended. Never disable a `@medusajs/*` rule.
- Business logic lives in workflows; the one new route is read-only and resolves the promotion module directly.
- Never mutate inventory with raw SQL. Admin API only.
- Medusa's `StoreCollection` has no thumbnail; covers live in `metadata.cover`.
- A cart total is never computed in the UI: read `item_subtotal`, `discount_total`, `shipping_total`, `tax_total`, `total`.
- The offer threshold rule is `item_subtotal >= 12000` in **major units** (`item_subtotal` is the goods value; `shipping_methods.subtotal` is the shipping charge and must not be used).
- Success toasts are removed from cart adds. Error toasts stay.
- No wishlist control.
- Delhivery's answer for PIN 500081 and 500089 is `remarks: "Embargo"`. Do not work around it.
- No emojis in code, comments, or commit messages.

## Review Focus

1. **A cart mutation that fails mid-flight** must leave the provider showing the last known-good snapshot, not an empty cart. Test: add with an out-of-stock variant, assert the badge is unchanged and an error toast appears.
2. **Two rapid adds** must end at the sum of both, not at the first response. Test: fire two adds without awaiting the first, assert count is 2 and the drawer shows 2.
3. **A cart with no offer installed** must render no announcement bar rather than a zero or a stale number. Test: with `SHIPFREE` inactive, assert the bar is absent and the drawer shows no free-delivery progress.
4. **Checkout with a pending payment** must not offer a second pay button, and must not hide the button when there is no session. Test: review step with Cashfree selected shows "Pay and place order" exactly once.
5. **A product whose image upload failed** must not be created with a dead URL. Test: seed against a stopped RustFS fails loudly.

---

### Task 1: One cart snapshot, one provider

**Files:**
- Create: `apps/storefront/src/lib/data/cart-snapshot.ts`
- Create: `apps/storefront/src/modules/cart/context/cart-provider.tsx`
- Delete: `apps/storefront/src/lib/data/drawer-cart.ts`, `apps/storefront/src/lib/data/cart-count.ts`, `apps/storefront/src/modules/layout/hooks/use-cart-count.ts`, `apps/storefront/src/modules/layout/actions/cart-count.ts`
- Modify: `apps/storefront/src/modules/layout/templates/nav/index.tsx`, `providers.tsx`
- Test: `apps/storefront/e2e/commerce.spec.ts`

**Interfaces:**
- Produces:
  - `cartSnapshot(): Promise<CartSnapshot>` where `CartSnapshot = { id: string | null; count: number; subtotalPaise: number; lines: CartLineSnapshot[]; currencyCode: string }` and `CartLineSnapshot = { id: string; title: string; handle: string; quantity: number; unitPaise: number; linePaise: number; image: string | null; variantLabel: string }`.
  - `CartProvider({ initial: CartSnapshot, children })`, `useCart(): { snapshot: CartSnapshot; pending: boolean; replace(next: CartSnapshot): void; refresh(): Promise<void> }`.
- The provider is mounted in `MainProviders` above `Nav`, so header and drawer share it.

- [ ] **Step 1: Write the failing test**

In `apps/storefront/e2e/commerce.spec.ts`:

```ts
test("the badge and the drawer agree after add, change and remove", async ({ page }) => {
  await page.goto("/in/products/nataraja")
  await page.getByTestId("add-product-button").click()
  await expect(page.getByTestId("cart-drawer")).toBeVisible()
  await expect(page.getByTestId("nav-cart-link")).toHaveAttribute("aria-label", /1 item/)

  await page.getByTestId("drawer-quantity-increase").first().click()
  await expect(page.getByTestId("nav-cart-link")).toHaveAttribute("aria-label", /2 items/)
  await expect(page.getByTestId("drawer-line-quantity").first()).toHaveText("2")

  await page.getByTestId("drawer-line-remove").first().click()
  await expect(page.getByTestId("nav-cart-link")).toHaveAttribute("aria-label", /0 items/)
})
```

- [ ] **Step 2: Run it to confirm it fails**

Run: `cd apps/storefront && pnpm exec playwright test e2e/commerce.spec.ts --project=desktop`
Expected: FAIL — `cart-drawer`, `drawer-quantity-increase`, `drawer-line-quantity`, `drawer-line-remove` do not exist.

- [ ] **Step 3: Write `cartSnapshot`**

Replace both readers with one. One `retrieveCart` call, lines and count from the same array:

```ts
export const cartSnapshot = async (): Promise<CartSnapshot> => {
  const cart = await retrieveCart(
    undefined,
    "id,*items,*items.variant,*items.variant.options,+items.total,+items.unit_price,*region"
  )
  const lines = (cart?.items ?? []).map(toLine)
  return {
    id: cart?.id ?? null,
    count: lines.reduce((total, line) => total + line.quantity, 0),
    subtotalPaise: Math.round((cart?.item_subtotal ?? 0) * 100),
    lines,
    currencyCode: cart?.currency_code ?? "inr",
  }
}
```

`toLine` keeps the existing variant-label join and image fallback from `drawer-cart.ts`.

- [ ] **Step 4: Write the provider and wire the shell**

`cart-provider.tsx` holds `useState(initial)` and adopts every subsequent server snapshot by comparing `initial.id + count` in an effect only when the incoming object identity changes — or simpler and correct: `Nav` is a server component that re-renders on navigation, so the provider must adopt a *new* `initial` prop. Use a `key` on the provider derived from the server snapshot so React remounts it when the server value changes; that is what fixes the write-once bug.

`MainProviders` renders `<CartProvider initial={snapshot}><Nav/><main/><Footer/></CartProvider>`; `Nav` takes the snapshot as a prop from the layout instead of reading it itself.

- [ ] **Step 5: Repoint header and drawer at `useCart()`**

`Header`: drop `initialCartCount`, read `const { snapshot } = useCart()`, use `snapshot.count`. `CartDrawer`: drop the `cart` prop, read `snapshot.lines` and `snapshot.subtotalPaise`. Add the four `data-testid`s the test uses.

- [ ] **Step 6: Run the test and the type check**

Run: `pnpm exec playwright test e2e/commerce.spec.ts --project=desktop` then `pnpm exec tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 7: Commit**

```bash
git add -A apps/storefront/src apps/storefront/e2e/commerce.spec.ts
git commit -m "fix(cart): one snapshot drives both the badge and the drawer"
```

---

### Task 2: Mutations return the snapshot; add opens the drawer; no success toast

**Files:**
- Create: `apps/storefront/src/modules/cart/actions/mutations.ts`
- Modify: `apps/storefront/src/modules/cart/context/cart-provider.tsx`, `src/modules/catalog/components/product-card.tsx`, `src/modules/product/components/product-purchase.tsx`, `src/modules/cart/templates/cart-body.tsx`, `src/modules/layout/components/cart-drawer.tsx`
- Test: `apps/storefront/e2e/commerce.spec.ts`

**Interfaces:**
- Consumes: `cartSnapshot()` from Task 1.
- Produces: `addLineItem({ variantId, quantity, countryCode }): Promise<CartSnapshot>`, `setLineQuantity(lineId, quantity): Promise<CartSnapshot>`, `removeLineItem(lineId): Promise<CartSnapshot>`, all in `mutations.ts`. The provider's `add`, `setQuantity`, `remove` call them, `replace` the snapshot, and only `add` also sets `drawerOpen = true`.

- [ ] **Step 1: Write the failing test**

```ts
test("adding opens the drawer and raises no success toast", async ({ page }) => {
  await page.goto("/in/shop")
  await page.getByTestId("product-card-add").first().click()
  await expect(page.getByTestId("cart-drawer")).toBeVisible()
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
})

test("a failed add shows an error toast and leaves the count alone", async ({ page }) => {
  await page.goto("/in/shop")
  await expect(page.getByTestId("nav-cart-link")).toHaveAttribute("aria-label", /0 items/)
  await page.route("**/cart", (route) =>
    route.request().method() === "POST" ? route.fulfill({ status: 500, body: "{}" }) : route.continue()
  )
  await page.getByTestId("product-card-add").first().click()
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(1)
  await expect(page.getByTestId("nav-cart-link")).toHaveAttribute("aria-label", /0 items/)
})
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm exec playwright test e2e/commerce.spec.ts -g "drawer"`
Expected: FAIL — the drawer does not open.

- [ ] **Step 3: Write the actions**

Each wraps the existing `@lib/data/cart` function, calls `revalidatePath("/", "layout")`, and returns `await cartSnapshot()`. Never swallow the error: a throw is what keeps the provider on the last good snapshot.

- [ ] **Step 4: Delete the success toasts and the window event**

Remove `toast("Added to cart", ...)` and every `notifyCartUpdated()` call. Keep `toast.error(...)`. Remove the `srishti:cart-updated` listener with the deleted hook.

- [ ] **Step 5: Write the two remaining parity tests**

```ts
test("two rapid adds end at two, not one", async ({ page }) => {
  await page.goto("/in/shop")
  const add = page.getByTestId("product-card-add").first()
  await Promise.all([add.click(), add.click()])
  await expect(page.getByTestId("nav-cart-link")).toHaveAttribute("aria-label", /2 items/)
})

test("an inactive offer renders no banner and no progress", async ({ page }) => {
  // the offer fixture is deactivated by the test setup, not by hand
  await page.goto("/in")
  await expect(page.getByTestId("announcement-bar")).toHaveCount(0)
  await page.goto("/in/cart")
  await expect(page.getByTestId("free-delivery-progress")).toHaveCount(0)
})
```

- [ ] **Step 6: Run tests, types, lint**

Run: `pnpm exec playwright test e2e/commerce.spec.ts --project=desktop && pnpm exec tsc --noEmit && pnpm run lint`
Expected: PASS, zero warnings.

- [ ] **Step 7: Commit**

```bash
git add -A apps/storefront/src apps/storefront/e2e
git commit -m "feat(cart): adding a piece opens the drawer, errors keep the toast"
```

---

### Task 3: Checkout always offers the pay button

**Files:**
- Modify: `apps/storefront/src/modules/checkout/components/payment-review.tsx`, `src/modules/checkout/components/payment-state/index.tsx`
- Test: `apps/storefront/e2e/commerce.spec.ts`

**Interfaces:**
- Consumes: `PaymentButton` (`payment-button/index.tsx`) and `CashfreePaymentButton` unchanged.
- Produces: `PaymentState` gains an `initial?: StorePayment` prop and returns `null` only when `initial` is undefined **and** state is `none`.

- [ ] **Step 1: Write the failing test**

```ts
test("cashfree review shows one pay button", async ({ page }) => {
  await checkoutThroughDelivery(page)          // helper: add a piece, address, delivery
  await page.getByTestId("payment-method-radio").first().check()
  await page.getByTestId("submit-payment-button").click()
  await expect(page.getByRole("button", { name: /pay and place order/i })).toBeVisible()
  await expect(page.getByRole("button", { name: /pay and place order/i })).toHaveCount(1)
})

test("a pending payment shows status and withdraws the pay button", async ({ page }) => {
  // the cart's payment collection reports a pending session
  await page.goto("/in/checkout?step=review")
  await expect(page.getByTestId("payment-state")).toContainText(/processing/i)
  await expect(page.getByRole("button", { name: /pay and place order/i })).toHaveCount(0)
  await expect(page.getByTestId("check-payment-status-button")).toBeVisible()
})
```

- [ ] **Step 2: Run to confirm failure**

Run: `pnpm exec playwright test e2e/commerce.spec.ts -g "cashfree review"`
Expected: FAIL — no button with that name.

- [ ] **Step 3: Render status and action together**

In `payment-review.tsx`, replace the ternary with:

```tsx
{session ? <PaymentState cartId={cart.id} countryCode={...} initial={initialPayment} /> : null}
<PaymentButton cart={cart} data-testid="submit-order-button" />
```

`initialPayment` is derived from `session` and its `data` (`state: "none"` when absent). Hide the button only when `initial.state === "pending"`.

- [ ] **Step 4: Run tests, types, lint**

Run: `pnpm exec playwright test e2e/commerce.spec.ts -g "cashfree review" && pnpm exec tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A apps/storefront/src apps/storefront/e2e
git commit -m "fix(checkout): the pay button is always mounted for prepaid"
```

---

### Task 4: Offers come from the promotion

**Files:**
- Create: `apps/backend/src/api/store/offers/route.ts`, `apps/storefront/src/lib/data/offers.ts`
- Modify: `announcement-bar.tsx`, `cart-drawer.tsx`, `cart-body.tsx`, `(checkout)/layout.tsx`, `footer-client.tsx`, `static-page.tsx`, `craft/page.tsx`, `home/templates/index.tsx`
- Delete the literals from `lib/brand.ts` (`announcement.text`, `announcement.shortText`)
- Test: `apps/storefront/e2e/commerce.spec.ts`

**Interfaces:**
- Produces:
  - `GET /store/offers` → `{ offers: { kind: "free_shipping"; threshold: number | null; code: string; automatic: boolean }[] }`, threshold in **major units**.
  - `freeShippingOffer(): Promise<StoreOffer | null>` where `StoreOffer = { kind; thresholdPaise: number | null; code: string; automatic: boolean; label: string; shortLabel: string }`.

- [ ] **Step 1: Write the failing backend test**

Create `apps/backend/integration-tests/http/offers.spec.ts` using `medusaIntegrationTestRunner`: create a promotion with `application_method.target_type = "shipping_methods"` and rule `item_subtotal gte 12000`, then `GET /store/offers` with the publishable key and assert `offers[0].threshold === 12000`.

- [ ] **Step 2: Run it and confirm it 404s**

Run: `cd apps/backend && pnpm run test:integration:http -- offers.spec.ts`
Expected: FAIL — 404.

- [ ] **Step 3: Write the route**

```ts
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const promotions = req.scope.resolve(Modules.PROMOTION)
  // list active, automatic or not; keep those whose application method targets
  // shipping_methods; read the item_subtotal gte rule as the threshold.
  res.json({ offers })
}
```

Add it to `middlewares.ts` with the standard store publishable-key middleware if the project applies one explicitly; otherwise rely on the default.

- [ ] **Step 4: Write `offers.ts` and swap every consumer**

The module fetches `/store/offers` with the SDK, caches with the `offers` tag, and builds `label` / `shortLabel` with `formatMoney`. Every consumer imports it; when it returns `null`, render nothing. `static-page.tsx` and `craft/page.tsx` interpolate `label`.

- [ ] **Step 5: Write the enforcement test**

```ts
test("the banner's number is the number Medusa charges against", async ({ page }) => {
  // cart below threshold: shipping > 0
  // cart at/above threshold: shipping === 0 and the banner names the same amount
})
```

- [ ] **Step 6: Run tests, types, lint, build**

Run: `pnpm exec playwright test e2e/commerce.spec.ts && pnpm exec tsc --noEmit && pnpm run lint && pnpm run build`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add -A apps
git commit -m "feat(offers): free delivery is the promotion, not a sentence in eight files"
```

---

### Task 5: Delhivery says why

**Files:**
- Modify: `apps/storefront/src/lib/checkout-shipping.ts`, `src/modules/checkout/components/shipping-options.tsx`
- Test: `apps/storefront/e2e/commerce.spec.ts`

**Interfaces:**
- Produces: `unserviceableMessage(reason, postalCode)` returns the embargo sentence with the PIN interpolated.

- [ ] **Step 1: Write the failing test**

```ts
test("an embargoed PIN is named", async ({ page }) => {
  await checkoutToAddress(page, { postalCode: "500081" })
  await expect(page.getByTestId("delivery-unserviceable-message")).toContainText("500081")
  await expect(page.getByTestId("delivery-unserviceable-message")).toContainText("Delhivery")
})
```

- [ ] **Step 2: Run to confirm failure** — the current copy says "We cannot deliver to …" without the carrier.

- [ ] **Step 3: Rewrite the message** for `not_serviceable`, `embargo`, `missing_postal_code`; drop the duplicated inline message in `shipping-options.tsx` and use the helper.

- [ ] **Step 4: Run the suite and commit**

```bash
git add -A apps/storefront
git commit -m "fix(checkout): say which courier refused which PIN, and why"
```

---

### Task 6: Sticky header on every page

**Files:**
- Modify: `announcement-bar.tsx`, `header.tsx`, `styles/globals.css`
- Test: `apps/storefront/e2e/responsive.spec.ts`

- [ ] **Step 1: Write the failing test**

```ts
for (const path of ["/in", "/in/shop", "/in/products/nataraja", "/in/collections/lord-shiva", "/in/cart", "/in/account", "/in/shipping"]) {
  test(`header is sticky on ${path}`, async ({ page }) => {
    await page.goto(path)
    await page.mouse.wheel(0, 1200)
    await expect(page.getByRole("banner")).toHaveCSS("position", "sticky")
    const box = await page.getByRole("banner").boundingBox()
    expect(Math.round(box!.y)).toBe(0)
  })
}
```

- [ ] **Step 2: Run to confirm failure**, then make the announcement `sticky top-0 z-50` and the header `sticky top-0 z-40`, with `html { scroll-padding-top: 5rem }`.

- [ ] **Step 3: Run the whole responsive suite**, then commit.

---

### Task 7: Images go to RustFS through Medusa

**Files:**
- Create: `docker-compose.yml` (repo root)
- Modify: `.env.template` (backend), `apps/storefront/scripts/seed-srishti.ts`, `next.config.*` if `images` needs no change (it does not)
- Keep: `apps/backend/medusa-config.ts` S3 branch (already written), `apps/backend/src/scripts/create-bucket.ts` (already written)

**Interfaces:**
- Produces: `uploadImage(filePath): Promise<string>` inside the seed, returning the RustFS URL.
- Consumed by: the seed's product create/update, which sets both `thumbnail` and `images[0].url` to that URL.

- [ ] **Step 1: Write the failing test** — a seed run with `S3_ENDPOINT` pointing at a closed port must exit non-zero and create no product. Run it against `S3_ENDPOINT=http://localhost:9199` and assert the script's exit code and that the product count is unchanged.

- [ ] **Step 2: Add the compose service** (ports 9100/9101, named volume, health check, env credentials). Document the bucket-policy step in the README.

- [ ] **Step 3: Upload in the seed** with `POST /admin/uploads`, multipart field `files`. Fail loudly if the response has no URL.

- [ ] **Step 4: Reseed and verify** every product's `thumbnail` begins with `http://localhost:9100/srishti-media/` and returns 200. Commit.

---

### Task 8: Reset to brand data only

**Files:**
- Create: `apps/storefront/scripts/reset-and-seed.ts`
- Modify: `apps/storefront/scripts/seed-srishti.ts` (delete non-brand handles), `package.json` scripts
- Test: a post-seed assertion inside the script

- [ ] **Step 1: Write the assertion first** — after seeding, the script throws unless `product_count === 12` and no handle is in `["sweatshirt","sweatpants","shorts","t-shirt"]`.

- [ ] **Step 2: Write the reset script** — drop and recreate `public`, `medusa db:migrate`, create the admin user, create the API key, run `create-bucket`, run the seed. It refuses to run without `--yes`.

- [ ] **Step 3: Run it**, then verify in psql: 12 products, 4 collections, 0 carts, 0 customers, 1 promotion (`SHIPFREE`). Commit.

---

### Task 8b: Remove the starter seeds that would come back

**Files:**
- Modify: `apps/backend/src/migration-scripts/initial-data-seed.ts`, `apps/backend/src/scripts/seed-demo-products.ts`
- Test: the reset in Task 8 run twice must still end with 12 products.

- [ ] **Step 1:** Delete the apparel catalogue from the migration script and the demo seed, leaving store/region/API-key setup, so `db:migrate` cannot reintroduce products.
- [ ] **Step 2:** Run the reset twice and assert 12 products both times. Commit.

---

### Task 9: Product card to the reference

**Files:**
- Modify: `apps/storefront/src/modules/catalog/components/product-card.tsx` (`CardProduct` unchanged)
- Test: `apps/storefront/e2e/baseline.spec.ts`

- [ ] **Step 1: Write the failing test** — the card has a pill badge when the product has one, the title and price on one row, a full-width "Add to cart" that adds, and a separate arrow link to the product; no heart button.
- [ ] **Step 2:** Restyle. Rounded 16px shell, badge pill overlaying the photo, `font-display` title at ~20px, price right-aligned, dark red `bg-kumkum-500` full-width button with a bag glyph, square outline arrow button, square photo well, velvet placeholder. Keep `data-testid="product-card-add"`, add `product-card-link`.
- [ ] **Step 3:** Screenshot at 1440 and 390, compare to the reference, run the suite, commit.

---

### Task 10: Hero to the reference

**Files:**
- Modify: `apps/storefront/src/modules/home/components/hero.tsx`, `styles/globals.css` (marquee only)
- Test: `apps/storefront/e2e/baseline.spec.ts`

- [ ] **Step 1: Write the failing test** — eyebrow rule, headline with gold italic "art.", one gold pill CTA and one underlined link, the rotating framed piece with its gold ring and lower plate, the `01 / 09` counter, and a deity marquee whose items are the collection names.
- [ ] **Step 2:** Restyle to the reference: two columns, the ring and plate composed around the active product, the counter bottom-left, dash pagination bottom-right, marquee along the bottom edge with `prefers-reduced-motion` stopping it.
- [ ] **Step 3:** Screenshot, compare, run, commit.

---

### Task 11: Whole-branch verification

- [ ] `cd apps/storefront && pnpm exec playwright test` — all projects pass.
- [ ] `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm run build` — clean.
- [ ] `cd apps/backend && pnpm run lint && pnpm run test:unit` — clean.
- [ ] Manual: add → drawer opens; badge tracks; checkout shows the pay button; ₹11,999 pays shipping, ₹12,000 does not; every image at 9100; header sticky; reset leaves 12 products.
- [ ] Update `gaps.md`, `todo.md`, `.agents/migration-map.md`; commit.
