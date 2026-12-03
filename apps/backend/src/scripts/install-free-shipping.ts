import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

/**
 * The free-shipping offer, exactly as the store announces it.
 *
 * The threshold is an `item_subtotal` rule on the promotion: the goods value a
 * cart must reach. `shipping_methods.subtotal` is the shipping charge, so it
 * can never express "orders over". The discount is scoped to the Standard
 * shipping option type, because the copy promises standard delivery only.
 *
 * Idempotent: an existing promotion is updated in place, so changing these
 * numbers here and re-running is how the offer is edited. Rule values are in
 * major currency units, matching the cart context.
 */
const CODE = "SHIPFREE"
const THRESHOLD_RUPEES = "2000"

export default async function installFreeShipping({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve("logger")
  const promotionService = container.resolve(Modules.PROMOTION)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const [standardType] = (
    await query.graph({
      entity: "shipping_option_type",
      fields: ["id", "label"],
      filters: { label: "Standard" },
    })
  ).data as { id: string; label: string }[]

  if (!standardType?.id) {
    throw new Error(
      "No shipping option type labelled Standard; create it before installing the offer"
    )
  }

  const [existing] = await promotionService.listPromotions(
    { code: CODE },
    {
      relations: [
        "application_method",
        "application_method.target_rules",
        "rules",
      ],
    }
  )

  if (existing) {
    const promotion = existing as unknown as {
      id: string
      rules?: { id: string }[]
      application_method?: { target_rules?: { id: string }[] }
    }

    // Rules are replaced, not edited: the service updates by rule id, and a
    // threshold is a different rule when its value changes.
    const ruleIds = (promotion.rules ?? []).map((rule) => rule.id)
    if (ruleIds.length) {
      await promotionService.removePromotionRules(promotion.id, ruleIds)
    }
    await promotionService.addPromotionRules(promotion.id, [
      { attribute: "item_subtotal", operator: "gte", values: [THRESHOLD_RUPEES] },
    ] as never)

    const targetRuleIds = (promotion.application_method?.target_rules ?? []).map(
      (rule) => rule.id
    )
    if (targetRuleIds.length) {
      await promotionService.removePromotionTargetRules(promotion.id, targetRuleIds)
    }
    await promotionService.addPromotionTargetRules(promotion.id, [
      {
        attribute: "shipping_methods.shipping_option.shipping_option_type_id",
        operator: "eq",
        values: [standardType.id],
      },
    ] as never)

    logger.info(`updated promotion "${CODE}" to a ₹${THRESHOLD_RUPEES} minimum`)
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
      description: `Free standard delivery on orders over ₹${Number(
        THRESHOLD_RUPEES
      ).toLocaleString("en-IN")}.`,
      target_rules: [
        {
          attribute: "shipping_methods.shipping_option.shipping_option_type_id",
          operator: "eq",
          values: [standardType.id],
        },
      ],
    },
    rules: [{ attribute: "item_subtotal", operator: "gte", values: [THRESHOLD_RUPEES] }],
  } as never)

  logger.info(`created promotion "${(created as { code?: string }).code}"`)
}
