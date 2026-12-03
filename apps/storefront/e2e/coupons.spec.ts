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
    // SHIPFREE needs ₹12,000 of goods, so the cart must qualify first.
    await page.goto("/in/products/aadi-yogi")
    const increase = page.getByRole("button", { name: /increase/i }).first()
    for (let index = 0; index < 3; index += 1) {
      await increase.click()
    }
    await page.getByTestId("add-product-button").click()
    await expect(page.getByTestId("cart-drawer")).toBeVisible({ timeout: 20_000 })
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    await goToCheckout(page)
    await fillAddress(page, `auto-${Date.now()}@example.test`)
    await submitAddress(page)

    // Applied with no code entered. Before a shipping method exists it reads
    // "at delivery", which is the honest state.
    const chip = page.getByTestId("applied-promotion").filter({ hasText: "SHIPFREE" })
    await expect(chip).toBeVisible({ timeout: 40_000 })
    await expect(chip).toContainText(/at delivery|auto/)
    await expect(
      page.getByRole("button", { name: "Remove promotion SHIPFREE" })
    ).toHaveCount(0)
    await expect(page.getByText(/cannot be removed/i)).toBeVisible()
  })
})
