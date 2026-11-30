import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { processPaymentWorkflow } from "@medusajs/medusa/core-flows"
import {
  CASHFREE_PROVIDER_ID,
  createCashfreeClientFromEnv,
} from "../lib/cashfree/resolve-payment-state"
import { toSessionStatus } from "../lib/cashfree/status"

const DEFAULT_MIN_AGE_MS = 2 * 60 * 1000
const MAX_AGE_MS = 24 * 60 * 60 * 1000
const BATCH_SIZE = 50

/**
 * Sessions younger than this are skipped: a customer may be mid-payment, and
 * the webhook is still the fast path. It is overridable so the recovery path
 * can be exercised deliberately.
 */
function minAgeMs(): number {
  const configured = Number(process.env.CASHFREE_RECONCILE_MIN_AGE_MS)
  return Number.isFinite(configured) && configured >= 0
    ? configured
    : DEFAULT_MIN_AGE_MS
}

export const config = {
  name: "reconcile-pending-cashfree-payments",
  // Every five minutes; the webhook is still the fast path.
  schedule: "*/5 * * * *",
}

type PendingSession = {
  id: string
  status: string
  created_at: string
  payment?: { id: string } | null
  data?: { cashfree_order_id?: string } | null
}

/**
 * Cashfree's webhook is the fast path to a paid order, but it can be missed
 * (tunnel down, retry window exhausted). This job is the bounded safety net:
 * it asks Cashfree for every session still pending, and advances the ones that
 * were actually captured.
 *
 * A session that already has a Payment record is left alone. Medusa has
 * already authorized it, and only cart completion or an admin refund may move
 * money from here; re-running authorization would be a duplicate operation.
 */
export default async function reconcilePendingCashfreePayments(
  container: MedusaContainer
): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: sessions } = await query.graph({
    entity: "payment_session",
    fields: ["id", "status", "created_at", "data", "payment.id"],
    filters: {
      provider_id: CASHFREE_PROVIDER_ID,
      status: ["pending", "pending_authorization"],
    },
  })

  const now = Date.now()
  const minimumAge = minAgeMs()
  const due = (sessions as PendingSession[])
    .filter((session) => {
      const age = now - new Date(session.created_at).getTime()
      return age >= minimumAge && age <= MAX_AGE_MS && !session.payment?.id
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
