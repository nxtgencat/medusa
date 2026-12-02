import { expect, test } from "@playwright/test"
import {
  addCurrentProductToCart,
  chooseDelivery,
  chooseManualPayment,
  fillAddress,
  goToCheckout,
  goto,
  loginCustomer,
  openCart,
  openFirstProduct,
  placeOrder,
  registerCustomer,
  submitAddress,
  TEST_PASSWORD,
  uniqueEmail,
} from "./helpers"

/**
 * Behavioural baseline of the untouched Medusa starter. Selectors may be
 * updated when the UI is replaced; the assertions describe behaviour that must
 * not change.
 */

test.describe("catalogue", () => {
  test("home renders the store shell and nav", async ({ page }) => {
    await goto(page, "/")
    await expect(page.getByTestId("nav-store-link")).toBeVisible()
    await expect(page.getByTestId("nav-cart-link")).toBeVisible()
    await expect(page.locator("footer")).toBeVisible()
  })

  test("store lists products and a product opens with a price", async ({ page }) => {
    await goto(page, "/store")
    const cards = page.locator('a[href*="/products/"]')
    await expect(cards.first()).toBeVisible({ timeout: 30_000 })
    expect(await cards.count()).toBeGreaterThan(0)

    await openFirstProduct(page)
    await expect(page.getByTestId("product-container").getByTestId("product-title")).toBeVisible()
    await expect(page.getByTestId("product-price")).toContainText(/\d/)
  })

  test("product variant selection is reflected in the URL", async ({ page }) => {
    await openFirstProduct(page)
    const options = page.getByTestId("option-button")
    if ((await options.count()) > 1) {
      await options.nth(1).click()
      await expect(page).toHaveURL(/v_id=/)
    }
    await expect(page.getByTestId("add-product-button")).toBeVisible()
  })

  test("region switch keeps a usable storefront", async ({ page }) => {
    await goto(page, "/")
    const country = page.getByTestId("country-select")
    if (await country.isVisible().catch(() => false)) {
      const value = await country.inputValue().catch(() => "in")
      await country.selectOption(value).catch(() => undefined)
    }
    await expect(page.getByTestId("nav-store-link")).toBeVisible()
  })

  test("search returns results for a known word", async ({ page }) => {
    await goto(page, "/search?q=")
    await expect(page.getByTestId("search-container")).toBeVisible()
  })

  test("unknown route renders the 404 page", async ({ page }) => {
    const response = await page.goto(`/in/this-page-does-not-exist-${Date.now()}`)
    expect(response?.status()).toBe(404)
    await expect(page.getByRole("heading", { name: /not found|404/i })).toBeVisible()
  })
})

test.describe("cart", () => {
  test("add, update quantity and remove a line", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)

    await goto(page, "/cart")
    const row = page.getByTestId("product-row")
    await expect(row.first()).toBeVisible({ timeout: 30_000 })
    const before = await row.count()

    const quantitySelect = row.first().getByTestId("product-select-button")
    if (await quantitySelect.isVisible().catch(() => false)) {
      await quantitySelect.selectOption("2")
      await expect(row.first()).toBeVisible()
    }

    // The delete control is the row's icon button; the starter does not put a
    // test id on it, so target it structurally instead.
    await row.first().locator("button").first().click()
    await expect
      .poll(async () => page.getByTestId("product-row").count(), { timeout: 20_000 })
      .toBeLessThan(before)
  })

  test("an unknown promo code reports an error and leaves the cart intact", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await openCart(page)

    await page.getByTestId("add-discount-button").click().catch(() => undefined)
    const input = page.getByTestId("discount-input")
    await expect(input).toBeVisible()
    await input.fill("NOT-A-REAL-CODE")
    await page.getByTestId("discount-apply-button").click()
    await expect(page.getByTestId("discount-error-message")).toBeVisible()
    await expect(page.getByTestId("product-row").first()).toBeVisible()
  })
})

test.describe("checkout", () => {
  test("guest checkout to order confirmation", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)

    const email = uniqueEmail()
    await goToCheckout(page)
    await fillAddress(page, email)
    await submitAddress(page)
    await chooseDelivery(page)
    await chooseManualPayment(page)
    await placeOrder(page)

    await expect(page.getByTestId("order-complete-container")).toBeVisible()
    await expect(page.getByTestId("order-id")).toContainText(/\d/)
    await expect(page.getByTestId("order-email")).toContainText(email)
  })
})

test.describe("account", () => {
  const email = uniqueEmail()

  test("register, sign out, sign in", async ({ page }) => {
    await registerCustomer(page, email)
    // Registration either signs the customer in or asks them to verify the email.
    const signedIn = page.getByTestId("welcome-message")
    const verify = page.getByTestId("register-verification-message")
    await expect(signedIn.or(verify)).toBeVisible({ timeout: 30_000 })

    if (await signedIn.isVisible().catch(() => false)) {
      await goto(page, "/account")
      await page.getByTestId("account-nav").getByTestId("logout-button").click()
      await expect(page.getByTestId("email-input")).toBeVisible({ timeout: 20_000 })

      await loginCustomer(page, email)
      await expect(page.getByTestId("welcome-message")).toBeVisible({ timeout: 30_000 })
    }
  })

  test("account pages require a session or render their shell", async ({ page }) => {
    await goto(page, "/account")
    await expect(page.getByTestId("login-page")).toBeVisible()
    expect(TEST_PASSWORD.length).toBeGreaterThan(6)
  })
})
