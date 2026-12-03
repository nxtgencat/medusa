import { expect, test } from "@playwright/test"

import {
  addCurrentProductToCart,
  cartBadgeCount,
  chooseDelivery,
  chooseOnlinePayment,
  fillAddress,
  goToCheckout,
  openFirstProduct,
  submitAddress,
  uniqueEmail,
} from "./helpers"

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

  test("a second add after closing the drawer accumulates", async ({ page }) => {
    await openFirstProduct(page)
    const handle = page.url()
    await addCurrentProductToCart(page)

    // Close the drawer the way a customer does, then add the same piece again.
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    const add = page.getByTestId("add-product-button")
    await expect(add).toBeEnabled()
    await add.click()

    await expect
      .poll(async () => cartBadgeCount(page), { timeout: 30_000 })
      .toBe(2)
    await expect(page.getByTestId("drawer-line-quantity")).toHaveText("2")
    expect(page.url()).toBe(handle)
  })

  test("adding raises no success toast", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0)
  })
})

test.describe("sticky header", () => {
  const routes = [
    "/in",
    "/in/shop",
    "/in/products/nataraja",
    "/in/collections/lord-shiva",
    "/in/cart",
    "/in/account",
    "/in/shipping",
  ]

  for (const route of routes) {
    test(`the header stays at the top on ${route}`, async ({ page }) => {
      await page.goto(route)
      const header = page.getByRole("banner")
      await expect(header).toBeVisible()

      await page.mouse.wheel(0, 1400)
      await page.waitForTimeout(400)

      await expect(header).toHaveCSS("position", "sticky")
      const box = await header.boundingBox()
      expect(box).not.toBeNull()
      expect(Math.round(box!.y)).toBe(0)
    })
  }
})

test.describe("delivery availability", () => {
  test("an embargoed PIN is named, with the courier", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    await goToCheckout(page)
    await fillAddress(page, uniqueEmail())
    // 500081 is embargoed by Delhivery itself, verified against the live API.
    await page.getByTestId("shipping-postal-code-input").fill("500081")
    await submitAddress(page)

    const message = page.getByTestId("delivery-unserviceable-message")
    await expect(message).toBeVisible({ timeout: 60_000 })
    await expect(message).toContainText("500081")
    await expect(message).toContainText("Delhivery")
  })
})

test.describe("checkout payment", () => {
  test("an unreachable payment status does not remove the pay button", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    await goToCheckout(page)
    await fillAddress(page, uniqueEmail())
    await submitAddress(page)
    await chooseDelivery(page)
    await chooseOnlinePayment(page)

    // The status route is a read used only for messaging. Its failure must not
    // be read as "payment in flight", or the customer has no way to pay.
    await page.route("**/payment-status**", (route) => route.abort())

    const pay = page.getByRole("button", { name: /pay and place order/i })
    await expect(pay).toBeVisible({ timeout: 30_000 })
    await expect(pay).toBeEnabled()
  })

  test("a prepaid review offers exactly one pay button", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)

    // Close the drawer so the checkout links are clickable.
    await page.keyboard.press("Escape")
    await expect(page.getByTestId("cart-drawer")).toBeHidden()

    await goToCheckout(page)
    await fillAddress(page, uniqueEmail())
    await submitAddress(page)
    await chooseDelivery(page)
    await chooseOnlinePayment(page)

    const pay = page.getByRole("button", { name: /pay and place order/i })
    await expect(pay).toBeVisible({ timeout: 30_000 })
    await expect(pay).toHaveCount(1)
    await expect(pay).toBeEnabled()
  })
})