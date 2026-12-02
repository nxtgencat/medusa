import { HttpTypes } from "@medusajs/types"

import { formatDate, formatMoney } from "@lib/brand"
import { currentTimelineLabel, orderTimeline } from "@lib/order-timeline"

import { LocalizedLink } from "@modules/design/localized-link"
import { StatusTimelineCompact } from "@modules/order/components/status-timeline"
import { EmptyState } from "@modules/design/states"

const toPaise = (amount: number | null | undefined) => Math.round((amount ?? 0) * 100)

/** Account overview: counts, the most recent order, and the other destinations. */
export function AccountOverview({
  countryCode,
  customer,
  orders,
}: {
  countryCode: string
  customer: HttpTypes.StoreCustomer
  orders: HttpTypes.StoreOrder[] | null
}) {
  const last = orders?.[0]
  const addressCount = customer.addresses?.length ?? 0

  return (
    <div className="space-y-8" data-testid="overview-page-wrapper">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Orders" value={String(orders?.length ?? 0)} href={`/${countryCode}/account/orders`} />
        <Stat label="Addresses" value={String(addressCount)} href={`/${countryCode}/account/addresses`} />
        <Stat
          label="Email"
          value={customer.email ? "Set" : "—"}
          href={`/${countryCode}/account/profile`}
        />
      </div>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-[22px] text-clay-800">Recent order</h2>
          <LocalizedLink
            href="/account/orders"
            countryCode={countryCode}
            className="text-[12px] text-clay-600 underline decoration-hairline-light underline-offset-4"
          >
            All orders
          </LocalizedLink>
        </div>
        <div className="mt-4">
          {!last ? (
            <EmptyState
              title="No orders yet"
              body="When you place one, its status and dispatch details appear here."
              action={{ label: "Browse sculptures", href: `/${countryCode}/shop` }}
            />
          ) : (
            <LocalizedLink
              href={`/account/orders/details/${last.id}`}
              countryCode={countryCode}
              className="block rounded-[12px] border border-hairline-light bg-white p-5 shadow-sandal transition-colors hover:border-clay-800/25"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="num font-display text-[17px] text-clay-800">
                  #{last.display_id ?? last.id.slice(-6)}
                </p>
                <p className="num text-[13px] text-clay-800">
                  {formatMoney(toPaise(last.total))}
                </p>
              </div>
              <p className="mt-1 text-[12px] text-clay-600">
                {(last.items ?? []).length} {(last.items ?? []).length === 1 ? "item" : "items"} ·{" "}
                {formatDate(last.created_at as string)}
              </p>
              <div className="mt-4 max-w-sm">
                <StatusTimelineCompact steps={orderTimeline(last)} />
                <p className="sr-only">{currentTimelineLabel(orderTimeline(last))}</p>
              </div>
            </LocalizedLink>
          )}
        </div>
      </section>

      <section className="rounded-[12px] border border-hairline-light bg-white p-5">
        <h2 className="font-display text-[19px] text-clay-800">Where to next</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[
            { href: "/account/addresses", label: "Save a delivery address" },
            { href: "/account/profile", label: "Update your profile" },
            { href: "/account/orders", label: "Track an order" },
            { href: "/help", label: "Get help" },
          ].map((item) => (
            <LocalizedLink
              key={item.href}
              href={item.href}
              countryCode={countryCode}
              className="rounded-inner border border-hairline-light px-3.5 py-2.5 text-[13px] text-clay-600 transition-colors hover:bg-sandal-100 hover:text-clay-800"
            >
              {item.label}
            </LocalizedLink>
          ))}
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value, href }: { label: string; value: string; href: string }) {
  return (
    <a
      href={href}
      className="rounded-[12px] border border-hairline-light bg-white p-5 shadow-sandal transition-colors hover:border-clay-800/25"
    >
      <p className="text-[11px] text-clay-600">{label}</p>
      <p className="num mt-1.5 text-[30px] font-semibold leading-none text-clay-800">{value}</p>
    </a>
  )
}
