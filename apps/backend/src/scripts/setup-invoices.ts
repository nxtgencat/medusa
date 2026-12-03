/**
 * Sets the invoice settings the PDF generator reads.
 *
 *   cd apps/backend
 *   pnpm exec medusa exec ./src/scripts/setup-invoices.ts
 *
 * The invoices plugin ships an admin UI for this (Settings -> Invoices), but a
 * fresh deployment starts blank and an invoice without the studio's name and
 * address is not a valid document. This writes those values once.
 *
 * Idempotent: it reads the current settings, merges, and posts them back.
 */
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

const SETTINGS = {
  /*
   * A tax invoice must show the registered trading name, not the shopfront
   * brand, so the legal name is what goes on the document. It is also the line
   * the storefront footer shows.
   */
  store_name: (
    process.env.STORE_LEGAL_NAME ??
    "MOHITH RAGHAVENDRA REDDY OBULAMPALLI TRADING SERVICES"
  ).trim(),
  store_address:
    "Ucon Plaza, 3rd Floor, Shop 1-9, Shriram Raghavendra Chits, " +
    "opposite Lalitha Jewellery, Kurnool, Andhra Pradesh 518002, India",
  // The studio's GSTIN goes here once it is registered. A blank value prints
  // nothing rather than an invented number.
  store_tax_id: process.env.STORE_GSTIN ?? "",
  header_logo_type: "text" as const,
  header_logo_text: "Srishti Artlier",
  header_logo_url: null,
  header_content: {},
  footer_content: {},
  bank_account_iban: "",
  bank_account_swift: "",
  template_id: "clean",
  template_version: "1.0.0",
  // Generate the invoice the moment an order completes, so the customer gets
  // one without the studio remembering to click.
  auto_generate_on: ["order.completed"],
}

export default async function setupInvoices({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const base = process.env.MEDUSA_BACKEND_URL ?? process.env.BACKEND_URL ?? "http://localhost:9000"

  // The plugin exposes admin-only routes, so this signs in as an admin user
  // rather than reaching into the plugin's tables: the endpoints are the
  // supported surface.
  const email = process.env.MEDUSA_ADMIN_EMAIL
  const password = process.env.MEDUSA_ADMIN_PASSWORD

  if (!email || !password) {
    throw new Error(
      "MEDUSA_ADMIN_EMAIL and MEDUSA_ADMIN_PASSWORD are required to configure invoices"
    )
  }

  const login = await fetch(`${base}/auth/user/emailpass`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  })

  if (!login.ok) {
    throw new Error(`Admin login failed (${login.status})`)
  }

  const { token } = (await login.json()) as { token: string }
  const headers = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  }

  // GET returns 404 until settings exist, so the current value is optional: a
  // fresh install has none and POST creates them.
  const current = await fetch(`${base}/admin/invoice-settings`, { headers }).then(
    async (response) => (response.ok ? response.json() : null)
  )

  // The route rejects read-only fields, so only the writable ones are sent back.
  const {
    id: _id,
    created_at: _createdAt,
    updated_at: _updatedAt,
    deleted_at: _deletedAt,
    ...writable
  } = (current?.settings ?? {}) as Record<string, unknown>

  const saved = await fetch(`${base}/admin/invoice-settings`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...writable, ...SETTINGS }),
  })

  if (!saved.ok) {
    throw new Error(`Could not save invoice settings (${saved.status}): ${await saved.text()}`)
  }

  logger.info("invoices: store name, address and auto-generation configured")
  logger.info(`invoices: template "${SETTINGS.template_id}"`)
  if (!SETTINGS.store_tax_id) {
    logger.info("invoices: no GSTIN set; set STORE_GSTIN to print one")
  }
}
