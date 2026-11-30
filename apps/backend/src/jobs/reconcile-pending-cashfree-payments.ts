import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { processPaymentWorkflow } from "@medusajs/medusa/core-flows"
import {
  CASHFREE_PROVIDER_ID,
  createCashfreeClientFromEnv,
} from "../lib/cashfree/resolve-payment-state"
import { toSessionStatus } from "../lib/cashfree/status"

const MIN_AGE_MS = 2 * 60 * 1000
const MAX_AGE_MS = 24 * 60 * 60 * 1000
const BATCH_SIZE = 50

export const config = {
  name: "reconcile-pending-cashfree-payments",
  // Every five minutes: the webhook is still the fast path.
  schedule: "*/5 * * * *",
}

type PendingSession = {
  id: string
  status: string
  created_at: string
  data?: { cashfree_order_id?: string } | null
}

/**
 * Cashfree's webhook is the fast path to a paid order, but it can be missed
 * (tunnel down, gateway retry window exhausted). This job is the bounded
 * safety net: it reads the gateway for sessions still pending, and completes
 * the ones that were actually paid. It never invents a state the gateway does
 * not report. Sessions older than 24h are left alone; the order (created on
 * `pending_authorization`) and its email are the record then.
 */
export default async function reconcilePendingCashfreePayments(
  container: MedusaContainer
): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: sessions } = await query.graph({
    entity: "payment_session",
    fields: ["id", "status", "created_at", "data"],
    filters: {
      provider_id: CASHFREE_PROVIDER_ID,
      status: ["pending", "pending_authorization"],
    },
  })

  const now = Date.now()
  const due = (sessions as PendingSession[])
    .filter((session) => {
      const age = now - new Date(session.created_at).getTime()
      return age >= MIN_AGE_MS && age <= MAX_AGE_MS
    })
    .slice(0, BATCH_SIZE)

  if (!due.length) {
    return
  }

  const client = createCashfreeClientFromEnv()

  for (const session of due) {
    const cashfreeOrderId = session.data?.cashfree_order_id

    if (!cashfreeOrderId) {
      continue
    }

    try {
      const order = await client.fetchOrder(cashfreeOrderId)

      if (toSessionStatus(order) !== "captured") {
        continue
      }

      await processPaymentWorkflow(container).run({
        input: {
          action: "captured",
          data: {
            session_id: session.id,
            amount: order.order_amount,
          },
        },
      })

      logger.info(
        `Reconciled Cashfree order ${cashfreeOrderId} for session ${session.id}`
      )
    } catch (error) {
      // One bad session must never stop the sweep.
      logger.warn(
        `Could not reconcile Cashfree order ${cashfreeOrderId}: ${(error as Error).message}`
      )
    }
  }
}
