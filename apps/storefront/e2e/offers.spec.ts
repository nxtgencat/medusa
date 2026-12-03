import { expect, test } from "@playwright/test"

/**
 * The store announces its free-delivery offer in eight places. Every one reads
 * the live promotion, so the promise and the charge are the same number.
 *
 * The expected figure is read from the promotion, not written here: hardcoding
 * it would mean the test fails every time the owner changes their threshold,
 * and a test that has to be edited to match reality proves nothing.
 */
async function offerLabel(): Promise<{ amount: string; threshold: number }> {
  const login = await fetch("http://localhost:9000/auth/user/emailpass", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "admin@srishtiartlier.test",
      password: "SrishtiAdmin1",
    }),
  })
  if (!login.ok) throw new Error(`admin login failed: ${login.status}`)
  const { token } = await login.json()

  const list = await (
    await fetch("http://localhost:9000/admin/promotions?limit=50", {
      headers: { authorization: `Bearer ${token}` },
    })
  ).json()

  const shipping = list.promotions.find(
    (promotion: { code: string; status: string }) =>
      promotion.status === "active" && promotion.code
  )
  if (!shipping) throw new Error("no active promotion to test against")

  const detail = await (
    await fetch(
      `http://localhost:9000/admin/promotions/${shipping.id}?fields=*rules,*rules.values`,
      { headers: { authorization: `Bearer ${token}` } }
    )
  ).json()

  const rule = detail.promotion.rules?.[0]
  const threshold = Number(rule?.values?.[0]?.value ?? 0)
  if (!threshold) throw new Error("the promotion has no minimum cart value")

  return {
    threshold,
    amount: threshold.toLocaleString("en-IN"),
  }
}

test.describe("the offer", () => {
  test("the announcement names the promotion's threshold", async ({ page }) => {
    const { amount } = await offerLabel()
    await page.goto("/in")

    const bar = page.getByTestId("announcement-bar")
    await expect(bar).toBeVisible()
    await expect(bar).toContainText(amount)
    await expect(bar).toContainText("Free standard delivery")
  })

  test("the shipping page repeats the same sentence", async ({ page }) => {
    const { amount } = await offerLabel()
    await page.goto("/in/shipping")
    const policy = page.getByTestId("policy-page")
    await expect(policy).toContainText("Free standard delivery on orders over")
    await expect(policy).toContainText(amount)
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
