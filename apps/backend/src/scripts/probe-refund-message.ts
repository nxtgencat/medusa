import type { ExecArgs } from "@medusajs/framework/types"
import CashfreePaymentService from "../modules/cashfree/service"

/**
 * Calls the provider's refund guard directly, to confirm the admin-facing
 * message names the amounts with the rupee symbol and never leaks raw codes.
 */
export default async function probeRefundMessage({ container }: ExecArgs) {
  const logger = container.resolve("logger")
  const service = new CashfreePaymentService(container as never, {
    environment: "sandbox",
    clientId: process.env.CASHFREE_CLIENT_ID!,
    clientSecret: process.env.CASHFREE_CLIENT_SECRET!,
    returnUrl: process.env.CASHFREE_RETURN_URL!,
  })

  try {
    await service.refundPayment({
      data: {
        cashfree_order_id: "mds_payses_01M8PSH6FYPXT4031NC6QEZZKT",
        session_id: "payses_01M8PSH6FYPXT4031NC6QEZZKT",
      },
      amount: 50,
    })
    logger.info("unexpected refund success")
  } catch (error) {
    const message = (error as Error).message
    logger.info(`message: ${message}`)
    logger.info(`contains rupee symbol: ${message.includes("\u20B9")}`)
  }
}
