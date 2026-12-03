import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Adds a numeric "Minimum cart value" condition to the admin's promotion form.
 *
 * Medusa's own list of cart-level rule attributes has no numeric cart
 * condition: it offers customer group, region, country, sales channel and
 * currency. A spend threshold therefore could only be written through the API,
 * so the dashboard showed the free-shipping promotion without letting anyone
 * change its minimum.
 *
 * The promotion engine already evaluates any attribute path against the cart
 * context, so `item_subtotal` works at runtime; it was only missing from the
 * admin's list. This route returns the core list plus that one entry.
 *
 * The list is repeated here rather than imported: the core module is not on a
 * public export path, and a deep import of `dist/` breaks at boot.
 */
/**
 * The operator objects the admin renders. `value` is what it sends, `label` is
 * what it shows; a plain string here leaves the row with no operator choices.
 */
const OPERATORS = [
  { value: "eq", label: "is equal to" },
  { value: "ne", label: "is not equal to" },
  { value: "in", label: "is any of" },
  { value: "gt", label: "is greater than" },
  { value: "gte", label: "is greater than or equal to" },
  { value: "lt", label: "is less than" },
  { value: "lte", label: "is less than or equal to" },
]

type RuleAttribute = {
  id: string
  /**
   * The attribute path in the cart context. The dashboard finds a saved rule's
   * definition by matching this against the rule's stored `attribute`, so it
   * must be the same string the seed writes.
   */
  value: string
  label: string
  required: boolean
  field_type: "multiselect" | "number" | "select"
  operators: Array<{ value: string; label: string }>
  disguised?: boolean
  hydrate?: boolean
}

const CART_ATTRIBUTES: RuleAttribute[] = [
  {
    id: "customer_group",
    value: "customer.groups.id",
    label: "Customer Group",
    required: false,
    field_type: "multiselect",
    operators: OPERATORS,
  },
  {
    id: "region",
    value: "region.id",
    label: "Region",
    required: false,
    field_type: "multiselect",
    operators: OPERATORS,
  },
  {
    id: "country",
    value: "shipping_address.country_code",
    label: "Country",
    required: false,
    field_type: "multiselect",
    operators: OPERATORS,
  },
  {
    id: "sales_channel",
    value: "sales_channel_id",
    label: "Sales Channel",
    required: false,
    field_type: "multiselect",
    operators: OPERATORS,
  },
]

/**
 * The condition an owner actually wants: a minimum spend. `item_subtotal` is
 * the goods value, which is the same attribute the shipped SHIPFREE rule
 * stores, so an existing promotion opens with its label and value intact.
 */
const MINIMUM_CART_VALUE: RuleAttribute = {
  id: "minimum_cart_value",
  value: "item_subtotal",
  label: "Minimum cart value",
  required: false,
  field_type: "number",
  operators: [
    { value: "gte", label: "is greater than or equal to" },
    { value: "lte", label: "is less than or equal to" },
    { value: "gt", label: "is greater than" },
    { value: "lt", label: "is less than" },
  ],
}

const CURRENCY: RuleAttribute = {
  id: "currency_code",
  value: "currency_code",
  label: "Currency Code",
  field_type: "select",
  required: false,
  disguised: true,
  hydrate: true,
  operators: [{ value: "eq", label: "is equal to" }],
}

const SELECT_OPERATOR = [
  { value: "in", label: "is any of" },
  { value: "eq", label: "is equal to" },
]

const ITEM_ATTRIBUTES: RuleAttribute[] = [
  { id: "product", value: "items.product.id", label: "Product", required: false, field_type: "multiselect", operators: SELECT_OPERATOR },
  { id: "product_category", value: "items.product.categories.id", label: "Product Category", required: false, field_type: "multiselect", operators: SELECT_OPERATOR },
  { id: "product_collection", value: "items.product.collection_id", label: "Product Collection", required: false, field_type: "multiselect", operators: SELECT_OPERATOR },
  { id: "product_type", value: "items.product.type_id", label: "Product Type", required: false, field_type: "multiselect", operators: SELECT_OPERATOR },
  { id: "product_tag", value: "items.product.tags.id", label: "Product Tag", required: false, field_type: "multiselect", operators: SELECT_OPERATOR },
]

const SHIPPING_ATTRIBUTES: RuleAttribute[] = [
  {
    id: "shipping_option_type",
    value: "shipping_methods.shipping_option.shipping_option_type_id",
    label: "Shipping Option Type",
    required: false,
    field_type: "multiselect",
    operators: SELECT_OPERATOR,
  },
]

const VALID_RULE_TYPES = ["rules", "target-rules", "buy-rules"]

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { rule_type: ruleType } = req.params

  if (!VALID_RULE_TYPES.includes(ruleType)) {
    res.status(400).json({ type: "invalid_data", message: "Invalid param rule_type" })
    return
  }

  const targetType = String(req.query.application_method_target_type ?? "")
  const isShipping = targetType === "shipping_methods"

  const map: Record<string, RuleAttribute[]> = {
    rules: [...CART_ATTRIBUTES, MINIMUM_CART_VALUE, CURRENCY],
    "target-rules": isShipping ? [...SHIPPING_ATTRIBUTES] : [...ITEM_ATTRIBUTES],
    "buy-rules": isShipping ? [...SHIPPING_ATTRIBUTES] : [...ITEM_ATTRIBUTES],
  }

  res.json({ attributes: map[ruleType] ?? [] })
}
