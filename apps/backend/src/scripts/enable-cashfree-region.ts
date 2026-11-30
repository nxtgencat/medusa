import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Adds the Cashfree provider to the single India region. Idempotent, so it is
 * safe to run after the initial seed and after a database reset.
 *
 *   pnpm exec medusa exec ./src/scripts/enable-cashfree-region.ts
 */
export default async function enableCashfreeRegion({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "payment_providers.id"],
  })

  for (const region of regions) {
    const current = (region.payment_providers ?? [])
      .map((provider) => provider?.id)
      .filter((id): id is string => Boolean(id))

    if (current.includes("pp_cashfree_cashfree")) {
      logger.info(`Region ${region.name} already has Cashfree enabled.`)
      continue
    }

    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: {
          payment_providers: [...current, "pp_cashfree_cashfree"],
        },
      },
    })

    logger.info(`Enabled Cashfree on region ${region.name}.`)
  }
}
