import { expect, test as setup } from "@playwright/test"

import { registerCustomer, uniqueEmail } from "./helpers"

/**
 * A signed-in customer for the tests that need an account. Registered through
 * the UI, so the session cookie is exactly the one a real customer gets.
 */
const authFile = "e2e/.auth/customer.json"

setup("authenticate as a customer", async ({ page }) => {
  const email = uniqueEmail()
  await registerCustomer(page, email)
  await expect(page.getByTestId("welcome-message")).toBeVisible({ timeout: 30_000 })
  await page.context().storageState({ path: authFile })
})
