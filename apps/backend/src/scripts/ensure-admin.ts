/**
 * Creates or updates the admin user, then runs the store setup.
 *
 *   pnpm exec medusa exec ./src/scripts/ensure-admin.ts
 *
 * `medusa user` calls authService.register, which refuses when the identity
 * already exists — so re-running it with a different password silently leaves
 * the old one in place. That produced an admin the operator could not log in
 * with. This script updates the credential when the identity exists.
 *
 * Every value comes from the environment, so no password passes through shell
 * quoting.
 */
import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"

const EMAIL = process.env.MEDUSA_ADMIN_EMAIL ?? "admin@srishtiartlier.com"
const PASSWORD = process.env.MEDUSA_ADMIN_PASSWORD

export default async function ensureAdmin({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  if (!PASSWORD) {
    throw new Error("MEDUSA_ADMIN_PASSWORD is required")
  }

  const authService = container.resolve(Modules.AUTH)
  const userService = container.resolve(Modules.USER)

  // 1. The user record.
  const existingUsers = await userService.listUsers({ email: EMAIL }, { take: 1 })
  let userId = existingUsers[0]?.id

  if (!userId) {
    const created = await userService.createUsers({ email: EMAIL })
    userId = (Array.isArray(created) ? created[0] : created).id
    logger.info(`admin: created user ${EMAIL}`)
  }

  // 2. The emailpass identity. Register when new; otherwise replace the
  //    password so the operator's intended credential is the one that works.
  const provider = "emailpass"
  const registered = await authService.register(provider, {
    body: { email: EMAIL, password: PASSWORD },
  })

  if (registered.authIdentity) {
    await authService.updateAuthIdentities({
      id: registered.authIdentity.id,
      app_metadata: { user_id: userId },
    })
    await authService.updateProvider(provider, {
      entity_id: EMAIL,
      password: PASSWORD,
    })
    logger.info(`admin: created identity for ${EMAIL}`)
    return
  }

  // The identity exists. Its entity id is the email; setting the password here
  // is the provider's own operation, so no shell quoting is involved.
  await authService.updateProvider(provider, {
    entity_id: EMAIL,
    password: PASSWORD,
  })
  logger.info(`admin: password updated for ${EMAIL}`)

  const identities = await authService.listAuthIdentities(
    { app_metadata: { user_id: userId } },
    { take: 1 }
  )

  if (!identities.length) {
    logger.warn(`admin: no identity is linked to ${EMAIL}; check the auth provider`)
  }
}
