import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import reconcilePendingCashfreePayments from "../jobs/reconcile-pending-cashfree-payments"

/**
 * Runs the reconciliation job once against real pending sessions. Proves the
 * "webhook never arrived" recovery path: a session the gateway reports as paid
 * is completed into an order by the job alone.
 */
export default async function probeReconcile({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const before = await query.graph({
    entity: "payment_session",
    fields: ["id", "status"],
    filters: { provider_id: "pp_cashfree_cashfree", status: ["pending"] },
  })
  logger.info(`pending sessions before: ${before.data.length}`)

  await reconcilePendingCashfreePayments(container)

  const after = await query.graph({
    entity: "payment_session",
    fields: ["id", "status"],
    filters: { provider_id: "pp_cashfree_cashfree", status: ["pending"] },
  })
  logger.info(`pending sessions after: ${after.data.length}`)
}
