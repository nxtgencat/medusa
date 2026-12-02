"use client"

import { Check, Copy, Printer } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { formatDate, formatMoney } from "@lib/brand"
import type { TimelineStep } from "@lib/order-timeline"

import { LocalizedLink } from "@modules/design/localized-link"

import { DiyaMoment } from "../components/diya-moment"
import { PetalFall } from "../components/petal-fall"
import { StatusTimeline } from "../components/status-timeline"

export type ConfirmationOrder = {
  id: string
  displayId: number | null
  createdAt: string
  email: string | null
  currencyCode: string
  items: {
    id: string
    title: string
    quantity: number
    totalPaise: number
    unitPaise: number
    thumbnail: string | null
    variant: string
  }[]
  subtotalPaise: number
  shippingPaise: number
  taxPaise: number
  discountPaise: number
  totalPaise: number
  paymentLabel: string
  address: string[]
  deliveryLabel: string | null
  timeline: TimelineStep[]
}

/**
 * Order confirmation. The diya lights once, petals fall after it, and the
 * content fades in behind it. Every value is the order Medusa returned; the
 * timeline only marks stages Medusa recorded.
 */
export function ConfirmationView({
  countryCode,
  order,
}: {
  countryCode: string
  order: ConfirmationOrder
}) {
  const [momentDone, setMomentDone] = useState(false)

  return (
    <div
      id="order-confirmation"
      className="relative min-h-[60svh] overflow-hidden bg-sandal-50 pb-20 text-clay-800"
      data-testid="order-complete-container"
    >
      {momentDone ? <PetalFall /> : null}
      <div className="container-page relative max-w-3xl pt-10">
        <div
          className={`transition-opacity duration-700 ${momentDone ? "opacity-100" : "opacity-0"}`}
        >
          <p className="text-[12px] text-gold-700">
            Order placed · {formatDate(order.createdAt)}
          </p>
          <h1 className="mt-3 font-display text-[clamp(30px,4.4vw,48px)] leading-[1.05] text-clay-800">
            One flame, lit.
          </h1>
          <p className="mt-3 max-w-[46ch] text-[14px] leading-relaxed text-clay-600">
            Thank you. We will write when the piece leaves the studio, and again when it is out
            for delivery.
          </p>
        </div>

        {!momentDone ? (
          <div className="mt-8">
            <DiyaMoment onDone={() => setMomentDone(true)} />
          </div>
        ) : null}

        <div
          className={`mt-8 transition-opacity duration-700 ${
            momentDone ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-hairline-light bg-white p-4">
            <div>
              <p className="text-[11px] text-clay-600">Order</p>
              <p className="num mt-0.5 font-display text-[20px] text-clay-800" data-testid="order-id">
                #{order.displayId ?? order.id.slice(-6)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(String(order.displayId ?? order.id))
                toast("Order id copied")
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-hairline-light px-3.5 text-[12px] text-clay-600 hover:bg-sandal-100"
            >
              <Copy size={12} strokeWidth={1.6} />
              Copy
            </button>
          </div>

          {order.email ? (
            <p className="mt-3 text-[12px] text-clay-600" data-testid="order-email">
              Confirmation sent to {order.email}.
            </p>
          ) : null}

          <div className="mt-8">
            <p className="text-[11px] text-clay-600">Status</p>
            <div className="mt-3">
              <StatusTimeline steps={order.timeline} />
            </div>
          </div>

          <div className="mt-8 rounded-[12px] border border-hairline-light bg-white p-5">
            <p className="text-[11px] text-clay-600">Items</p>
            <ul className="mt-3 divide-y divide-hairline-light">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 gap-3">
                    {item.thumbnail ? (
                      <img
                        src={item.thumbnail}
                        alt=""
                        className="size-12 shrink-0 rounded-inner border border-hairline-light object-cover"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] text-clay-800">{item.title}</p>
                      <p className="text-[12px] text-clay-600">
                        ×{item.quantity}
                        {item.variant && item.variant !== "Sculpture" ? ` · ${item.variant}` : ""}
                      </p>
                    </div>
                  </div>
                  <p className="num shrink-0 text-[13px] text-clay-800">
                    {formatMoney(item.totalPaise)}
                  </p>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1.5 border-t border-hairline-light pt-3 text-[12.5px]">
              <SummaryRow label="Subtotal" value={formatMoney(order.subtotalPaise)} />
              {order.discountPaise > 0 ? (
                <SummaryRow label="Discount" value={`−${formatMoney(order.discountPaise)}`} />
              ) : null}
              <SummaryRow
                label="Shipping"
                value={order.shippingPaise === 0 ? "Free" : formatMoney(order.shippingPaise)}
              />
              <SummaryRow label="Tax" value={formatMoney(order.taxPaise)} />
              <div className="flex items-baseline justify-between border-t border-hairline-light pt-2.5">
                <dt className="font-display text-[15px] text-clay-800">Total paid</dt>
                <dd className="num font-display text-[19px] text-clay-800">
                  {formatMoney(order.totalPaise)}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-[11px] text-clay-600">{order.paymentLabel}.</p>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-[12px] border border-hairline-light bg-white p-5">
              <p className="text-[11px] text-clay-600">Delivery address</p>
              <p className="mt-2 text-[13px] leading-relaxed text-clay-800">
                {order.address.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </p>
            </div>
            <div className="rounded-[12px] border border-hairline-light bg-white p-5">
              <p className="text-[11px] text-clay-600">Dispatch</p>
              <p className="mt-2 text-[13px] leading-relaxed text-clay-800">
                {order.deliveryLabel ?? "Delivery method selected at checkout"}
              </p>
              <p className="mt-1 text-[12px] text-clay-600">
                Processed within two working days.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <LocalizedLink
              href="/account/orders"
              countryCode={countryCode}
              className="inline-flex h-11 items-center gap-2 rounded-ctl bg-kumkum-500 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-kumkum-700"
            >
              <Check size={15} strokeWidth={1.8} />
              See it under Orders
            </LocalizedLink>
            <LocalizedLink
              href="/shop"
              countryCode={countryCode}
              className="inline-flex h-11 items-center gap-2 rounded-ctl border border-hairline-light px-5 text-[14px] text-clay-800 transition-colors hover:bg-sandal-100"
            >
              Keep looking
            </LocalizedLink>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-11 items-center gap-2 rounded-ctl border border-hairline-light px-5 text-[14px] text-clay-800 transition-colors hover:bg-sandal-100"
            >
              <Printer size={14} strokeWidth={1.6} />
              Print
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-clay-600">{label}</dt>
      <dd className="num text-clay-800">{value}</dd>
    </div>
  )
}
