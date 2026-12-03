/**
 * Prints the storefront's publishable key, so a deploy script can capture it.
 *
 *   pnpm exec medusa exec ./src/scripts/print-key.ts
 *
 * Output is the token alone on the last line, which keeps it usable from a
 * shell pipeline; everything else goes to the logger.
 */
import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

export default async function printKey({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const apiKeyService = container.resolve(Modules.API_KEY)

  const keys = await apiKeyService.listApiKeys({ type: "publishable" }, { take: 1 })
  const key = keys[0]

  if (!key) {
    throw new Error("No publishable key exists. Run bootstrap-store.ts first.")
  }

  logger.info("publishable key follows on the last line")
  // Plain stdout, no logger formatting, so `tail -1` yields exactly the token.
  process.stdout.write(`\n${key.token}\n`)
}
