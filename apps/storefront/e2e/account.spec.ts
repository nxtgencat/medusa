import { expect, test } from "@playwright/test"
import {
  addCurrentProductToCart,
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
    await expect(nav.getByRole("link", { name: "Orders" })).toBeVisible()
    await expect(nav.getByRole("link", { name: "Profile" })).toBeVisible()
    await expect(nav.getByRole("link", { name: "Addresses" })).toBeVisible()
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
    const modal = page.getByRole("dialog")
    await expect(modal).toBeVisible()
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
    const empty = page.getByText(/no orders yet/i)
    await expect(orderCard.or(empty)).toBeVisible({ timeout: 20_000 })
  })
})

test.describe("policy pages", () => {
  for (const path of ["/shipping", "/returns", "/terms", "/privacy", "/faq", "/care", "/help"]) {
    test(`${path} renders a policy page`, async ({ page }) => {
      await goto(page, path)
      await expect(page.getByTestId("policy-page")).toBeVisible()
    })
  }

  test("/contact offers a real channel, not a form that discards a message", async ({ page }) => {
    await goto(page, "/contact")
    await expect(page.getByRole("heading", { level: 1, name: /write to a person/i })).toBeVisible()
    await expect(page.getByRole("link", { name: /whatsapp/i }).first()).toHaveAttribute(
      "href",
      /wa\.me/
    )
    await expect(page.getByRole("link", { name: /care@/i }).first()).toHaveAttribute(
      "href",
      /^mailto:/
    )
  })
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
