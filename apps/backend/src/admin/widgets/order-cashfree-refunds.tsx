import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import type { DetailWidgetProps, AdminOrder } from "@medusajs/framework/types"
import Medusa from "@medusajs/js-sdk"

const sdk = new Medusa({
  baseUrl: import.meta.env.VITE_BACKEND_URL || "/",
  debug: false,
  auth: { type: "session" },
})

type RefundCap = {
  currency_code: string
  collected: number
  refunded: number
  cap: number
  offer_difference: number
  refunds: Array<{
    refund_id: string
    amount: number
    status: string
    speed?: string | null
    arn?: string | null
  }>
}

/**
 * Shows what Cashfree actually collected for an order, what is already
 * refunded, and the most that can still be returned. A Cashfree offer lowers
 * the collected amount, so that difference is called out explicitly: it is
 * funded by the offer and cannot go back through the gateway.
 */
const OrderCashfreeRefundsWidget = ({
  data: order,
}: DetailWidgetProps<AdminOrder>) => {
  const { data, isLoading } = useQuery({
    queryKey: ["cashfree-refund-cap", order.id],
    queryFn: () =>
      sdk.client.fetch<RefundCap>(
        `/admin/orders/${order.id}/cashfree-refund-cap`
      ),
    retry: false,
  })

  if (isLoading || !data) {
    return null
  }

  const money = (value: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: data.currency_code.toUpperCase(),
      maximumFractionDigits: 2,
    }).format(value)

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Cashfree refunds</Heading>
      </div>
      <div className="grid grid-cols-2 gap-4 px-6 py-4">
        <div>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Collected by Cashfree
          </Text>
          <Text size="small" leading="compact" weight="plus">
            {money(data.collected)}
          </Text>
        </div>
        <div>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Already refunded
          </Text>
          <Text size="small" leading="compact" weight="plus">
            {money(data.refunded)}
          </Text>
        </div>
        <div>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Refundable now
          </Text>
          <Text size="small" leading="compact" weight="plus">
            {money(data.cap)}
          </Text>
        </div>
        {data.offer_difference > 0 && (
          <div>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Offer-funded
            </Text>
            <Text size="small" leading="compact" weight="plus">
              {money(data.offer_difference)}
            </Text>
          </div>
        )}
      </div>
      {data.offer_difference > 0 && (
        <div className="px-6 py-4">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {money(data.offer_difference)} of this order was funded by a
            Cashfree offer. Cashfree settles that part, so it cannot be
            refunded through the payment gateway.
          </Text>
        </div>
      )}
      {data.refunds.length > 0 && (
        <div className="px-6 py-4">
          <Text size="small" leading="compact" weight="plus" className="mb-2">
            Refund history
          </Text>
          <ul className="flex flex-col gap-y-1">
            {data.refunds.map((refund) => (
              <li
                key={refund.refund_id}
                className="flex justify-between gap-x-4"
              >
                <Text
                  size="small"
                  leading="compact"
                  className="text-ui-fg-subtle"
                >
                  {refund.refund_id}
                </Text>
                <Text size="small" leading="compact">
                  {money(refund.amount)} · {refund.status}
                </Text>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side",
})

export default OrderCashfreeRefundsWidget
