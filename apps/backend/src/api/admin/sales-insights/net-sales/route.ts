import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  computeNetSales,
  type NetSalesOrder,
  type NetSalesRefund,
} from "../../../../lib/sales-insights/net-sales"

/**
 * GET /admin/sales-insights/net-sales?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD
 *
 * Net sales for a period, computed on the server.
 *
 * The analytics plugin's Total Sales is gross order totals and, verified,
 * includes cancelled orders. This route answers the question the plugin cannot:
 * what was actually kept, after refunds and returns.
 *
 * The rule, stated so it can be checked:
 *
 *   gross   = sum of order totals in the range, excluding drafts
 *   refunds = sum of non-cancelled refund amounts created in the range
 *   net     = gross - refunds
 *
 * Orders are counted by `created_at` and refunds by their own `created_at`, so a
 * refund lands in the period it was issued, not the period of the order it
 * belongs to. That is the accounting view: a refund issued in January reduces
 * January, not December.
 *
 * Returns are not subtracted separately: a return that has been refunded is
 * already a refund row, and subtracting both would count the money twice.
 */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

const parseDate = (value: unknown, field: string): Date => {
  if (typeof value !== "string" || !DATE_ONLY.test(value)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `"${field}" must be a date in YYYY-MM-DD form.`
    )
  }

  const date = new Date(`${value}T00:00:00.000Z`)

  if (Number.isNaN(date.getTime())) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `"${field}" is not a real date.`
    )
  }

  return date
}

type OrderRow = {
  id: string
  total: number | string | null
  currency_code: string
  created_at: string
  status?: string | null
}

type RefundRow = {
  id: string
  amount: number | string | null
  status: string | null
  created_at: string
}

export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const from = parseDate(req.query.date_from, "date_from")
  const to = parseDate(req.query.date_to, "date_to")

  if (from > to) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      '"date_from" must not be after "date_to".'
    )
  }

  // Same inclusive-day convention the analytics plugin uses.
  const toExclusive = new Date(to.getTime() + 24 * 60 * 60 * 1000)

  const query = req.scope.resolve("query")

  const { data: orders } = (await query.graph({
    entity: "order",
    fields: ["id", "total", "currency_code", "created_at", "status"],
    filters: {
      created_at: { $gte: from.toISOString(), $lt: toExclusive.toISOString() },
      status: { $nin: ["draft"] },
    },
  })) as { data: OrderRow[] }

  const { data: refunds } = (await query.graph({
    entity: "refund",
    fields: ["id", "amount", "status", "created_at"],
    filters: {
      created_at: { $gte: from.toISOString(), $lt: toExclusive.toISOString() },
    },
  })) as { data: RefundRow[] }

  const result = computeNetSales({
    orders: orders as NetSalesOrder[],
    refunds: refunds as NetSalesRefund[],
  })

  if (result.mixedCurrencies.length > 1) {
    // This store is INR-only; summing across currencies would be wrong, so it
    // is reported rather than silently producing a meaningless total.
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Orders in this range use ${result.mixedCurrencies.length} currencies (${result.mixedCurrencies.join(
        ", "
      )}); net sales across currencies is not meaningful.`
    )
  }

  res.json({
    date_from: req.query.date_from,
    date_to: req.query.date_to,
    currency_code: result.currencyCode,
    order_count: result.orderCount,
    gross_sales: result.grossSales,
    refunded_total: result.refundedTotal,
    net_sales: result.netSales,
    // Reported because the plugin includes these in its own Total Sales, so the
    // two figures can be reconciled instead of argued about.
    canceled_included_in_gross: result.canceledIncludedInGross,
    rule:
      "gross (all non-draft orders created in range) minus refunds issued in range. Returns are not subtracted separately because a refunded return is already a refund row.",
  })
}
