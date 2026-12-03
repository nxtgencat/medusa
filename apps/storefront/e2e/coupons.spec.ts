import { expect, test } from "@playwright/test"

import {
  addCurrentProductToCart,
  fillAddress,
  goto,
  goToCheckout,
  openFirstProduct,
  submitAddress,
} from "./helpers"

/**
 * A customer must be able to see which codes are applied and remove a specific
 * one. Automatic promotions cannot be removed by the customer at all, which is
 * not a defect: they belong to the store, not the cart.
 */
test.describe("applied coupons", () => {
  test("two codes stack, are named, and one can be removed by itself", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    await goToCheckout(page)
    await fillAddress(page, `rm-${Date.now()}@example.test`)
    await submitAddress(page)

    // First code.
    await page.getByTestId("discount-input").fill("RM10")
    await page.getByTestId("discount-apply-button").click()
    await expect(page.getByText("RM10", { exact: true })).toBeVisible({ timeout: 30_000 })

    // Second code stacks.
    await page.getByTestId("discount-input").fill("RM20")
    await page.getByTestId("discount-apply-button").click()
    await expect(page.getByText("RM20", { exact: true })).toBeVisible({ timeout: 30_000 })

    const chips = page.locator("[aria-label^='Remove promotion']")
    await expect(chips).toHaveCount(2)

    // Remove one; the other must survive.
    await page.getByRole("button", { name: "Remove promotion RM10" }).click()
    await expect(page.getByRole("button", { name: "Remove promotion RM10" })).toHaveCount(0, {
      timeout: 30_000,
    })
    await expect(page.getByRole("button", { name: "Remove promotion RM20" })).toBeVisible()
  })

  test("an automatic promotion is named and has no remove control", async ({ page }) => {
    // SHIPFREE needs ₹12,000 of goods, so the cart must qualify before the
    // automatic promotion exists at all.
    await goto(page, "/products/aadi-yogi")
    await page.getByRole("button", { name: /increase/i }).first().click()
    await page.getByRole("button", { name: /increase/i }).first().click()
    await page.getByRole("button", { name: /increase/i }).first().click()
    await page.getByRole("button", { name: /increase/i }).first().click()
    await page.getByTestId("add-product-button").click()
    await expect(page.getByTestId("cart-drawer")).toBeVisible({ timeout: 20_000 })
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    await goToCheckout(page)
    await fillAddress(page, `auto-${Date.now()}@example.test`)
    await submitAddress(page)

    // The promotion is automatic and applies with no code entered. Before a
    // shipping method exists it reads "at delivery", which is the honest state.
    const chip = page.getByTestId("applied-promotion").filter({ hasText: "SHIPFREE" })
    await expect(chip).toBeVisible({ timeout: 40_000 })
    await expect(chip).toContainText(/at delivery|auto/)
    await expect(page.getByRole("button", { name: "Remove promotion SHIPFREE" })).toHaveCount(0)
    await expect(page.getByText(/cannot be removed/i)).toBeVisible()
  })
})
