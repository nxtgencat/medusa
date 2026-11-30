import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { refreshPaymentCollectionForCartWorkflow } from "@medusajs/medusa/core-flows"
import { registerCartPaymentGuard } from "../workflows/lock-cart-while-payment-pending"

/**
 * Proves the cart guard is installed and that it blocks a cart whose Cashfree
 * attempt is still settling. Runs the same workflow a cart edit triggers.
 */
export default async function probeCartGuard({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const cartId = process.argv[process.argv.length - 1]

  registerCartPaymentGuard()

  const hooks = (
    refreshPaymentCollectionForCartWorkflow as unknown as {
      hooks?: { validate?: { handlers?: unknown[] } }
    }
  ).hooks?.validate

  logger.info(`validate hook registered: ${Boolean(hooks)}`)

  try {
    await refreshPaymentCollectionForCartWorkflow(container).run({
      input: { cart_id: cartId },
    })
    logger.info("refresh ALLOWED (guard did not block)")
  } catch (error) {
    logger.info(`refresh BLOCKED: ${(error as Error).message}`)
  }
}
