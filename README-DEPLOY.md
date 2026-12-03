# Deploying this store

Two targets are supported: a **single Docker host** (VPS, dedicated server) and
**Medusa Cloud**. Both use the same image and the same configuration; only the
environment variables differ.

Everything below is verified against this repository: the image builds, the
services start, and the pages return 200.

---

## What is in the stack

| Service | Port (host → container) | Purpose |
| --- | --- | --- |
| `postgres` | 5433 → 5432 | Orders, carts, catalogue |
| `redis` | 6380 → 6379 | Cache and event bus |
| `rustfs` | 9100 → 9000, 9101 → 9001 | S3-compatible object storage for product photographs and invoice PDFs |
| `medusa` | 9000 → 9000, 5173 → 5173 | API, admin dashboard |
| `storefront` | 8000 → 8000 | Next.js storefront |

Host ports 5433 and 6380 are used instead of 5432/6379 so the stack does not
collide with a local Postgres or Redis. Change the left-hand number to move one.

---

## 1. Prepare the environment

The image is built without secrets. Both apps read their configuration at run
time from an env file, which is **not** in git.

```bash
cp apps/backend/.env.template apps/backend/.env
cp apps/storefront/.env.template apps/storefront/.env
```

Fill in `apps/backend/.env`:

| Variable | What it needs |
| --- | --- |
| `JWT_SECRET`, `COOKIE_SECRET` | A long random string each. Never reuse the template values. |
| `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` | Your real storefront and admin origins, e.g. `https://shop.example.com`. |
| `CASHFREE_ENVIRONMENT` | `production` when live. |
| `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` | Live keys from the Cashfree dashboard. |
| `CASHFREE_WEBHOOK_URL` | `https://api.example.com/hooks/payment/cashfree_cashfree`. **Must be public HTTPS.** |
| `CASHFREE_RETURN_URL` | `https://shop.example.com/in/checkout/cashfree-return` |
| `DELHIVERY_TOKEN` | The production token (staging tokens only quote staging rates). |
| `DELHIVERY_BASE_URL` | `https://track.delhivery.com` |
| `SMTP_*` | A transactional provider. Gmail caps personal accounts at ~500/day. |
| `STOREFRONT_URL` | `https://shop.example.com`, used in order emails. |
| `BACKEND_URL` | `https://api.example.com`, used for invoice links. |
| `S3_*` | See the storage section below. |

Fill in `apps/storefront/.env`:

| Variable | What it needs |
| --- | --- |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | `https://api.example.com` |
| `NEXT_PUBLIC_BASE_URL` | `https://shop.example.com` |
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | Read from the admin (Settings → Publishable API Keys) after the first boot. |
| `NEXT_PUBLIC_CASHFREE_MODE` | `production` when live. |
| `S3_*` (if you use the catalogue seed) | Same bucket as the backend. |

> `NEXT_PUBLIC_*` values are baked into the storefront at build time. If you
> change one, rebuild the storefront image — restarting is not enough.

---

## 2. Object storage

The backend uses the S3 file provider whenever `S3_ENDPOINT` is set, and falls
back to local disk when it is empty. Inside Docker the endpoint is the service
name; `S3_FILE_URL` is what a **browser** loads, so it must be publicly
reachable.

Local stack (already wired in `docker-compose.yml`):

```
S3_ENDPOINT=http://rustfs:9000
S3_FILE_URL=http://localhost:9100/srishti-media
```

Production, with a real bucket:

```
S3_ENDPOINT=https://s3.eu-central-1.amazonaws.com
S3_FILE_URL=https://your-bucket.s3.eu-central-1.amazonaws.com
S3_BUCKET=your-bucket
S3_REGION=eu-central-1
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
```

Then create the bucket and its public-read policy once:

```bash
docker compose exec medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/create-bucket.ts"
```

The policy is what makes a product photograph load in a browser. Without it the
upload succeeds and every image returns `AccessDenied`.

**Do not serve invoice PDFs from a public bucket.** The invoices plugin marks
them private and serves them through presigned URLs; keep the bucket policy to
`GetObject` on product media only if that matters to you.

---

## 3. Start the stack

```bash
pnpm run docker:up      # docker compose up --build -d
pnpm run docker:logs    # follow medusa and storefront
```

The backend runs migrations on boot (`start.sh`). Wait for:

```
Server is ready on port: 9000
Admin URL -> http://localhost:9000/app
```

---

## 4. Create the admin user and first data

The database starts empty apart from what the migrations seed.

```bash
# 1. Admin user
docker compose exec medusa sh -c "cd /server/apps/backend && pnpm exec medusa user -e you@example.com -p 'a-long-password'"

# 2. Store settings, region, sales channel, publishable key, shipping options
#    (already done by db:migrate the first time; re-running is safe)

# 3. Bucket + public-read policy
docker compose exec medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/create-bucket.ts"

# 4. The free-delivery promotion
docker compose exec medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/install-free-shipping.ts"

# 5. The catalogue: 12 products, 4 collections, images uploaded to the bucket
docker compose exec storefront sh -c "cd /server/apps/storefront && MEDUSA_ADMIN_EMAIL=you@example.com MEDUSA_ADMIN_PASSWORD='a-long-password' pnpm run seed:catalogue"
```

