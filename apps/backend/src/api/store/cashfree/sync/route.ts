import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import {
  createCashfreeClientFromEnv,
  findOrderForCart,
  loadCartForPaymentState,
  resolveStorePaymentState,
} from "../../../../lib/cashfree/resolve-payment-state"

export const SyncSchema = z
  .object({ cart_id: z.string().min(1) })
  .strict()

export type SyncInput = z.infer<typeof SyncSchema>

/**
 * POST /store/cashfree/sync
 *
 * Called when the customer returns from the gateway, and by the storefront
 * while it waits on a pending payment. It checks Cashfree (the source of
 * truth) and, when paid, completes the cart idempotently. A webhook racing
 * with this request is fine: whoever wins creates the order, the other sees
 * it already exists.
 */
export async function POST(
  req: MedusaRequest<SyncInput>,
  res: MedusaResponse
): Promise<void> {
  const { cart_id: cartId } = SyncSchema.parse(req.body ?? {})

  const cart = await loadCartForPaymentState(req.scope, cartId)

  if (!cart) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  }

  const client = createCashfreeClientFromEnv()
  const existingOrderId = await findOrderForCart(req.scope, cartId)
  const payment = await resolveStorePaymentState({
    cart,
    client,
    existingOrderId,
  })

  if (payment.state !== "paid" || existingOrderId || cart.completed_at) {
    res.json({ payment })
    return
  }

  const orderId = await completeCartOnce(req, cartId)

  res.json({ payment: { ...payment, order_id: orderId } })
}

/**
 * Completion is idempotent: Medusa serializes cart completion with a lock,
 * and a failure may simply mean a concurrent webhook already created the
 * order. Both outcomes end in the same order id.
 */
async function completeCartOnce(
  req: MedusaRequest,
  cartId: string
): Promise<string | undefined> {
  try {
    const { result } = await completeCartWorkflow(req.scope).run({
      input: { cart_id: cartId },
    })

    if (result?.id) {
      req.scope.resolve<{ info: (message: string) => void }>(
        "logger"
      ).info(`Cashfree sync completed cart ${cartId} into order ${result.id}`)
      return result.id
    }
  } catch (error) {
    req.scope
      .resolve<{ warn: (message: string) => void }>("logger")
      .warn(
        `Cashfree sync could not complete cart ${cartId}: ${(error as Error).message}`
      )
  }

  return (await findOrderForCart(req.scope, cartId)) ?? undefined
}
