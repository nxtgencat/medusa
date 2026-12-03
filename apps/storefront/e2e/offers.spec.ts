import { expect, test } from "@playwright/test"

/**
 * The store announces its free-delivery offer in eight places. Every one reads
 * the live promotion, so the promise and the charge are the same number.
 *
 * The banner is the visible contract: if it names ₹12,000, that is the figure
 * the promotion carries. The route's own shape is covered by the backend
 * integration test.
 */
test.describe("the offer", () => {
  test("the announcement names the promotion's threshold", async ({ page }) => {
    await page.goto("/in")

    const bar = page.getByTestId("announcement-bar")
    await expect(bar).toBeVisible()
    await expect(bar).toContainText("12,000")
    await expect(bar).toContainText("Free standard delivery")
  })

  test("the shipping page repeats the same sentence", async ({ page }) => {
    await page.goto("/in/shipping")
    const policy = page.getByTestId("policy-page")
    await expect(policy).toContainText("Free standard delivery on orders over")
    await expect(policy).toContainText("12,000")
  })

  test("the footer repeats the same offer", async ({ page }) => {
    await page.goto("/in")
    await expect(page.getByRole("contentinfo")).toContainText("Free delivery over")
  })

  test("an empty cart shows no free-delivery progress", async ({ page }) => {
    await page.goto("/in/cart")
    await expect(page.getByTestId("free-delivery-progress")).toHaveCount(0)
  })
})
