import { loadEnv, defineConfig, Modules } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// The config is loaded before the server starts, so this is the earliest point
// where the cart payment guard can be installed for every request. `require`
// is deliberate: the config is CommonJS, and this module registers the guard
// as an import side effect.
require('./src/workflows/lock-cart-while-payment-pending')

const REDIS_URL = process.env.REDIS_URL

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    },
  },
  modules: [
    {
      resolve: '@medusajs/medusa/payment',
      options: {
        providers: [
          {
            resolve: './src/modules/cashfree',
            id: 'cashfree',
            options: {
              environment: process.env.CASHFREE_ENVIRONMENT ?? 'sandbox',
              clientId: process.env.CASHFREE_CLIENT_ID,
              clientSecret: process.env.CASHFREE_CLIENT_SECRET,
              returnUrl: process.env.CASHFREE_RETURN_URL,
              webhookUrl: process.env.CASHFREE_WEBHOOK_URL,
            },
          },
        ],
      },
    },
    // Cache stays in memory unless a Redis URL is provided.
    ...(REDIS_URL
      ? [
          {
            key: Modules.CACHE,
            resolve: '@medusajs/medusa/cache-redis',
            options: { redisUrl: REDIS_URL },
          },
        ]
      : []),
  ],
})
