import { expect, test } from "@playwright/test"

import {
  addCurrentProductToCart,
  fillAddress,
  goToCheckout,
  openFirstProduct,
  submitAddress,
} from "./helpers"

const BACKEND = "http://localhost:9000"
const CODES = ["E2E10", "E2E20"]

/**
 * Create the codes this suite needs, so it does not depend on promotions left
 * in the database by hand.
 */
async function seedCodes() {
  const login = await fetch(`${BACKEND}/auth/user/emailpass`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "admin@srishtiartlier.test",
      password: "SrishtiAdmin1",
    }),
  })
  if (!login.ok) throw new Error(`admin login failed: ${login.status}`)
  const { token } = await login.json()
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" }

  const list = await (await fetch(`${BACKEND}/admin/promotions?limit=50`, { headers })).json()
  for (const promotion of list.promotions) {
    if (CODES.includes(promotion.code)) {
      await fetch(`${BACKEND}/admin/promotions/${promotion.id}`, {
        method: "DELETE",
        headers,
      })
    }
  }

  for (const [code, value] of [
    [CODES[0], 10],
    [CODES[1], 5],
  ] as const) {
    const created = await fetch(`${BACKEND}/admin/promotions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        code,
        type: "standard",
        status: "active",
        is_automatic: false,
        application_method: {
          type: "percentage",
          target_type: "order",
          allocation: "across",
          value,
        },
      }),
    })
    if (!created.ok) {
      throw new Error(`could not create ${code}: ${await created.text()}`)
    }
  }
}

async function deleteCodes() {
  const login = await fetch(`${BACKEND}/auth/user/emailpass`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "admin@srishtiartlier.test",
      password: "SrishtiAdmin1",
    }),
  })
  if (!login.ok) return
  const { token } = await login.json()
  const headers = { authorization: `Bearer ${token}` }

  const list = await (await fetch(`${BACKEND}/admin/promotions?limit=50`, { headers })).json()
  for (const promotion of list.promotions) {
    if (CODES.includes(promotion.code)) {
      await fetch(`${BACKEND}/admin/promotions/${promotion.id}`, {
        method: "DELETE",
        headers,
      })
    }
  }
}

test.describe("applied coupons", () => {
  test.beforeAll(seedCodes)
  test.afterAll(deleteCodes)

  test("two codes stack, are named, and one can be removed by itself", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    await goToCheckout(page)
    await fillAddress(page, `stack-${Date.now()}@example.test`)
    await submitAddress(page)

    await page.getByTestId("discount-input").fill(CODES[0])
    await page.getByTestId("discount-apply-button").click()
    await expect(
      page.getByTestId("applied-promotion").filter({ hasText: CODES[0] })
    ).toBeVisible({ timeout: 30_000 })

    // Adding a second code must keep the first: Medusa replaces the whole set.
    await page.getByTestId("discount-input").fill(CODES[1])
    await page.getByTestId("discount-apply-button").click()
    await expect(
      page.getByTestId("applied-promotion").filter({ hasText: CODES[1] })
    ).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId("applied-promotion")).toHaveCount(2)

    // Removing one leaves the other.
    await page.getByRole("button", { name: `Remove promotion ${CODES[0]}` }).click()
    await expect(
      page.getByRole("button", { name: `Remove promotion ${CODES[0]}` })
    ).toHaveCount(0, { timeout: 30_000 })
    await expect(
      page.getByRole("button", { name: `Remove promotion ${CODES[1]}` })
    ).toBeVisible()
  })

  test("an automatic promotion is named and has no remove control", async ({ page }) => {
    // Enough goods to clear whatever minimum the owner has set. The threshold is
    // theirs to change, so this only needs to be safely above it.
    await page.goto("/in/products/aadi-yogi")
    const increase = page.getByRole("button", { name: /increase/i }).first()
    const max = Number(await increase.getAttribute("data-max-quantity")) || 3
    for (let index = 1; index < Math.min(max, 6); index += 1) {
      await increase.click()
    }
    await page.getByTestId("add-product-button").click()
    await expect(page.getByTestId("cart-drawer")).toBeVisible({ timeout: 20_000 })

    // Whatever the product allows, add the rest through the drawer until the
    // cart clears the offer, so the test does not depend on a stock count.
    for (let index = 0; index < 8; index += 1) {
      const bar = page.getByTestId("free-delivery-progress")
      if ((await bar.count()) > 0 && (await bar.innerText()).includes("unlocked")) break
      const plus = page.getByTestId("drawer-quantity-increase").first()
      if (!(await plus.isEnabled().catch(() => false))) break
      await plus.click()
      await page.waitForTimeout(600)
    }

    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    await goToCheckout(page)
    await fillAddress(page, `auto-${Date.now()}@example.test`)
    await submitAddress(page)

    // Applied with no code entered. Before a shipping method exists it reads
    // "at delivery", which is the honest state.
    const chip = page.getByTestId("applied-promotion").filter({ hasText: /SHIP/ })
    await expect(chip.first()).toBeVisible({ timeout: 40_000 })
    await expect(chip.first()).toContainText(/at delivery|auto/)
    await expect(page.getByText(/cannot be removed/i)).toBeVisible()
  })
})
