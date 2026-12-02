import { expect, test } from "@playwright/test"
import {
  addCurrentProductToCart,
  cartBadgeCount,
  chooseDelivery,
  chooseManualPayment,
  fillAddress,
  goToCheckout,
  goto,
  loginCustomer,
  openFirstProduct,
  placeOrder,
  registerCustomer,
  submitAddress,
  TEST_PASSWORD,
  uniqueEmail,
} from "./helpers"

/**
 * Behavioural baseline. The selectors follow the migrated UI; the assertions
 * describe behaviour that must not change from the untouched starter.
 */

test.describe("catalogue", () => {
  test("home renders the store shell and nav", async ({ page }) => {
    await goto(page, "/")
    await expect(page.getByRole("link", { name: "Srishti Artlier, home" }).first()).toBeVisible()
    await expect(page.getByTestId("nav-cart-link")).toBeVisible()
    await expect(page.locator("footer")).toBeVisible()
    await expect(page.getByRole("heading", { name: /where divinity/i })).toBeVisible()
  })

  test("the collections panel shows every realm with its cover image", async ({ page }) => {
    await goto(page, "/")
    await page.getByRole("button", { name: "Collections" }).hover()

    const panel = page.locator("#mega-panel")
    await expect(panel).toBeVisible()

    const links = panel.getByRole("link")
    await expect(links).toHaveCount(4)

    // Every realm must carry a loaded photograph, not the empty velvet well the
    // panel showed when it read a collection field Medusa does not have.
    const images = panel.locator("img")
    await expect(images).toHaveCount(4)
    for (const image of await images.all()) {
      const loaded = await image.evaluate(
        (element) => (element as HTMLImageElement).naturalWidth > 0
      )
      expect(loaded).toBe(true)
    }
  })

  test("shop lists products and a product opens with a price", async ({ page }) => {
    await goto(page, "/shop")
    const cards = page.locator('a[href*="/products/"]')
    await expect(cards.first()).toBeVisible({ timeout: 30_000 })
    expect(await cards.count()).toBeGreaterThan(0)
    await expect(page.getByTestId("listing-count")).toContainText(/\d+/)

    await openFirstProduct(page)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(page.getByTestId("add-product-button")).toBeVisible()
    await expect(page.getByText(/₹/).first()).toBeVisible()
  })

  test("filters and sort are carried in the URL and survive reload", async ({ page }) => {
    await goto(page, "/shop")
    const filters = page.getByRole("complementary", { name: "Filters" })
    await filters.getByRole("button", { name: /under ₹1,000/i }).click()
    await expect(page).toHaveURL(/price=under-1000/)
    await page.reload()
    await expect(
      page.getByRole("complementary", { name: "Filters" }).getByRole("button", { name: /under ₹1,000/i })
    ).toHaveAttribute("aria-pressed", "true")
    await page.getByRole("button", { name: /^clear all$/i }).first().click()
    await expect(page).not.toHaveURL(/price=/)
  })

  test("search returns results for a known word", async ({ page }) => {
    await goto(page, "/search?q=nataraja")
    await expect(page.locator('a[href*="/products/nataraja"]').first()).toBeVisible({
      timeout: 30_000,
    })
  })

  test("unknown route renders the not-found page", async ({ page }) => {
    const response = await page.goto(`/in/this-page-does-not-exist-${Date.now()}`)
    expect(response?.status()).toBe(404)
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/not found|does not exist|path/i)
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

    const stepper = row.first().getByRole("button", { name: /increase/i })
    await stepper.click()
    await expect(row.first()).toContainText("₹", { timeout: 20_000 })

    await row.first().getByTestId("product-delete-button").click()
    await expect
      .poll(async () => page.getByTestId("product-row").count(), { timeout: 20_000 })
      .toBeLessThan(before)
  })

  test("cart badge reflects the lines in the cart", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await goto(page, "/cart")
    expect(await cartBadgeCount(page)).toBeGreaterThan(0)
  })

  test("the badge updates without leaving the product page", async ({ page }) => {
    await goto(page, "/products/nataraja")
    const before = await cartBadgeCount(page)
    const add = page.getByTestId("add-product-button")
    await expect(add).toBeEnabled()
    await add.click()
    await expect
      .poll(async () => cartBadgeCount(page), { timeout: 20_000 })
      .toBeGreaterThan(before)
  })

  test("the cart shows a discount but no code field", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await goto(page, "/cart")

    // The code is entered at checkout; the cart only reports a discount Medusa
    // has already applied, automatic or otherwise.
    await expect(page.getByTestId("discount-input")).toHaveCount(0)
    await expect(page.getByTestId("product-row").first()).toBeVisible()
    await expect(page.getByTestId("cart-total")).toContainText(/₹/)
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

  test("back and refresh mid-flow keep the step from the URL", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)

    await goToCheckout(page)
    await fillAddress(page, uniqueEmail())
    await submitAddress(page)

    await page.reload()
    await expect(page).toHaveURL(/step=delivery/)
    await expect(page.getByTestId("delivery-options-container")).toBeVisible({ timeout: 30_000 })

    await page.goBack()
    await expect(page).toHaveURL(/step=address/)
  })

  test("an invalid promotion code reports the code and leaves the total alone", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await goToCheckout(page)

    const input = page.getByTestId("discount-input")
    await expect(input).toBeVisible()
    const totalBefore = await page.getByTestId("cart-total").innerText()

    await input.fill("NOTAREALCODE")
    await page.getByTestId("discount-apply-button").click()
    await expect(page.getByTestId("discount-error-message")).toContainText(
      /not a valid coupon code/i,
      { timeout: 20_000 }
    )
    await expect(page.getByTestId("cart-total")).toHaveText(totalBefore)
  })
})

test.describe("account", () => {
  const email = uniqueEmail()
  let registered = false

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

  test("overview, profile, addresses and orders render", async ({ page }) => {
    await goto(page, "/account")
    await expect(page.getByTestId("welcome-message")).toBeVisible()
    await expect(page.getByTestId("overview-page-wrapper")).toBeVisible()

    await goto(page, "/account/profile")
    await expect(page.getByTestId("profile-page-wrapper")).toBeVisible()

    await goto(page, "/account/addresses")
    await expect(page.getByTestId("addresses-page-wrapper")).toBeVisible()

    await goto(page, "/account/orders")
    await expect(page.getByTestId("orders-page-wrapper")).toBeVisible()
  })

  test("sign out ends the session", async ({ page }) => {
    await goto(page, "/account")
    const nav = page.getByTestId("account-nav")
    await nav.getByTestId("logout-button").click()
    await expect(page.getByTestId("email-input")).toBeVisible({ timeout: 20_000 })
    expect(TEST_PASSWORD.length).toBeGreaterThan(6)
  })
})
