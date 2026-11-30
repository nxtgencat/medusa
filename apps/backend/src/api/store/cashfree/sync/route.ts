import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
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
 * Called when the customer returns from the gateway and while the storefront
 * waits on a pending payment. It asks Cashfree (the source of truth) for the
 * real state and, when the payment was captured, completes the cart.
 *
 * Completion is serialized by Medusa's own cart lock, so a webhook, this
 * request and the reconciliation job can all run at once and still produce
 * exactly one order. When the order already exists the response simply
 * reports it.
 */
export async function POST(
  req: MedusaRequest<SyncInput>,
  res: MedusaResponse
): Promise<void> {
  const { cart_id: cartId } = SyncSchema.parse(req.body ?? {})
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)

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

  const orderId = await completeCartOnce(req, cartId, logger)

  res.json({ payment: { ...payment, order_id: orderId } })
}

/**
 * Runs completion once, tolerating the two ways a concurrent caller wins:
 * the workflow reports a conflict, or the cart is already completed and Medusa
 * returns the existing order. Both resolve to the same order id.
 */
async function completeCartOnce(
  req: MedusaRequest,
  cartId: string,
  logger: { info: (m: string) => void; warn: (m: string) => void }
): Promise<string | undefined> {
  let orderId: string | undefined

  try {
    const { result } = await completeCartWorkflow(req.scope).run({
      input: { id: cartId },
    })
    orderId = result?.id
  } catch (error) {
    // A concurrent completion owns this cart; the order is read below.
    logger.warn(
      `Cashfree sync completion deferred for cart ${cartId}: ${(error as Error).message}`
    )
  }

  const resolved = orderId ?? (await findOrderForCart(req.scope, cartId))

  if (resolved) {
    logger.info(`Cashfree sync resolved cart ${cartId} to order ${resolved}`)
  }

  return resolved ?? undefined
}
