import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules, PromotionStatus } from "@medusajs/framework/utils"

/**
 * The store's offers, read from the promotion module.
 *
 * This exists because the storefront must announce the same number Medusa
 * charges. A free-delivery sentence written into a template drifts from the
 * promotion the first time somebody edits one and forgets the other, so the
 * sentence is built from this response instead.
 *
 * Read-only: it lists, it never writes.
 */

/** Medusa stores rule values in major units; the wire speaks paise. */
const toPaise = (value: unknown): number | null => {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) : null
}

type PromotionRule = {
  attribute?: string
  operator?: string
  values?: Array<{ value?: string }>
}

type Promotion = {
  code?: string | null
  is_automatic?: boolean
  rules?: PromotionRule[]
  application_method?: {
    target_type?: string
  } | null
}

/**
 * The threshold is a cart-level rule on `item_subtotal`: the goods value the
 * promotion must reach. A `target_rules` entry would scope the discount to
 * particular shipping methods instead, which is not what "orders over" means.
 *
 * `gte` on `item_subtotal` is the only form the store writes.
 */
const thresholdOf = (promotion: Promotion): number | null => {
  const rules = promotion.rules ?? []
  const rule = rules.find(
    (candidate) =>
      candidate.attribute === "item_subtotal" &&
      (candidate.operator === "gte" || candidate.operator === "gt")
  )
  return toPaise(rule?.values?.[0]?.value)
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const promotionService = req.scope.resolve(Modules.PROMOTION)

  const promotions = (await promotionService.listPromotions(
    { status: [PromotionStatus.ACTIVE] },
    { relations: ["application_method", "rules", "rules.values"] }
  )) as unknown as Promotion[]

  const offers = promotions
    .filter(
      (promotion) => promotion.application_method?.target_type === "shipping_methods"
    )
    .map((promotion) => ({
      kind: "free_shipping" as const,
      code: promotion.code ?? null,
      automatic: Boolean(promotion.is_automatic),
      threshold: thresholdOf(promotion),
    }))

  res.json({ offers })
}
