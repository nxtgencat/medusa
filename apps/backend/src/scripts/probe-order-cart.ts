import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

export default async function probeOrderCart({ container }: ExecArgs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const all = await query.graph({
    entity: "order_cart",
    fields: ["order_id", "cart_id"],
  })
  logger.info(`all order_cart rows: ${JSON.stringify(all.data)}`)

  const filtered = await query.graph({
    entity: "order_cart",
    fields: ["order_id"],
    filters: { cart_id: "cart_01M8PRMYWQ0W6N9NYC7MX5XZFR" },
  })
  logger.info(`filtered rows: ${JSON.stringify(filtered.data)}`)

  const order = await query.graph({
    entity: "order",
    fields: ["id", "cart.id"],
    filters: { id: "order_01M8PQ9AFRS1EXT2WVEC1SHZKP" },
  })
  logger.info(`order->cart: ${JSON.stringify(order.data)}`)
}
