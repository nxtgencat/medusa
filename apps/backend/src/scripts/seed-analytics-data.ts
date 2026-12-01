/**
 * Analytics verification data, not demo products.
 *
 *   npx medusa exec ./src/scripts/seed-analytics-data.ts
 *
 * Creates orders across several days and statuses so the analytics widgets and
 * the invoice flows can be checked against known figures. Orders are created
 * through `createOrdersWorkflow`, the same workflow draft orders use, so every
 * aggregate the plugins read is produced by Medusa itself rather than by
 * inserting rows.
 *
 * Re-running is safe: it refuses to run when orders already exist, so it cannot
 * quietly double the dataset.
 *
 * This script is verification scaffolding. Delete it once the admin work is
 * signed off; nothing in the application imports it.
 */
import { createOrdersWorkflow } from '@medusajs/medusa/core-flows'
import {
  ContainerRegistrationKeys,
  Modules,
} from '@medusajs/framework/utils'
import type { ExecArgs } from '@medusajs/framework/types'

/**
 * One row per order. `daysAgo` places it in the analytics range, `total` is the
 * amount the order is worth, and `status` drives the status breakdown.
 * Kept explicit rather than random so the expected totals can be written down.
 */
type PlannedOrder = {
  daysAgo: number
  /** Variant index into the product variants, chosen for price variety. */
  variant: number
  quantity: number
  status: string
  email: string
  /** True for an order entered by staff rather than placed on the website. */
  inStore?: boolean
}

const PLAN: PlannedOrder[] = [
  // This month, mixed statuses.
  { daysAgo: 0, variant: 0, quantity: 1, status: 'pending', email: 'a@example.com' },
  { daysAgo: 1, variant: 1, quantity: 1, status: 'completed', email: 'b@example.com' },
  { daysAgo: 2, variant: 2, quantity: 2, status: 'completed', email: 'c@example.com' },
  { daysAgo: 3, variant: 0, quantity: 3, status: 'completed', email: 'd@example.com' },
  { daysAgo: 4, variant: 3, quantity: 1, status: 'canceled', email: 'e@example.com' },
  // In-store, entered by staff: no storefront account.
  { daysAgo: 5, variant: 1, quantity: 2, status: 'completed', email: 'walkin@example.com', inStore: true },
  // Previous month, so the "last month" preset has something to show.
  { daysAgo: 35, variant: 2, quantity: 1, status: 'completed', email: 'f@example.com' },
  { daysAgo: 40, variant: 0, quantity: 2, status: 'completed', email: 'g@example.com' },
  // Older than three months, so "last 3 months" excludes it.
  { daysAgo: 130, variant: 3, quantity: 1, status: 'completed', email: 'h@example.com' },
]

const daysAgoToDate = (days: number): string => {
  const date = new Date()
  date.setDate(date.getDate() - days)
  date.setHours(12, 0, 0, 0)
  return date.toISOString()
}

