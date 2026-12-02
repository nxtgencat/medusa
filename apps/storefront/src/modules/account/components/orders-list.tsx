"use client"

import { HttpTypes } from "@medusajs/types"
import { ChevronRight } from "lucide-react"
import { useState } from "react"

import { formatDate, formatMoney } from "@lib/brand"
import { orderTimeline } from "@lib/order-timeline"
import { cn } from "@lib/design/cn"

import { LocalizedLink } from "@modules/design/localized-link"
import { StatusTimelineCompact } from "@modules/order/components/status-timeline"
import { EmptyState } from "@modules/design/states"

const filters = ["all", "active", "delivered", "cancelled"] as const
type Filter = (typeof filters)[number]

const toPaise = (amount: number | null | undefined) => Math.round((amount ?? 0) * 100)

/**
 * Order list with the template's filter pills. The filter is a display concern
 * only; every order is the one Medusa returned for this customer.
 */
export function OrdersList({
  countryCode,
  orders,
}: {
  countryCode: string
  orders: HttpTypes.StoreOrder[]
}) {
  const [filter, setFilter] = useState<Filter>("all")

  const filtered = orders.filter((order) => {
    if (filter === "all") return true
    if (filter === "delivered") return order.fulfillment_status === "delivered"
    if (filter === "cancelled") return order.status === "canceled"
    return order.status !== "canceled" && order.fulfillment_status !== "delivered"
  })

  return (
    <div data-testid="orders-page-wrapper">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex gap-1">
          {filters.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              aria-pressed={filter === option}
              className={cn(
                "rounded-full px-3 py-1.5 text-[12px] capitalize transition-colors",
                filter === option
                  ? "bg-clay-800 text-sandal-50"
                  : "text-clay-600 hover:bg-sandal-100"
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {filtered.length === 0 ? (
          <EmptyState
            title={filter === "all" ? "No orders yet" : `No ${filter} orders`}
            body="Orders placed with this account appear here, with their dispatch status."
            action={{ label: "Browse the shop", href: `/${countryCode}/shop` }}
          />
        ) : (
          filtered.map((order) => (
            <div
              key={order.id}
              data-testid="order-card"
              className="rounded-[12px] border border-hairline-light bg-white p-5 shadow-sandal"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="num font-display text-[17px] text-clay-800">
                    #{order.display_id ?? order.id.slice(-6)}
                  </p>
                  <p className="mt-0.5 text-[12px] text-clay-600">
                    {formatDate(order.created_at as string)} · {(order.items ?? []).length}{" "}
                    {(order.items ?? []).length === 1 ? "item" : "items"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="num text-[14px] text-clay-800">
                    {formatMoney(toPaise(order.total))}
                  </p>
                  <p className="text-[11px] capitalize text-clay-600">
                    {(order.fulfillment_status ?? order.status ?? "").replace(/_/g, " ")}
                  </p>
                </div>
              </div>

              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-clay-600">
                {(order.items ?? []).slice(0, 3).map((item) => (
                  <li key={item.id}>
                    {item.product_title ?? item.title} <span>×{item.quantity}</span>
                  </li>
                ))}
                {(order.items ?? []).length > 3 ? (
                  <li>+{(order.items ?? []).length - 3} more</li>
                ) : null}
              </ul>

              <div className="mt-4">
                <StatusTimelineCompact steps={orderTimeline(order)} />
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-hairline-light pt-3">
                <LocalizedLink
                  href={`/account/orders/details/${order.id}`}
                  countryCode={countryCode}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-hairline-light px-3.5 text-[12px] text-clay-800 hover:bg-sandal-100"
                >
                  Details
                  <ChevronRight size={12} strokeWidth={1.6} />
                </LocalizedLink>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
