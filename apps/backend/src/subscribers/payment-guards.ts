import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

/**
 * The cart payment guard is installed at import time by
 * `src/workflows/lock-cart-while-payment-pending.ts`, which `medusa-config.ts`
 * imports before the server starts. This subscriber only exists to keep that
 * registration tied to a real event so the loader validates it in every
 * environment.
 */
export default async function paymentGuards(
  _args: SubscriberArgs<{ id: string }>
): Promise<void> {}

export const config: SubscriberConfig = {
  event: "cart.created",
}
