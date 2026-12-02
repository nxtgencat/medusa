import { chromium } from "@playwright/test"
import { readFile } from "node:fs/promises"

/** Builds a source | migrated contact sheet per page, at one width. */
const pairs = process.argv.slice(2).length ? process.argv.slice(2) : ["home", "shop", "product"]
const width = process.env.SHOT_WIDTH ?? "desktop"

const browser = await chromium.launch()

for (const name of pairs) {
  const source = await readFile(`screenshots/compare/${width}-${name}-source.png`)
  const target = await readFile(`screenshots/compare/${width}-${name}-target.png`)

  const page = await browser.newPage({ viewport: { width: 2600, height: 950 } })
  await page.setContent(`
    <body style="margin:0;background:#111;display:flex;gap:8px;padding:8px">
      <div style="flex:1">
        <div style="color:#fff;font:12px sans-serif;padding:4px">SOURCE</div>
        <img src="data:image/png;base64,${source.toString("base64")}" style="width:100%">
      </div>
      <div style="flex:1">
        <div style="color:#fff;font:12px sans-serif;padding:4px">MIGRATED</div>
        <img src="data:image/png;base64,${target.toString("base64")}" style="width:100%">
      </div>
    </body>
  `)
  await page.screenshot({ path: `screenshots/compare/pair-${width}-${name}.png` })
  await page.close()
  console.log(`pair-${width}-${name}.png`)
}

await browser.close()