Step 5 needs the admin credentials because it talks to the Admin API. It
uploads every photograph through Medusa, so the bucket must exist first.

Then take the publishable key from **Admin → Settings → Publishable API Keys**,
put it in `apps/storefront/.env`, and:

```bash
docker compose up storefront -d --force-recreate
```

The storefront reads the key at startup; it renders empty shelves until then.

---

## 5. Going live checklist

- [ ] `NODE_ENV=production` for both services, and switch `start.sh` to
      `pnpm run start` (build then serve) rather than `pnpm run dev`.
- [ ] `JWT_SECRET` and `COOKIE_SECRET` are long, random, and different.
- [ ] `STORE_CORS` / `ADMIN_CORS` / `AUTH_CORS` list only your domains.
- [ ] Cashfree is in `production` mode with live keys, and the webhook URL is
      public HTTPS — order confirmation depends on it.
- [ ] Delhivery's token is the production one.
- [ ] SMTP sends: place a test order and confirm the email arrives.
- [ ] `S3_FILE_URL` uses HTTPS, and product images load in an incognito window.
- [ ] `FILE_UPLOAD_DIR` points at a persistent volume if invoices are in use.
- [ ] A backup runs against `postgres_data`.

---

## Medusa Cloud

Cloud builds `apps/backend` and deploys it directly; it reads
`apps/backend/medusa-config.ts`. Three consequences:

1. **The Docker-specific config is development-only.** `SSL` is disabled for
   Postgres and Vite is bound to `0.0.0.0` only when `NODE_ENV=development`.
   Cloud runs in production, so neither applies. Do not remove the guards.
2. **Environment variables are set in the Cloud dashboard**, not in `.env`.
   Every variable in the table above must exist there.
3. **Object storage is managed on Cloud.** Remove or leave empty the `S3_*`
   variables so Cloud's own provider is used, unless you are deliberately
   pointing at your own bucket.

Deploy by pushing to the branch Cloud watches:

```bash
git push
```

Cloud builds and runs migrations. Afterwards, run the seed and promotion steps
from the Cloud console or a one-off job, exactly as in step 4.

---

## Operating the stack

```bash
pnpm run docker:logs                       # follow both apps
docker compose logs -f medusa              # backend only
docker compose restart medusa              # after an env change
docker compose up --build -d medusa        # after a code change
pnpm run docker:down                       # stop, keep data
pnpm run docker:reset                      # stop and DELETE the volumes
```

`docker:reset` removes the database. Treat it as destructive.

## Troubleshooting

**`exec: ./start.sh: not found`** — the script was checked out with CRLF.
`.gitattributes` forces LF; if you already have a bad copy, re-checkout.

**Admin loads but never connects** — the Vite HMR socket cannot reach the
container. Confirm `NEXT_PUBLIC_*`/`ADMIN_CORS` include the port you browse on,
and that 5173 is published.

**Storefront shows no products** — it is missing the publishable key, or the
key is not linked to the sales channel. Check
`apps/storefront/.env` and restart the service.

**Product images return `AccessDenied`** — the bucket has no public-read policy.
Run `create-bucket.ts`.

**Delhivery quotes nothing** — staging tokens only quote staging rates; check
`DELHIVERY_BASE_URL` matches the token.

---

## What was actually verified, and the traps found

Verified on this machine, not assumed:

| Step | Result |
| --- | --- |
| `docker compose build` | image built |
| Five services up | postgres, redis, rustfs healthy; medusa, storefront running |
| Backend | `/health` 200, `/app` 200 |
| Admin user via `docker compose exec` | created |
| Bucket + public policy | created against `rustfs:9000` |
| `SHIP` promotion | created (?3,000 minimum, Standard only) |
| Catalogue seed | 12 products, 4 collections |
| Images | 12/12 in RustFS; `GET` returns 200 with identical bytes |
| Storefront pages | `/in`, `/in/shop`, product, collection all 200 |
| Rendered shop | 12 cards, 24 RustFS image URLs, banner reads ?3,000 |

Traps that cost time, now handled:

1. **Inside a container, `localhost` is the container.** The seed's default
   backend is `localhost:9000`, so it must be given
   `MEDUSA_BACKEND_URL=http://medusa:9000`. Same for the image verification:
   `S3_PROBE_URL=http://rustfs:9000` lets the seed check the object while still
   storing the public URL.
2. **`env_file` fails the whole stack if the file is absent.** The storefront
   keeps `.env.local`, not `.env`, so the compose file lists both with
   `required: false`.
3. **Host ports 5432 and 5433.** This machine already ran Postgres on 5432, so
   the compose file publishes 5433 and 6380.
4. **`pnpm install` from the host is the wrong platform.** The anonymous
   `node_modules` volumes are what stop the bind mount from shadowing the
   container's install.
5. **Admin dev server.** Without the Vite `host`/`hmr` config, the admin page
   loads but never connects. It is guarded to development only, because Cloud
   builds its own admin.
6. **Postgres rejects TLS from a container that has none.** The
   `databaseDriverOptions` override is guarded by `NODE_ENV === "development"`.
