import { MedusaError } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { refreshPaymentCollectionForCartWorkflow } from "@medusajs/medusa/core-flows"
import {
  CASHFREE_PROVIDER_ID,
  createCashfreeClientFromEnv,
} from "../lib/cashfree/resolve-payment-state"
import { toSessionStatus } from "../lib/cashfree/status"

/**
 * While a Cashfree attempt may still be paid, editing the cart would change
 * its total under an order the customer is at the gateway paying. This hook
 * blocks that at the one place every cart mutation passes through: the
 * payment-collection refresh.
 *
 * COD and every other provider stay untouched, so existing flows keep working.
 *
 * Registered at import time. `medusa-config.ts` imports this module, and the
 * Medusa config is loaded before any request can reach a workflow, so the hook
 * is always in place.
 */
export function registerCartPaymentGuard(): void {
  if (registered) {
    return
  }

  refreshPaymentCollectionForCartWorkflow.hooks.validate(
    async ({ cart }, { container }) => {
      await assertCartIsEditable(container, cart)
      return new StepResponse(undefined)
    }
  )

  registered = true
}
let registered = false

type CartLike = {
  id: string
  completed_at?: string | null
  payment_collection?: {
    id?: string
    payment_sessions?: Array<{
      id?: string
      provider_id?: string
      status?: string
      data?: { cashfree_order_id?: string } | null
    }>
  } | null
}

type CashfreeSessionRow = {
  id: string
  provider_id: string
  data?: { cashfree_order_id?: string } | null
}

/**
 * The refresh workflow loads a cart with only session ids, so the provider and
 * its Cashfree order id have to be read here. Without this the guard sees no
 * Cashfree session at all and silently allows the edit.
 */
async function loadCashfreeSessions(
  container: MedusaContainer,
  cart: CartLike
): Promise<CashfreeSessionRow[]> {
  const inline = (cart.payment_collection?.payment_sessions ?? []).filter(
    (session) => session.provider_id
  ) as CashfreeSessionRow[]

  if (inline.length) {
    return inline
  }

  const sessionIds = (cart.payment_collection?.payment_sessions ?? [])
    .map((session) => session.id)
    .filter((id): id is string => Boolean(id))

  if (!sessionIds.length) {
    return []
  }

  const query = container.resolve("query")
  const { data } = await query.graph({
    entity: "payment_session",
    fields: ["id", "provider_id", "data"],
    filters: { id: sessionIds },
  })

  return data as CashfreeSessionRow[]
}

async function assertCartIsEditable(
  container: MedusaContainer,
  cart: CartLike
): Promise<void> {
  // A completed cart is not editable and completion itself refreshes the
  // payment collection; never block that path.
  if (cart.completed_at) {
    return
  }

  const sessions = await loadCashfreeSessions(container, cart)
  const session = sessions.find(
    (candidate) => candidate.provider_id === CASHFREE_PROVIDER_ID
  )

  if (!session) {
    return
  }

  const cashfreeOrderId = session.data?.cashfree_order_id

  if (!cashfreeOrderId) {
    return
  }

  let order

  try {
    order = await createCashfreeClientFromEnv().fetchOrder(cashfreeOrderId)
  } catch {
    // Gateway unreachable: fail closed. An unknown attempt may be paid.
    throw locked(
      "We could not confirm the current payment. Try again in a moment."
    )
  }

  const status = toSessionStatus(order)

  // `idle` is an ACTIVE order nobody has tried to pay: creating a payment
  // session creates a Cashfree order, so merely visiting the payment step
  // leaves one behind. No attempt means no debit is possible, so the cart
  // stays editable. If the customer parts with money later, they part with the
  // amount on that order, which `updatePayment` keeps equal to the cart total.
  //
  // A pending attempt does NOT lock the cart. The gateway owns that payment and
  // resolves it on its own schedule: its webhook completes the cart into an
  // order, and the customer is emailed either way. Freezing the cart only
  // stopped them from starting a new one, which does not help anybody — the
  // money already moved, or it did not. The in-flight attempt is simply
  // abandoned, and Cashfree expires it.
  if (status === "pending_authorization") {
    return
  }

  if (status === "captured") {
    throw locked(
      "This cart has already been paid. Open the confirmation page instead of changing it."
    )
  }

  // failed / canceled: the attempt is over, so the cart is editable again.
}

function locked(message: string): MedusaError {
  return new MedusaError(MedusaError.Types.NOT_ALLOWED, message)
}

registerCartPaymentGuard()
