import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { CashfreeClient } from "../modules/cashfree/client"

/**
 * Throwaway probe: proves the Cashfree client speaks to the sandbox with the
 * configured credentials, and that amounts round-trip as major units.
 *
 *   pnpm exec medusa exec ./src/scripts/cashfree-smoke.ts
 */
export default async function cashfreeSmoke({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const client = new CashfreeClient({
    environment: "sandbox",
    clientId: process.env.CASHFREE_CLIENT_ID!,
    clientSecret: process.env.CASHFREE_CLIENT_SECRET!,
  })

  const orderId = `mds_smoke_${Date.now()}`

  const created = await client.createOrder({
    orderId,
    amount: 1499,
    customer: {
      id: "smoke_customer",
      email: "smoke@example.com",
      phone: "9999999999",
      name: "Smoke Test",
    },
    returnUrl: "http://localhost:8000/in/checkout/cashfree-return",
    tags: { session_id: "payses_smoke" },
  })

  logger.info(
    `created ${created.order_id} status=${created.order_status} amount=${created.order_amount}`
  )

  const fetched = await client.fetchOrder(orderId)
  logger.info(
    `fetched ${fetched.order_id} status=${fetched.order_status} session=${Boolean(
      fetched.payment_session_id
    )}`
  )

  const terminated = await client.terminateOrder(orderId)
  logger.info(`terminated ${terminated.order_id} status=${terminated.order_status}`)

  const refunds = await client.listRefunds(orderId)
  logger.info(`refunds before payment: ${refunds.length}`)
}
