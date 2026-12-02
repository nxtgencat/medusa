/**
 * Reconciles every sculpture's inventory level through the Admin API.
 *
 * Writing `inventory_level.stocked_quantity` with raw SQL updates the column but
 * not `raw_stocked_quantity`, which Medusa's inventory check reads, so the store
 * can report "insufficient inventory" for stock that looks present. This script
 * sets each level to a target stocked quantity through the API, which writes
 * both, and uses the available figure (stocked minus reserved) so existing
 * orders are respected.
 *
 *   MEDUSA_ADMIN_EMAIL=... MEDUSA_ADMIN_PASSWORD=... pnpm run fix:inventory
 */
const BACKEND = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const EMAIL = process.env.MEDUSA_ADMIN_EMAIL
const PASSWORD = process.env.MEDUSA_ADMIN_PASSWORD
const TARGET_AVAILABLE = Number(process.env.TARGET_AVAILABLE ?? 10)

type Level = {
  id: string
  location_id: string
  stocked_quantity: number
  reserved_quantity: number
}

type InventoryItem = { id: string; sku: string | null; location_levels?: Level[] }

async function main() {
  if (!EMAIL || !PASSWORD) {
    throw new Error(
      "MEDUSA_ADMIN_EMAIL and MEDUSA_ADMIN_PASSWORD are required, e.g. MEDUSA_ADMIN_EMAIL=... pnpm run fix:inventory"
    )
  }

  const login = await fetch(`${BACKEND}/auth/user/emailpass`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })
  if (!login.ok) throw new Error(`Admin login failed (${login.status})`)
  const { token } = (await login.json()) as { token: string }

  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${token}`,
  }

  const response = await fetch(
    `${BACKEND}/admin/inventory-items?limit=100&fields=id,sku,location_levels.id,location_levels.location_id,location_levels.stocked_quantity,location_levels.reserved_quantity`,
    { headers }
  )
  if (!response.ok) throw new Error(`Could not list inventory (${response.status})`)

  const { inventory_items } = (await response.json()) as {
    inventory_items: InventoryItem[]
  }

  let fixed = 0
  for (const item of inventory_items) {
    if (!item.sku?.startsWith("SRISHTI-")) continue

    for (const level of item.location_levels ?? []) {
      const available = level.stocked_quantity - level.reserved_quantity
      if (available >= TARGET_AVAILABLE) continue

      const stocked = level.reserved_quantity + TARGET_AVAILABLE
      const update = await fetch(
        `${BACKEND}/admin/inventory-items/${item.id}/location-levels/${level.location_id}`,
        { method: "POST", headers, body: JSON.stringify({ stocked_quantity: stocked }) }
      )

      if (!update.ok) {
        console.error(`  ${item.sku}: failed (${update.status}) ${await update.text()}`)
        continue
      }

      fixed += 1
      console.log(`  ${item.sku}: ${available} available -> ${TARGET_AVAILABLE}`)
    }
  }

  console.log(`\nReconciled ${fixed} inventory level(s).`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
