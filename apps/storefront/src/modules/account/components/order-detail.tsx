import { HttpTypes } from "@medusajs/types"

import { formatDate, formatMoney } from "@lib/brand"
import { orderTimeline } from "@lib/order-timeline"

import { LocalizedLink } from "@modules/design/localized-link"
import { StatusTimeline } from "@modules/order/components/status-timeline"

const toPaise = (amount: number | null | undefined) => Math.round((amount ?? 0) * 100)

/** One order, as Medusa recorded it: status, items, totals, address, dispatch. */
export function OrderDetail({
  countryCode,
  order,
}: {
  countryCode: string
  order: HttpTypes.StoreOrder
}) {
  const address = order.shipping_address
  const method = order.shipping_methods?.[0]

  return (
    <div data-testid="order-details-container">
      <nav className="flex items-center gap-1.5 text-[12px] text-clay-600">
        <LocalizedLink href="/account/orders" countryCode={countryCode} className="hover:text-clay-800">
          Orders
        </LocalizedLink>
        <span aria-hidden="true">/</span>
        <span className="num text-clay-800">#{order.display_id ?? order.id.slice(-6)}</span>
      </nav>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="num font-display text-[24px] text-clay-800">
          #{order.display_id ?? order.id.slice(-6)}
        </h2>
        <p className="text-[12px] text-clay-600">Placed {formatDate(order.created_at as string)}</p>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className="rounded-[12px] border border-hairline-light bg-white p-5">
          <p className="text-[11px] text-clay-600">Status</p>
          <div className="mt-3">
            <StatusTimeline steps={orderTimeline(order)} />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-[12px] border border-hairline-light bg-white p-5">
            <p className="text-[11px] text-clay-600">Items and bill</p>
            <ul className="mt-3 divide-y divide-hairline-light" data-testid="items-table">
              {(order.items ?? []).map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-3 first:pt-0">
                  <div className="min-w-0">
                    <p className="text-[13px] text-clay-800">{item.product_title ?? item.title}</p>
                    <p className="text-[12px] text-clay-600">×{item.quantity}</p>
                  </div>
                  <p className="num shrink-0 text-[12.5px] text-clay-800">
                    {formatMoney(toPaise((item.total ?? 0) as number))}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-2 space-y-1.5 border-t border-hairline-light pt-3 text-[12.5px]">
              <Row label="Subtotal" value={formatMoney(toPaise(order.item_subtotal))} />
              {toPaise(order.discount_total) > 0 ? (
                <Row label="Discount" value={`−${formatMoney(toPaise(order.discount_total))}`} />
              ) : null}
              <Row
                label="Shipping"
                value={
                  toPaise(order.shipping_total) === 0
                    ? "Free"
                    : formatMoney(toPaise(order.shipping_total))
                }
              />
              <div className="flex justify-between border-t border-hairline-light pt-2">
                <span className="font-display text-[15px] text-clay-800">Total</span>
                <span className="num font-display text-[17px] text-clay-800">
                  {formatMoney(toPaise(order.total))}
                </span>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-clay-600">
              Includes {formatMoney(toPaise(order.tax_total))} tax.
            </p>
          </div>

          <div className="rounded-[12px] border border-hairline-light bg-white p-5">
            <p className="text-[11px] text-clay-600">Delivering to</p>
            <p className="mt-2 text-[13px] leading-relaxed text-clay-800">
              {[address?.first_name, address?.last_name].filter(Boolean).join(" ")}
              <br />
              {address?.address_1}
              {address?.address_2 ? (
                <>
                  <br />
                  {address.address_2}
                </>
              ) : null}
              <br />
              {[address?.city, address?.province, address?.postal_code].filter(Boolean).join(", ")}
            </p>
            {method ? (
              <p className="mt-3 text-[12px] text-clay-600">{method.name}</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-clay-600">{label}</span>
      <span className="num text-clay-800">{value}</span>
    </div>
  )
}
