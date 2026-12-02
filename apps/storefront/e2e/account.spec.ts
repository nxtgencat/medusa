import { expect, test } from "@playwright/test"
import {
  addCurrentProductToCart,
  COUNTRY,
  fillAddress,
  goToCheckout,
  goto,
  loginCustomer,
  openFirstProduct,
  placeOrder,
  chooseDelivery,
  chooseManualPayment,
  registerCustomer,
  submitAddress,
  uniqueEmail,
} from "./helpers"

/**
 * Account and policy baseline. A customer is registered through the UI in
 * `beforeAll`, then every account surface is exercised as that customer.
 */

const email = uniqueEmail()
let registered = false

test.describe.serial("account surfaces", () => {
  test.beforeEach(async ({ page }) => {
    if (!registered) {
      await registerCustomer(page, email)
      await expect(page.getByTestId("welcome-message")).toBeVisible({ timeout: 30_000 })
      registered = true
      return
    }
    await loginCustomer(page, email)
    await expect(page.getByTestId("welcome-message")).toBeVisible({ timeout: 30_000 })
  })

  test("overview greets the customer", async ({ page }) => {
    await goto(page, "/account")
    await expect(page.getByTestId("welcome-message")).toBeVisible()
    await expect(page.getByTestId("overview-page-wrapper")).toBeVisible()
    const nav = page.getByTestId("account-nav")
    await expect(nav.getByTestId("orders-link")).toBeVisible()
    await expect(nav.getByTestId("profile-link")).toBeVisible()
    await expect(nav.getByTestId("addresses-link")).toBeVisible()
  })

  test("profile form shows the customer's details", async ({ page }) => {
    await goto(page, "/account/profile")
    await expect(page.getByTestId("profile-page-wrapper")).toBeVisible()
    await expect(page.getByTestId("account-email-editor")).toBeVisible()
    await expect(page.getByTestId("account-name-editor")).toBeVisible()
    await expect(page.getByTestId("account-phone-editor")).toBeVisible()
  })

  test("addresses page can add and delete an address", async ({ page }) => {
    await goto(page, "/account/addresses")
    await expect(page.getByTestId("addresses-page-wrapper")).toBeVisible()

    const before = await page.getByTestId("address-container").count()
    await page.getByTestId("add-address-button").click()
    await expect(page.getByTestId("add-address-modal")).toBeVisible()

    const modal = page.getByTestId("add-address-modal")
    await modal.getByTestId("first-name-input").fill("Asha")
    await modal.getByTestId("last-name-input").fill("Rao")
    await modal.getByTestId("address-1-input").fill("9 Market Road")
    await modal.getByTestId("postal-code-input").fill("560002")
    await modal.getByTestId("city-input").fill("Bengaluru")
    await modal.getByTestId("state-input").fill("Karnataka")
    await modal.getByTestId("phone-input").fill("9876543210")
    await modal.getByTestId("save-button").click()

    await expect
      .poll(async () => page.getByTestId("address-container").count(), { timeout: 20_000 })
      .toBeGreaterThan(before)

    await page.getByTestId("address-delete-button").first().click()
    await expect
      .poll(async () => page.getByTestId("address-container").count(), { timeout: 20_000 })
      .toBe(before)
  })

  test("orders list renders its empty state", async ({ page }) => {
    await goto(page, "/account/orders")
    await expect(page.getByTestId("orders-page-wrapper")).toBeVisible()
    const orderCard = page.getByTestId("order-card")
    const empty = page.getByTestId("no-orders-container")
    await expect(orderCard.or(empty)).toBeVisible({ timeout: 20_000 })
  })
})

test.describe("policy pages", () => {
  for (const path of ["/shipping", "/returns", "/terms", "/privacy", "/contact"]) {
    test(`${path} renders a policy page`, async ({ page }) => {
      await goto(page, path)
      await expect(page.getByTestId("policy-page")).toBeVisible()
    })
  }
})

test.describe("checkout guards", () => {
  test("an empty cart does not reach the address form", async ({ page }) => {
    await goto(page, "/checkout?step=address")
    await expect(page.getByTestId("checkout-container")).toContainText(
      /not found|404|cart/i
    )
  })

  test("order confirmation is reachable after an order", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await goToCheckout(page)
    await fillAddress(page, uniqueEmail())
    await submitAddress(page)
    await chooseDelivery(page)
    await chooseManualPayment(page)
    await placeOrder(page)
    await expect(page.getByTestId("order-complete-container")).toBeVisible()
    const orderText = await page.getByTestId("order-id").innerText()
    expect(orderText).toMatch(/\d/)
  })
})
