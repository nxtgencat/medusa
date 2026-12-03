import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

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
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const existing = await promotionService.listPromotions({ code: CODE }, { take: 1 })

  if (existing.length > 0) {
    logger.info(`promotion "${CODE}" already exists`)
    return
  }

  // The copy promises standard delivery, so the discount is scoped to the
  // standard shipping option type. Without this it also makes express free,
  // which is a different (and more expensive) promise.
  const { data: standardTypes } = await query.graph({
    entity: "shipping_option_type",
    fields: ["id", "label"],
    filters: { label: "Standard" },
  })
  const standardTypeId = (standardTypes?.[0] as { id?: string } | undefined)?.id

  if (!standardTypeId) {
    throw new Error(
      "No shipping option type labelled Standard; create it before installing the offer"
    )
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
      target_rules: [
        {
          attribute: "shipping_methods.shipping_option.shipping_option_type_id",
          operator: "eq",
          values: [standardTypeId],
        },
      ],
    },
    rules: [{ attribute: "item_subtotal", operator: "gte", values: [THRESHOLD_RUPEES] }],
  } as never)

  logger.info(`created promotion "${(created as { code?: string }).code}"`)
}
