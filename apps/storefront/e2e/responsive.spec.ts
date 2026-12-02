import { expect, test } from "@playwright/test"

import { addCurrentProductToCart, goto, openFirstProduct } from "./helpers"

/**
 * Every migrated page, at the three widths the brief names. These assert the
 * page renders its content and has no horizontal overflow, which is the failure
 * that actually breaks a layout at a narrow width.
 */
const PAGES: { path: string; marker: RegExp }[] = [
  { path: "/", marker: /where divinity/i },
  { path: "/shop", marker: /everything in the catalogue/i },
  { path: "/collections", marker: /four sacred realms/i },
  { path: "/collections/lord-shiva", marker: /lord shiva/i },
  { path: "/products/nataraja", marker: /nataraja/i },
  { path: "/search?q=shiva", marker: /results for/i },
  { path: "/craft", marker: /printed, then touched/i },
  { path: "/contact", marker: /write to a person/i },
  { path: "/faq", marker: /questions/i },
  { path: "/shipping", marker: /shipping and packing/i },
  { path: "/returns", marker: /returns/i },
  { path: "/care", marker: /care/i },
  { path: "/terms", marker: /terms/i },
  { path: "/privacy", marker: /privacy/i },
  { path: "/help", marker: /help/i },
  { path: "/cart", marker: /before you light it/i },
]

const WIDTHS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
]

test.describe("account pages while signed in", () => {
  test.use({ storageState: "e2e/.auth/customer.json" })

  for (const accountPage of [
    { path: "/account", marker: /namaste|your account/i },
    { path: "/account/orders", marker: /orders/i },
    { path: "/account/addresses", marker: /addresses/i },
    { path: "/account/profile", marker: /profile/i },
  ]) {
    test(`${accountPage.path} renders signed in`, async ({ page }) => {
      await goto(page, accountPage.path)
      await expect(
        page.getByRole("heading", { level: 1, name: accountPage.marker }).first()
      ).toBeVisible({ timeout: 30_000 })
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
      expect(overflow).toBeLessThanOrEqual(2)
    })
  }
})

for (const viewport of WIDTHS) {
  test.describe(`${viewport.name} (${viewport.width}px)`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const page of PAGES) {
      test(`${page.path} renders without horizontal overflow`, async ({ page: browserPage }) => {
        await goto(browserPage, page.path)
        await expect(
          browserPage.getByRole("heading", { level: 1, name: page.marker }).first()
        ).toBeVisible({ timeout: 30_000 })

        // A page that scrolls sideways is broken on a phone even if it "renders".
        const overflow = await browserPage.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        )
        expect(overflow, `${page.path} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(2)
      })
    }
  })
}

test.describe("mobile interactions", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("the mobile menu opens and navigates", async ({ page }) => {
    await goto(page, "/")
    await page.getByRole("button", { name: "Open menu" }).click()
    const menu = page.getByRole("dialog", { name: "Menu" })
    await expect(menu).toBeVisible()
    await menu.getByRole("link", { name: /shop all/i }).click()
    await expect(page).toHaveURL(/\/shop/)
  })

  test("search opens, searches, and closes", async ({ page }) => {
    await goto(page, "/")
    await page.getByTestId("nav-search-button").click()
    const dialog = page.getByRole("dialog", { name: "Search" })
    await expect(dialog).toBeVisible()
    await page.getByTestId("search-input").fill("nataraja")
    await expect(page.getByTestId("search-hit-link").first()).toBeVisible({ timeout: 20_000 })
    await page.getByTestId("close-search-drawer").click()
    await expect(dialog).toBeHidden()
  })

  test("the cart drawer opens with the cart icon", async ({ page }) => {
    await openFirstProduct(page)
    await addCurrentProductToCart(page)
    await goto(page, "/")
    await page.getByTestId("nav-cart-link").click()
    await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible()
  })
})
