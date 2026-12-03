import { expect, test } from "@playwright/test"

import { addCurrentProductToCart, cartBadgeCount, openFirstProduct } from "./helpers"

/**
 * The cart has one source of truth. These tests exist because the header badge
 * and the drawer were once fed by two separate reads and could disagree.
 */
test.describe("cart parity", () => {
  test("the badge and the drawer agree after add, change and remove", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)

    const drawer = page.getByTestId("cart-drawer")
    await expect(drawer).toBeVisible()
    await expect(page.getByTestId("drawer-line-quantity")).toHaveText("1")
    expect(await cartBadgeCount(page)).toBe(1)

    await page.getByTestId("drawer-quantity-increase").click()
    await expect(page.getByTestId("drawer-line-quantity")).toHaveText("2")
    await expect
      .poll(async () => cartBadgeCount(page), { timeout: 20_000 })
      .toBe(2)

    await page.getByTestId("drawer-line-remove").click()
    await expect
      .poll(async () => cartBadgeCount(page), { timeout: 20_000 })
      .toBe(0)
  })
})
