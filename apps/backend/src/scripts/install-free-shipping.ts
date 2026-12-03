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
const CODE = "SHIP"
const THRESHOLD_RUPEES = "2000"

export default async function installFreeShipping({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve("logger")
  const promotionService = container.resolve(Modules.PROMOTION)
  const fulfillmentService = container.resolve(Modules.FULFILLMENT)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  /*
   * The "Standard" option type is created by the starter seed together with its
   * shipping options. A deployment that never ran that seed — or whose options
   * were built by hand in the admin — has none, and looking it up returned an
   * error that stopped the whole setup before the catalogue was written.
   *
   * Upsert makes this step work on any database: it finds the type or creates
   * it, and the promotion can then scope its discount to it.
   */
  const [standardType] = (
    await query.graph({
      entity: "shipping_option_type",
      fields: ["id", "label"],
      filters: { label: "Standard" },
    })
  ).data as { id: string; label: string }[]

  const standardTypeId =
    standardType?.id ??
    (
      await fulfillmentService.upsertShippingOptionTypes({
        label: "Standard",
        description: "Standard delivery",
        code: "standard",
      })
    ).id

  if (!standardType) {
    logger.info('created shipping option type "Standard"')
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
        values: [standardTypeId],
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
          values: [standardTypeId],
        },
      ],
    },
    rules: [{ attribute: "item_subtotal", operator: "gte", values: [THRESHOLD_RUPEES] }],
  } as never)

  logger.info(`created promotion "${(created as { code?: string }).code}"`)
}
