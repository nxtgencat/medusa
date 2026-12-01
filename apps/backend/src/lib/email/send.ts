import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import type {
  ProviderSendNotificationDTO,
} from "@medusajs/framework/types"

/**
 * The one place an email is actually handed to the notification module.
 *
 * Two rules live here so no subscriber can get them wrong:
 *  - an idempotency key, so a replayed webhook never sends twice;
 *  - a swallowed send error, so a mail problem never fails an order, a
 *    payment or a fulfilment.
 */
export type SendEmailInput = {
  to: string
  /** Stable per purpose + resource, e.g. `order-placed:order_123`. */
  idempotencyKey: string
  template: string
  subject: string
  html: string
  text: string
  resourceId?: string
  resourceType?: string
  triggerType?: string
}

export async function sendEmail(
  container: MedusaContainer,
  input: SendEmailInput
): Promise<boolean> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER) as {
    info: (message: string) => void
    warn: (message: string) => void
  }

  if (!input.to) {
    logger.warn(`Email "${input.template}" has no recipient; skipping.`)
    return false
  }

  const notification = container.resolve(Modules.NOTIFICATION) as {
    createNotifications: (
      data: ProviderSendNotificationDTO & {
        idempotency_key?: string
        resource_id?: string
        resource_type?: string
        trigger_type?: string
      }
    ) => Promise<unknown>
  }

  try {
    await notification.createNotifications({
      to: input.to,
      channel: "email",
      template: input.template,
      content: {
        subject: input.subject,
        html: input.html,
        text: input.text,
      },
      idempotency_key: input.idempotencyKey,
      resource_id: input.resourceId,
      resource_type: input.resourceType,
      trigger_type: input.triggerType,
    })

    logger.info(`Sent "${input.template}" to ${input.to}`)
    return true
  } catch (error) {
    // Deliberately swallowed: the order/payment/fulfilment already happened and
    // must not be undone because an inbox bounced.
    logger.warn(
      `Email "${input.template}" to ${input.to} failed: ${
        (error as Error).message
      }`
    )
    return false
  }
}