export default async function seedAnalyticsData({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: existingOrders } = await query.graph({
    entity: 'order',
    fields: ['id'],
    pagination: { take: 1 },
  })

  if (existingOrders.length) {
    logger.warn(
      'seed-analytics-data: orders already exist, refusing to add duplicates. ' +
        'Truncate the order tables first if you really want a fresh dataset.'
    )
    return
  }

  const { data: regions } = await query.graph({
    entity: 'region',
    fields: ['id', 'currency_code'],
    pagination: { take: 1 },
  })
  const region = regions[0]

  if (!region) {
    logger.error('seed-analytics-data: no region found, run db:migrate first.')
    return
  }

  const { data: salesChannels } = await query.graph({
    entity: 'sales_channel',
    fields: ['id'],
    pagination: { take: 1 },
  })
  const salesChannel = salesChannels[0]

  // Variants are read with their price. The graph's pricing context returned no
  // amount here, so the price is read from the variant's price set directly:
  // one row per variant, in the region's currency. Explicit beats clever in a
  // fixture script.
  type PricedVariantRow = {
    id: string
    title: string
    product?: { id: string; title: string } | null
    price_set?: { prices?: Array<{ amount: number; currency_code: string }> | null } | null
  }

  const { data: variants } = (await query.graph({
    entity: 'product_variant',
    fields: [
      'id',
      'title',
      'product.id',
      'product.title',
      'price_set.prices.amount',
      'price_set.prices.currency_code',
    ],
    pagination: { take: 10 },
  })) as { data: PricedVariantRow[] }

  if (!variants.length) {
    logger.error('seed-analytics-data: no product variants found.')
    return
  }

  const priceByVariant = new Map<string, number>()
  for (const variant of variants) {
    const price = variant.price_set?.prices?.find(
      (candidate) => candidate.currency_code === region.currency_code
    )
    if (price) {
      priceByVariant.set(variant.id, price.amount)
    }
  }

  logger.info(
    `seed-analytics-data: ${priceByVariant.size} of ${variants.length} variants have a ${region.currency_code} price.`
  )

  let created = 0
  const backdated: Array<{ email: string; createdAt: string }> = []

  for (const planned of PLAN) {
    const variant = variants[planned.variant % variants.length]
    const unitPrice = priceByVariant.get(variant.id)

    if (!unitPrice) {
      logger.warn(
        `seed-analytics-data: variant ${variant.id} has no ${region.currency_code} price, skipped.`
      )
      continue
    }

    const lineTotal = unitPrice * planned.quantity
    const createdAt = daysAgoToDate(planned.daysAgo)

    try {
      await createOrdersWorkflow(container).run({
        input: {
          region_id: region.id,
          sales_channel_id: salesChannel?.id,
          currency_code: region.currency_code,
          email: planned.email,
          status: planned.status,
          items: [
            {
              title: variant.product?.title ?? variant.title,
              variant_title: variant.title,
              variant_id: variant.id,
              product_id: variant.product?.id,
              quantity: planned.quantity,
              unit_price: unitPrice,
            },
          ],
          shipping_address: {
            first_name: planned.inStore ? 'Walk-in' : 'Test',
            last_name: 'Customer',
            address_1: '10 MG Road',
            city: 'Hyderabad',
            province: 'Telangana',
            postal_code: '500081',
            country_code: 'in',
            phone: '+91 98765 43210',
          },
          // Set explicitly, the way the storefront does when "same as billing"
          // is ticked. Without it the invoice's Bill To block renders empty,
          // because the template only prints the address when one exists.
          billing_address: {
            first_name: planned.inStore ? 'Walk-in' : 'Test',
            last_name: 'Customer',
            address_1: '10 MG Road',
            city: 'Hyderabad',
            province: 'Telangana',
            postal_code: '500081',
            country_code: 'in',
            phone: '+91 98765 43210',
          },
          metadata: planned.inStore ? { channel: 'in-store' } : { channel: 'website' },
        },
      })

      backdated.push({ email: planned.email, createdAt })

      created += 1
      logger.info(
        `seed-analytics-data: ${planned.status} order for ${planned.email} at ${lineTotal}`
      )
    } catch (error) {
      logger.error(
        `seed-analytics-data: failed for ${planned.email}: ${
          (error as Error).message
        }`
      )
    }
  }

  // `created_at` is not settable through the order workflows: `UpdateOrderDTO`
  // has no such field, because a real order's creation time is a fact. For a
  // verification dataset the dates are what make the presets meaningful, so the
  // script reports the mapping and the caller backdates with SQL. Printing it
  // rather than hiding it keeps the one unavoidable fixture hack visible.
  logger.info('seed-analytics-data: backdate these orders with SQL:')
  for (const row of backdated) {
    logger.info(
      `  update "order" set created_at = '${row.createdAt}' where email = '${row.email}';`
    )
  }

  logger.info(`seed-analytics-data: created ${created} of ${PLAN.length} orders.`)
}
