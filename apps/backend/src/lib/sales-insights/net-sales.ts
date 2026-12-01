/**
 * The net-sales arithmetic, kept out of the route so it can be tested.
 *
 * The rule, stated once here and repeated in the route's response:
 *
 *   gross = every non-draft order created in the range
 *   refunds = every refund issued in the range that was not cancelled
 *   net = gross - refunds
 *
 * Returns are deliberately not subtracted separately. A returned item that has
 * been refunded is already a refund row; subtracting both would remove the same
 * money twice.
 */

export type NetSalesOrder = {
  total: number | string | null
  currency_code: string
  status?: string | null
}

export type NetSalesRefund = {
  amount: number | string | null
  status?: string | null
}

export type NetSalesInput = {
  orders: NetSalesOrder[]
  refunds: NetSalesRefund[]
}

export type NetSalesResult = {
  orderCount: number
  grossSales: number
  refundedTotal: number
  netSales: number
  /** Part of gross that came from cancelled orders, so it can be reconciled. */
  canceledIncludedInGross: number
  currencyCode: string
  /** Set when the range mixes currencies; summing then is meaningless. */
  mixedCurrencies: string[]
}

const toNumber = (value: number | string | null | undefined): number => {
  const numeric = typeof value === "number" ? value : Number(value ?? 0)
  return Number.isFinite(numeric) ? numeric : 0
}

/** Two decimal places, without the float noise `x.005` produces. */
const money = (value: number): number => Math.round(value * 100) / 100

export function computeNetSales(input: NetSalesInput): NetSalesResult {
  let gross = 0
  let canceled = 0
  const currencies = new Set<string>()

  for (const order of input.orders) {
    const amount = toNumber(order.total)
    gross += amount
    currencies.add(order.currency_code)

    if (order.status === "canceled") {
      canceled += amount
    }
  }

  let refunded = 0

  for (const refund of input.refunds) {
    // A cancelled refund never moved money, so it must not reduce net sales.
    if (refund.status === "canceled") {
      continue
    }

    refunded += toNumber(refund.amount)
  }

  const currencyList = [...currencies]

  return {
    orderCount: input.orders.length,
    grossSales: money(gross),
    refundedTotal: money(refunded),
    netSales: money(gross - refunded),
    canceledIncludedInGross: money(canceled),
    currencyCode: currencyList[0] ?? "inr",
    mixedCurrencies: currencyList.length > 1 ? currencyList : [],
  }
}
