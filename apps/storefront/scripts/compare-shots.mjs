import { chromium } from "@playwright/test"
import { mkdir } from "node:fs/promises"

/**
 * Side-by-side capture: the same view, at the same width, in the source UI and
 * the migrated storefront. Run with `node scripts/compare-shots.mjs` while both
 * dev servers are up (source :5273, storefront :8000).
 */
const PAIRS = [
  { name: "home", source: "/", target: "/in" },
  { name: "shop", source: "/shop", target: "/in/shop" },
  { name: "product", source: "/product/nataraja", target: "/in/products/nataraja" },
  { name: "craft", source: "/craft", target: "/in/craft" },
  { name: "contact", source: "/contact", target: "/in/contact" },
  { name: "faq", source: "/faq", target: "/in/faq" },
  { name: "shipping", source: "/shipping", target: "/in/shipping" },
  { name: "returns", source: "/returns", target: "/in/returns" },
  { name: "terms", source: "/terms", target: "/in/terms" },
]

const WIDTHS = [
  { label: "mobile", width: 390, height: 844 },
  { label: "tablet", width: 768, height: 1024 },
  { label: "desktop", width: 1440, height: 900 },
]

const outDir = "screenshots/compare"

const browser = await chromium.launch()

for (const width of WIDTHS) {
  const context = await browser.newContext({
    viewport: { width: width.width, height: width.height },
  })
  const page = await context.newPage()

  for (const pair of PAIRS) {
    for (const [side, origin, path] of [
      ["source", "http://localhost:5273", pair.source],
      ["target", "http://localhost:8000", pair.target],
    ]) {
      await page.goto(`${origin}${path}`, { waitUntil: "networkidle" })
      // Let reveal animations settle so the two are compared at rest.
      await page.waitForTimeout(900)
      await mkdir(outDir, { recursive: true })
      await page.screenshot({
        path: `${outDir}/${width.label}-${pair.name}-${side}.png`,
        fullPage: false,
      })
    }
  }

  await context.close()
}

await browser.close()
console.log(`Captured ${PAIRS.length * WIDTHS.length * 2} screenshots in ${outDir}`)
