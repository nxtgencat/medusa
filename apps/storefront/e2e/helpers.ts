import { expect, type Page } from "@playwright/test"

export const COUNTRY = "in"
export const TEST_PASSWORD = "supersecret1"

export const uniqueEmail = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`

/** Visit a path with the country prefix unless it already has one. */
export async function goto(page: Page, path: string) {
  const url = path.startsWith(`/${COUNTRY}`) ? path : `/${COUNTRY}${path}`
  await page.goto(url)
  await page.waitForLoadState("domcontentloaded")
}

/**
 * The nav cart badge is an accessible button labelled "Cart, N items"; the
 * assertion on the count is what matters, not how the number is rendered.
 */
export async function cartBadgeCount(page: Page): Promise<number> {
  const label = await page.getByTestId("nav-cart-link").getAttribute("aria-label")
  const match = /(\d+)/.exec(label ?? "")
  return match ? Number(match[1]) : 0
}

/** Open the first in-stock product from the shop listing and return its handle. */
export async function openFirstProduct(page: Page): Promise<string> {
  await goto(page, "/shop")
  const cards = page.locator('a[href*="/products/"]')
  await expect(cards.first()).toBeVisible()

  const count = await cards.count()
  for (let index = 0; index < count; index += 1) {
    const card = cards.nth(index)
    const href = await card.getAttribute("href")
    const handle = href!.split("/products/")[1].split(/[?#]/)[0]
    await card.click()
    await page.waitForURL(new RegExp(`/products/${handle}`))
    // A sold-out piece has no add button, so try the next one.
    if (await page.getByTestId("add-product-button").isVisible().catch(() => false)) {
      return handle
    }
    await goto(page, "/shop")
  }

  throw new Error("No in-stock product found in the catalogue")
}

/**
 * Add one unit of the currently open product. The cart drawer is the success
 * confirmation: a successful add opens it, and a failed add leaves it shut, so
 * the drawer's visibility is what proves the line reached Medusa.
 */
export async function addCurrentProductToCart(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  const add = page.getByTestId("add-product-button")
  await expect(add).toBeEnabled()
  await add.click()

  await expect(page.getByTestId("cart-drawer")).toBeVisible({ timeout: 20_000 })
  await expect(add).toBeEnabled({ timeout: 20_000 })
}

export async function goToCheckout(page: Page) {
  // The address step is the entry point; the open step is in the URL.
  await goto(page, "/checkout?step=address")
  await expect(page.getByTestId("checkout-container")).toBeVisible()
}

/** Fill the address step. Field ids are the starter's, reused by the new UI. */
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
}

/** Move from the address step to the delivery step. */
export async function submitAddress(page: Page) {
  const submit = page.getByTestId("submit-address-button")
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page).toHaveURL(/step=delivery/, { timeout: 30_000 })
  await expect(page.getByTestId("delivery-options-container")).toBeVisible({
    timeout: 30_000,
  })
}

/** Choose the first priced delivery option and continue to payment. */
export async function chooseDelivery(page: Page) {
  const options = page.getByTestId("delivery-option-radio")
  await expect(options.first()).toBeVisible({ timeout: 45_000 })
  await expect(options.first()).toBeEnabled({ timeout: 45_000 })
  await options.first().click()
  const submit = page.getByTestId("submit-delivery-option-button")
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page).toHaveURL(/step=payment/, { timeout: 30_000 })
  await expect(page.getByTestId("payment-methods-container")).toBeVisible()
}

/** Choose cash on delivery, the provider that needs no gateway. */
export async function chooseManualPayment(page: Page) {
  const cod = page.getByRole("radio", { name: /cash on delivery/i })
  await expect(cod).toBeVisible({ timeout: 30_000 })
  await cod.click()
  const submit = page.getByTestId("submit-payment-button")
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page).toHaveURL(/step=review/, { timeout: 30_000 })
  await expect(page.getByTestId("submit-order-button")).toBeVisible({
    timeout: 30_000,
  })
}

/** Choose the online gateway, which is the path a prepaid customer takes. */
export async function chooseOnlinePayment(page: Page) {
  const online = page.getByRole("radio", { name: /upi, cards/i })
  await expect(online).toBeVisible({ timeout: 30_000 })
  await online.click()
  const submit = page.getByTestId("submit-payment-button")
  await expect(submit).toBeEnabled({ timeout: 30_000 })
  await submit.click()
  await expect(page).toHaveURL(/step=review/, { timeout: 30_000 })
}

/** Provider-agnostic order placement. */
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
