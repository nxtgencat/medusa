import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  createCashfreeClientFromEnv,
  findOrderForCart,
  loadCartForPaymentState,
  resolveStorePaymentState,
} from "../../../../../lib/cashfree/resolve-payment-state"

/**
 * GET /store/carts/:id/payment-status
 *
 * The live Cashfree state for a cart, so the checkout can render the right
 * message and action on load, refresh, back navigation and a second tab.
 * The gateway is queried every time; nothing is trusted from the browser.
 */
export async function GET(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<void> {
  const cartId = req.params.id

  const cart = await loadCartForPaymentState(req.scope, cartId)

  if (!cart) {
    res.status(404).json({ message: "Cart not found" })
    return
  }

  try {
    const existingOrderId = await findOrderForCart(req.scope, cartId)
    const payment = await resolveStorePaymentState({
      cart,
      client: createCashfreeClientFromEnv(),
      existingOrderId,
    })

    res.json({ payment })
  } catch {
    // A gateway outage must not break the checkout page: say "pending" and
    // let the webhook, the cron job and the email carry the final result.
    res.json({
      payment: {
        state: "pending",
        message:
          "We could not reach the payment gateway. Try again in a moment.",
        retry_allowed: false,
      },
    })
  }
}
