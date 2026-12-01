import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendEmail } from "../lib/email/send"
import { passwordResetEmail } from "../lib/email/templates"
import { resetPasswordUrl } from "../lib/email/urls"

/**
 * Delivers the password reset link.
 *
 * Medusa generates the token and emits `auth.password_reset`; nothing sends the
 * email, so this is the only path by which a customer can recover an account.
 *
 * The payload's `entity_id` is the identifier the customer typed — an email
 * address for `emailpass`. Only customers get this email: an admin reset is a
 * different actor type, and their link belongs on the dashboard origin.
 *
 * The token itself is never logged, because it is enough to take over the
 * account for the next 15 minutes.
 */

const RESET_TOKEN_TTL_MINUTES = 15

type PasswordResetPayload = {
  entity_id?: string
  actor_type?: string
  token?: string
}

/** The identifier is an email address only if it looks like one. */
const looksLikeEmail = (value: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export default async function emailPasswordReset({
  event,
  container,
}: SubscriberArgs<PasswordResetPayload>): Promise<void> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { entity_id: email, actor_type: actorType, token } = event.data ?? {}

  if (actorType !== "customer" || !email || !token) {
    return
  }

  // A phone-number identity, or any custom actor, has no inbox to send to.
  if (!looksLikeEmail(email)) {
    logger.warn(
      `Skipping password reset email: "${email}" is not an email address.`
    )
    return
  }

  const resetUrl = resetPasswordUrl(token)

  if (!resetUrl) {
    // Sending a link-less reset email would strand the customer, so this is
    // reported loudly instead: it means the deployment is misconfigured.
    logger.error(
      "Cannot send password reset email: STOREFRONT_URL is not set, so no reset link can be built."
    )
    return
  }

  const rendered = passwordResetEmail({
    resetUrl,
    expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
  })

  // Not idempotent by design: every request is a fresh token with its own jti,
  // and each one is single-use. A repeated request must be able to deliver a
  // new link, so the key carries the token's identity via the reset URL, which
  // differs per request.
  await sendEmail(container, {
    to: email,
    idempotencyKey: `password-reset:${email}:${resetUrl}`,
    template: "password-reset",
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    resourceType: "customer",
    triggerType: "auth.password_reset",
  })
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}
