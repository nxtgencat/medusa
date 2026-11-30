import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { processPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { createCashfreeClientFromEnv } from "../lib/cashfree/resolve-payment-state"
import { toSessionStatus } from "../lib/cashfree/status"

/**
 * Reconciles one session the way the job does: read the gateway, and if it
 * says the money was captured, let Medusa's native payment workflow advance
 * the session and complete the cart. No webhook involved.
 */
export default async function probeReconcileOne({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const cashfreeOrderId = process.argv[process.argv.length - 1]

  const { data } = await query.graph({
    entity: "payment_session",
    fields: ["id", "status", "data", "payment_collection_id"],
    filters: { provider_id: "pp_cashfree_cashfree" },
  })

  const session = (data as Array<{
    id: string
    status: string
    payment_collection_id?: string
    data?: { cashfree_order_id?: string }
  }>).find((row) => row.data?.cashfree_order_id === cashfreeOrderId)

  if (!session) {
    logger.warn("session not found")
    return
  }

  const order = await createCashfreeClientFromEnv().fetchOrder(cashfreeOrderId)
  logger.info(
    `session=${session.id} status=${session.status} gateway=${order.order_status} resolved=${toSessionStatus(order)}`
  )

  if (toSessionStatus(order) !== "captured") {
    logger.info("gateway has not captured this payment; nothing to do")
    return
  }

  await processPaymentWorkflow(container).run({
    input: {
      action: "captured",
      data: { session_id: session.id, amount: order.order_amount },
    },
  })

  const after = await query.graph({
    entity: "payment_session",
    fields: ["id", "status"],
    filters: { id: session.id },
  })
  const cartId = await query.graph({
    entity: "cart_payment_collection",
    fields: ["cart_id"],
    filters: { payment_collection_id: session.payment_collection_id },
  })
  logger.info(
    `after: session=${(after.data[0] as { status: string }).status} cart=${JSON.stringify(cartId.data)}`
  )
}
