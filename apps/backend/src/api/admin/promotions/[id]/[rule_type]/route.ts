import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Lists a promotion's rules for the admin's rule editor.
 *
 * Medusa's own handler resolves each rule's display label by looking up a
 * "query configuration" for the attribute (a region name, a product title, and
 * so on) and **skips any rule whose attribute has no entry**. A numeric spend
 * rule has nothing to resolve, so it was dropped and the editor showed
 * "No records" even though the condition was stored and being enforced.
 *
 * This route returns the same rows and keeps numeric rules, which need no
 * lookup: their value is the number the owner typed.
 */
const RULE_ENTRY_POINTS: Record<string, { entryPoint: string; labelAttr: string; valueAttr: string }> = {
  region: { entryPoint: "region", labelAttr: "name", valueAttr: "id" },
  currency_code: { entryPoint: "currency", labelAttr: "name", valueAttr: "code" },
  customer_group: { entryPoint: "customer_group", labelAttr: "name", valueAttr: "id" },
  sales_channel: { entryPoint: "sales_channel", labelAttr: "name", valueAttr: "id" },
  country: { entryPoint: "country", labelAttr: "display_name", valueAttr: "iso_2" },
  product: { entryPoint: "product", labelAttr: "title", valueAttr: "id" },
  product_category: { entryPoint: "product_category", labelAttr: "name", valueAttr: "id" },
  product_collection: { entryPoint: "product_collection", labelAttr: "title", valueAttr: "id" },
  product_type: { entryPoint: "product_type", labelAttr: "value", valueAttr: "id" },
  product_tag: { entryPoint: "product_tag", labelAttr: "value", valueAttr: "id" },
  shipping_option_type: {
    entryPoint: "shipping_option_type",
    labelAttr: "label",
    valueAttr: "id",
  },
}

/** The attribute metadata the editor needs for a stored rule. */
const ATTRIBUTE_META: Record<
  string,
  { id: string; label: string; field_type: string; operators: string[] }
> = {
  "item_subtotal": {
    id: "minimum_cart_value",
    label: "Minimum cart value",
    field_type: "number",
    operators: ["gte", "lte", "gt", "lt"],
  },
  "customer.groups.id": { id: "customer_group", label: "Customer Group", field_type: "multiselect", operators: ["in", "eq"] },
  "region.id": { id: "region", label: "Region", field_type: "multiselect", operators: ["in", "eq"] },
  "shipping_address.country_code": { id: "country", label: "Country", field_type: "multiselect", operators: ["in", "eq"] },
  "sales_channel_id": { id: "sales_channel", label: "Sales Channel", field_type: "multiselect", operators: ["in", "eq"] },
  "items.product.id": { id: "product", label: "Product", field_type: "multiselect", operators: ["in", "eq"] },
  "items.product.categories.id": { id: "product_category", label: "Product Category", field_type: "multiselect", operators: ["in", "eq"] },
  "items.product.collection_id": { id: "product_collection", label: "Product Collection", field_type: "multiselect", operators: ["in", "eq"] },
  "items.product.type_id": { id: "product_type", label: "Product Type", field_type: "multiselect", operators: ["in", "eq"] },
  "items.product.tags.id": { id: "product_tag", label: "Product Tag", field_type: "multiselect", operators: ["in", "eq"] },
  "shipping_methods.shipping_option.shipping_option_type_id": {
    id: "shipping_option_type",
    label: "Shipping Option Type",
    field_type: "multiselect",
    operators: ["in", "eq"],
  },
}

const OPERATOR_LABELS: Record<string, string> = {
  eq: "is equal to",
  ne: "is not equal to",
  in: "is any of",
  gt: "is greater than",
  gte: "is greater than or equal to",
  lt: "is less than",
  lte: "is less than or equal to",
}

type StoredRule = {
  id: string
  attribute: string
  operator: string
  values?: Array<{ value: string }>
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id, rule_type: ruleType } = req.params
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "promotion",
    fields: [
      "id",
      "rules.id",
      "rules.attribute",
      "rules.operator",
      "rules.values.value",
      "application_method.target_rules.id",
      "application_method.target_rules.attribute",
      "application_method.target_rules.operator",
      "application_method.target_rules.values.value",
      "application_method.buy_rules.id",
      "application_method.buy_rules.attribute",
      "application_method.buy_rules.operator",
      "application_method.buy_rules.values.value",
    ],
    filters: { id },
  })

  const promotion = data?.[0] as
    | {
        rules?: StoredRule[]
        application_method?: {
          target_rules?: StoredRule[]
          buy_rules?: StoredRule[]
        }
      }
    | undefined

  const stored: StoredRule[] =
    ruleType === "target-rules"
      ? promotion?.application_method?.target_rules ?? []
      : ruleType === "buy-rules"
        ? promotion?.application_method?.buy_rules ?? []
        : promotion?.rules ?? []

  const rules = []

  for (const rule of stored) {
    const meta = ATTRIBUTE_META[rule.attribute]

    if (!meta) {
      continue
    }

    const values = (rule.values ?? []).map((value) => value.value)

    if (meta.field_type === "number") {
      // Nothing to resolve: the stored value is the number itself. This is the
      // case Medusa's handler drops.
      rules.push({
        id: rule.id,
        attribute: rule.attribute,
        attribute_label: meta.label,
        operator: rule.operator,
        operator_label: OPERATOR_LABELS[rule.operator] ?? rule.operator,
        field_type: meta.field_type,
        required: false,
        disguised: false,
        values,
      })
      continue
    }

    const config = RULE_ENTRY_POINTS[meta.id]
    if (!config) {
      rules.push({
        id: rule.id,
        attribute: rule.attribute,
        attribute_label: meta.label,
        operator: rule.operator,
        operator_label: OPERATOR_LABELS[rule.operator] ?? rule.operator,
        field_type: meta.field_type,
        required: false,
        disguised: false,
        values,
      })
      continue
    }

    const { data: rows } = await query.graph({
      entity: config.entryPoint,
      fields: [config.labelAttr, config.valueAttr],
      filters: { [config.valueAttr]: values },
    })

    const labels = new Map(
      (rows as Array<Record<string, string>>).map((row) => [
        row[config.valueAttr],
        row[config.labelAttr],
      ])
    )

    rules.push({
      id: rule.id,
      attribute: rule.attribute,
      attribute_label: meta.label,
      operator: rule.operator,
      operator_label: OPERATOR_LABELS[rule.operator] ?? rule.operator,
      field_type: meta.field_type,
      required: false,
      disguised: false,
      // Strings, not objects: the dashboard maps these itself.
      values: values.map((value) => labels.get(value) ?? value),
    })
  }

  res.json({ rules })
}
