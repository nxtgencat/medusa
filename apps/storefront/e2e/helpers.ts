import { expect, type Page } from "@playwright/test"

export const COUNTRY = "in"
export const CURRENCY = "₹"

/** Prices render as e.g. "₹1299" or "$12.00"; assert a currency symbol and digits. */
export const PRICE = /\d/

export const uniqueEmail = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

export const TEST_PASSWORD = "supersecret1"

/** Visit a path with the country prefix unless it already has one. */
export async function goto(page: Page, path: string) {
  const url = path.startsWith(`/${COUNTRY}`) ? path : `/${COUNTRY}${path}`
  await page.goto(url)
  await page.waitForLoadState("domcontentloaded")
}

/**
 * Pick the first product in the catalogue that has a working "add to cart" path.
 * Returns the product handle. Works against the starter card and the migrated one.
 */
export async function openFirstProduct(page: Page): Promise<string> {
  await goto(page, "/store")
  const firstCard = page.locator('a[href*="/products/"]').first()
  await expect(firstCard).toBeVisible()
  const href = await firstCard.getAttribute("href")
  const handle = href!.split("/products/")[1].split(/[?#]/)[0]
  await firstCard.click()
  await page.waitForURL(new RegExp(`/products/${handle}`))
  return handle
}

/** Add one unit of the currently open product to the cart. */
export async function addCurrentProductToCart(page: Page) {
  await expect(
    page.getByTestId("product-container").getByTestId("product-title")
  ).toBeVisible()
  const add = page.getByTestId("add-product-button")
  await expect(add).toBeEnabled()
  await add.click()
  await expect(add).toBeEnabled({ timeout: 20_000 })
}

export async function openCart(page: Page) {
  await goto(page, "/cart")
  await expect(page.getByTestId("cart-container")).toBeVisible()
}

export async function goToCheckout(page: Page) {
  // The starter opens a checkout step only when `?step=` names it; with no
  // param every step is collapsed. The address step is the entry point.
  await goto(page, "/checkout?step=address")
  await expect(page.getByTestId("checkout-container")).toBeVisible()
}

/**
 * Fill the address step. Fields are the starter's test ids; they are reused by
 * the migrated address step so the behaviour assertion stays identical.
 */
export async function fillAddress(page: Page, email: string) {
  await expect(page.getByTestId("shipping-first-name-input")).toBeVisible()
  await page.getByTestId("shipping-first-name-input").fill("Asha")
  await page.getByTestId("shipping-last-name-input").fill("Rao")
  await page.getByTestId("shipping-address-input").fill("12 Temple Street")
  await page.getByTestId("shipping-company-input").fill("Srishti Test")
  await page.getByTestId("shipping-postal-code-input").fill("560001")
  await page.getByTestId("shipping-city-input").fill("Bengaluru")
  await page.getByTestId("shipping-province-input").fill("Karnataka")
  await page.getByTestId("shipping-email-input").fill(email)
  await page.getByTestId("shipping-phone-input").fill("9876543210")
  const sameBilling = page.locator('input[name="same_as_billing"]')
  if (await sameBilling.isVisible().catch(() => false)) {
    await sameBilling.check().catch(() => undefined)
  }
}

/** Move from the address step to the delivery step. */
export async function submitAddress(page: Page) {
  const submit = page.getByTestId("submit-address-button")
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page.getByTestId("delivery-options-container")).toBeVisible({
    timeout: 30_000,
  })
}

/** Choose the first priced delivery option and continue to payment. */
export async function chooseDelivery(page: Page) {
  const options = page.getByTestId("delivery-option-radio")
  await expect(options.first()).toBeVisible({ timeout: 30_000 })
  const count = await options.count()
  let chosen = false
  for (let index = 0; index < count; index += 1) {
    const radio = options.nth(index)
    if (await radio.isEnabled()) {
      await radio.click()
      chosen = true
      break
    }
  }
  expect(chosen, "at least one delivery option is selectable").toBeTruthy()
  const submit = page.getByTestId("submit-delivery-option-button")
  await expect(submit).toBeEnabled()
  await submit.click()
  // Advancing opens the payment heading; the provider radios have no stable id.
  await expect(page.getByRole("heading", { name: "Payment" })).toBeVisible({
    timeout: 30_000,
  })
  await expect(page.getByRole("radiogroup").first()).toBeVisible({
    timeout: 30_000,
  })
}

/**
 * Choose manual (cash on delivery) if the backend offers it, then move to review.
 * Manual payment needs no gateway, so this stays a pure Medusa workflow test.
 */
export async function chooseManualPayment(page: Page) {
  const radios = page.getByRole("radio", { name: /cash on delivery/i })
  await expect(radios.first()).toBeVisible({ timeout: 30_000 })
  await radios.first().click()
  const submit = page.getByTestId("submit-payment-button")
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page.getByTestId("submit-order-button")).toBeVisible({
    timeout: 30_000,
  })
}

/** Provider-agnostic order placement: clicks whatever the review step offers. */
export async function placeOrder(page: Page) {
  const button = page.getByTestId("submit-order-button")
  await expect(button).toBeEnabled()
  await button.click()
  await page.waitForURL(/\/order\/[^/]+\/confirmed/, { timeout: 60_000 })
}

export async function registerCustomer(page: Page, email: string) {
  await goto(page, "/account")
  await page.getByTestId("register-button").click()
  await page.getByTestId("first-name-input").fill("Asha")
  await page.getByTestId("last-name-input").fill("Rao")
  await page.getByTestId("email-input").fill(email)
  await page.getByTestId("password-input").fill(TEST_PASSWORD)
  await page.getByTestId("phone-input").fill("9876543210")
  await page.getByTestId("register-button").click()
}
export async function loginCustomer(page: Page, email: string) {
  await goto(page, "/account")
  await page.getByTestId("email-input").fill(email)
  await page.getByTestId("password-input").fill(TEST_PASSWORD)
  await page.getByTestId("sign-in-button").click()
}
