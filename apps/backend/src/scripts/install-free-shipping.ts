import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

/**
 * The free-shipping offer, exactly as the store announces it.
 *
 * Medusa's admin form only offers five cart-level rule attributes (customer
 * group, region, country, sales channel, currency), none of them numeric, so a
 * spend threshold cannot be created there. The API accepts any path into the
 * cart context and the module evaluates it with `pickValueFromObject`.
 *
 * `item_subtotal` is the goods value. `shipping_methods.subtotal` is the
 * shipping charge, so it can never express "orders over".
 *
 * Rule values are in major currency units: the cart context carries 12000 for
 * a ₹12,000 order.
 */
const CODE = "SHIPFREE"
const THRESHOLD_RUPEES = "12000"

export default async function installFreeShipping({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve("logger")
  const promotionService = container.resolve(Modules.PROMOTION)

  const existing = await promotionService.listPromotions({ code: CODE }, { take: 1 })

  if (existing.length > 0) {
    logger.info(`promotion "${CODE}" already exists`)
    return
  }

  const created = await promotionService.createPromotions({
    code: CODE,
    type: "standard",
    status: "active",
    is_automatic: true,
    application_method: {
      type: "percentage",
      target_type: "shipping_methods",
      allocation: "across",
      value: 100,
      description: "Free standard delivery on orders over ₹12,000.",
    },
    rules: [{ attribute: "item_subtotal", operator: "gte", values: [THRESHOLD_RUPEES] }],
  } as never)

  logger.info(`created promotion "${(created as { code?: string }).code}"`)
}
