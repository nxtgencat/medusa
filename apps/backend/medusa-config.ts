import { loadEnv, defineConfig, Modules } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// The config is loaded before the server starts, so this is the earliest point
// where the cart payment guard can be installed for every request. `require`
// is deliberate: the config is CommonJS, and this module registers the guard
// as an import side effect.
require('./src/workflows/lock-cart-while-payment-pending')

const REDIS_URL = process.env.REDIS_URL

/**
 * A blank variable is the normal state of a first deploy whose .env has not
 * been filled in. `??` keeps an empty string, so each value is trimmed and
 * treated as absent. The S3 provider throws at boot on blank credentials, which
 * would stop the whole server rather than only losing image upload.
 */
const envValue = (name: string) => process.env[name]?.trim() || undefined

const S3_CONFIGURED = Boolean(
  envValue('S3_ENDPOINT') &&
    envValue('S3_FILE_URL') &&
    envValue('S3_BUCKET') &&
    envValue('S3_ACCESS_KEY_ID') &&
    envValue('S3_SECRET_ACCESS_KEY')
)

/**
 * Docker runs the database on the same network without TLS, and Postgres
 * refuses an SSL handshake from a container that has none. This applies only
 * to development: Cloud sets NODE_ENV=production and keeps its own TLS.
 */

/**
 * Env values arrive as strings; a malformed one would otherwise reach
 * arithmetic as `NaN` and price a cart at nothing.
 */
function numberFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return value !== undefined && value !== '' && Number.isFinite(parsed)
    ? parsed
    : fallback
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    /*
     * Database TLS.
     *
     * A Postgres container on a private network usually has no certificate,
     * and Medusa's default handshake then fails with "Could not connect to the
     * database ... an SSL configuration issue". A managed database (Cloud, RDS,
     * Neon) does require TLS.
     *
     *   DATABASE_SSL=disable  no TLS, database on the same private network
     *   DATABASE_SSL=require  TLS required, the default
     */
    databaseDriverOptions:
      (process.env.DATABASE_SSL ?? 'require') === 'disable'
        ? {
            ssl: false,
            sslmode: 'disable',
          }
        : {
            ssl: { rejectUnauthorized: false },
            sslmode: 'require',
          },
    redisUrl: REDIS_URL,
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
        // Cashfree's provider validates its own options and throws at boot when
        // the keys are missing, which would stop the server. A deployment
        // without them runs with no online payment method, and the storefront
        // hides the provider at checkout.
        providers: process.env.CASHFREE_CLIENT_ID
          ? [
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
            ]
          : [],
      },
    },
    {
      resolve: '@medusajs/medusa/fulfillment',
      options: {
        providers: [
          // Kept enabled: existing manual shipping options and every
          // fulfilment created so far use it.
          {
            resolve: '@medusajs/medusa/fulfillment-manual',
            id: 'manual',
          },
          // Delhivery needs a token to boot: its provider validates the option
          // and throws when it is empty, which would stop the whole server.
          // A deployment without the credential still needs to run (staging, a
          // first boot before keys arrive), so the provider is registered only
          // when it can actually quote.
          ...(process.env.DELHIVERY_TOKEN
            ? [
                {
                  resolve: './src/modules/delhivery',
                  id: 'delhivery',
                  options: {
                    token: process.env.DELHIVERY_TOKEN,
                    baseUrl:
                      process.env.DELHIVERY_BASE_URL ?? 'https://track.delhivery.com',
                    originPin: process.env.DELHIVERY_PICKUP_PINCODE ?? '518002',
              // The fallbacks are carrier-equivalent figures, not the retail
              // price: packaging and the x9 rounding are applied to them too,
              // so an outage quotes 99 / 199 rather than a different shape of
              // number that customers would notice.
              fallbackSurfaceAmount: numberFromEnv(
                process.env.DELHIVERY_FALLBACK_SURFACE_AMOUNT,
                69
              ),
              fallbackExpressAmount: numberFromEnv(
                process.env.DELHIVERY_FALLBACK_EXPRESS_AMOUNT,
                169
              ),
              // Same packaging for both modes: the box and the time are the
              // same whichever service the customer picks.
              packagingAmount: numberFromEnv(
                process.env.DELHIVERY_PACKAGING_AMOUNT,
                30
              ),
              // Delhivery's express premium can be as little as ₹2, which the
              // packaging and x9 rounding would swallow, leaving both options
              // priced the same. This keeps the faster service visibly faster.
              expressPremiumAmount: numberFromEnv(
                process.env.DELHIVERY_EXPRESS_PREMIUM_AMOUNT,
                40
              ),
              markupPercent: numberFromEnv(
                process.env.DELHIVERY_RATE_MARKUP_PERCENT,
                0
              ),
              // Ceilings so a bulky or heavy cart cannot be quoted a shipping
              // price that looks like a mistake.
              maxSurfaceAmount: numberFromEnv(
                process.env.DELHIVERY_MAX_SURFACE_AMOUNT,
                499
              ),
              maxExpressAmount: numberFromEnv(
                process.env.DELHIVERY_MAX_EXPRESS_AMOUNT,
                799
              ),
                  },
                },
              ]
            : []),
          ],
      },
    },
    {
      resolve: '@medusajs/medusa/notification',
      options: {
        providers: [
          // Swapping the transport (Resend, Postmark, SES, a mail catcher) is a
          // change to these options only; the subscribers and templates stay.
          //
          // The SMTP provider validates its host and throws at boot without
          // one. A deployment before the mailbox is ready still needs to run,
          // so it is registered only when a host is set; without it, order
          // emails are skipped and everything else works.
          ...(process.env.SMTP_HOST
            ? [
                {
                  resolve: './src/modules/notification-smtp',
                  id: 'smtp',
                  options: {
                    channels: ['email'],
                    host: process.env.SMTP_HOST,
                    port: numberFromEnv(process.env.SMTP_PORT, 587),
                    secure: process.env.SMTP_SECURE === 'true',
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS,
                    from: process.env.SMTP_FROM,
                    replyTo: process.env.SMTP_REPLY_TO,
                  },
                },
              ]
            : []),
          // The admin panel's own feed notifications still need a provider.
          {
            resolve: '@medusajs/medusa/notification-local',
            id: 'local',
            options: { channels: ['feed'] },
          },
        ],
      },
    },
    // The analytics plugin resolves `Modules.CACHE` unconditionally, so one must
    // always be registered: Redis when a URL is provided, in-memory otherwise.
    // Without this the plugin throws before it can render anything.
    REDIS_URL
      ? {
          key: Modules.CACHE,
          resolve: '@medusajs/medusa/cache-redis',
          options: { redisUrl: REDIS_URL },
        }
      : {
          key: Modules.CACHE,
          resolve: '@medusajs/cache-inmemory',
          options: {},
        },
    // The invoices plugin stores each generated PDF through `Modules.FILE`.
    // The provider is S3-compatible storage (RustFS locally), so a deployment
    // points the same four values at a real bucket and no code changes.
    //
    // The bucket is only usable when its credentials are non-empty: the S3
    // provider throws at boot on blank keys, which would take the whole server
    // down rather than just losing image upload. A half-configured S3 therefore
    // falls back to local disk, which keeps the API and the admin up.
    {
      resolve: '@medusajs/medusa/file',
      options: {
        providers: S3_CONFIGURED
          ? [
              {
                resolve: '@medusajs/medusa/file-s3',
                id: 's3',
                options: {
                  file_url: envValue('S3_FILE_URL'),
                  access_key_id: envValue('S3_ACCESS_KEY_ID'),
                  secret_access_key: envValue('S3_SECRET_ACCESS_KEY'),
                  region: envValue('S3_REGION') ?? 'us-east-1',
                  bucket: envValue('S3_BUCKET'),
                  endpoint: envValue('S3_ENDPOINT'),
                  // RustFS is addressed by path, not by a virtual host.
                  additional_client_config: { forcePathStyle: true },
                  // A fresh bucket has no canned-ACL policy; public reads are
                  // granted by the bucket policy instead.
                  acl: false,
                },
              },
            ]
          : [
              {
                resolve: '@medusajs/medusa/file-local',
                id: 'local',
                options: {
                  upload_dir: envValue('FILE_UPLOAD_DIR') ?? 'static',
                  backend_url: `${envValue('BACKEND_URL') ?? 'http://localhost:9000'}/static`,
                },
              },
            ],
      },
    },
  ],
  plugins: [
    {
      resolve: '@agilo/medusa-analytics-plugin',
      options: {},
    },
    {
      resolve: '@agilo/medusa-invoices-plugin',
      options: {},
    },
  ],
  /**
   * The admin's dev server runs inside the backend container, so it must listen
   * on every interface and its hot-reload socket must be reachable through the
   * published port. Without this the admin page loads but never connects.
   * Production builds are unaffected.
   */
  admin: {
    vite: () => ({
      server: {
        host: '0.0.0.0',
        allowedHosts: ['localhost', '.localhost', '127.0.0.1'],
        hmr: {
          port: 5173,
          clientPort: 5173,
        },
      },
    }),
  },
})
