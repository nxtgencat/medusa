# Deploying on Dokploy

Dokploy runs a **Docker Compose** service and puts Traefik in front of it. It
adds its own routing labels from the domains you configure, so this project
ships a compose file written for that: `docker-compose.dokploy.yml`.

What differs from `docker-compose.prod.yml`, and why:

| | Reason |
| --- | --- |
| `expose`, not `ports` | Nothing is published on the host. Traefik reaches the container over `dokploy-network`, which is the only way a domain works. |
| Databases are not published | Postgres and Redis are reachable only from inside this compose network. |
| Both public services join `dokploy-network` | Attaching the service is what lets Dokploy route to it. |
| No object storage service | Bucket is external, so product photographs survive redeploys and are served from a real URL. |

---

## 1. Push the repository

Dokploy builds from a Git repository. The branch must contain
`docker-compose.dokploy.yml`, `apps/backend/Dockerfile` and
`apps/storefront/Dockerfile`.

```bash
git push
```

---

## 2. Create the service

In Dokploy: **Project → Create Service → Docker Compose**.

| Field | Value |
| --- | --- |
| Name | `srishti` |
| Provider | GitHub (or Git) |
| Repository | this repository |
| Branch | the branch you pushed |
| Compose path | `./docker-compose.dokploy.yml` |

Do not use **Stack**: it does not support `build:`, and this deployment builds
both images from the repository.

---

## 3. Environment

Open the **Environment** tab and paste `.env.production.example` from this
repository, replacing:

- `BACKEND_URL` and `STOREFRONT_URL` with the real domains
- `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` with the same domains
- `NEXT_PUBLIC_*` with the same domains
- every `CHANGE_ME`: Cashfree keys, Delhivery token, SMTP, S3

Dokploy writes this tab to a `.env` next to the compose file, and the compose
file reads it with `${VAR}`. That is why every value the container needs is
listed explicitly under `environment:` — Dokploy does not inject variables into
containers by itself.

Two values need care:

- `POSTGRES_PASSWORD` must be set **before the first deploy**. Changing it later
  leaves the existing volume with the old password and the backend cannot
  connect.
- `DATABASE_SSL=disable`, because Postgres runs in this compose network without
  TLS. Use `require` only if you move to a managed database.

---

## 4. Domains

**Domains tab → Add Domain**, twice:

| Domain | Service | Port | HTTPS |
| --- | --- | --- | --- |
| `api.yourdomain.com` | `medusa` | 9000 | on (Let's Encrypt) |
| `yourdomain.com` | `storefront` | 8000 | on (Let's Encrypt) |

Point both `A` records at the server before adding them, or the certificate
request fails. Dokploy writes the Traefik labels itself; the **Preview Compose**
button shows the file it will actually run.

`www.yourdomain.com` can be added as a second domain on the storefront, or
redirected in your DNS provider.

---

## 5. First deploy

Press **Deploy**. Watch **Logs → medusa** for:

```
Running database migrations...
Server is ready on port: 9000
```

The admin is at `https://api.yourdomain.com/app`, but it has no user yet.

---

## 6. Fill the store

Dokploy has no one-off task runner, so run the setup script from the server.
In Dokploy, open the compose service, **Docker → Containers**, and use the
terminal on the `medusa` container, or SSH to the server:

```bash
cd /etc/dokploy/compose/srishti/code

MEDUSA_ADMIN_PASSWORD='choose-a-strong-password' \
./deploy-clean.sh
```

That script is idempotent and does the whole brand setup:

- store name **Srishti Artlier**, the Kurnool address, region, currency,
  sales channel, Kurnool warehouse
- publishable key
- bucket policy, the free-delivery promotion, invoice settings
- admin user
- **12 products, with every photograph uploaded to your bucket**

It prints the publishable key at the end.

> The path above is Dokploy's default. Confirm it under the compose service's
> **General** tab if your installation differs.

---

## 7. The one second deploy

`NEXT_PUBLIC_*` values are compiled into the storefront, and the publishable key
does not exist until step 6 runs. So:

1. Copy the printed key into **Environment** as
   `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`
2. Press **Deploy** again (or **Rebuild** on the storefront service)

Until then the storefront renders its shell with empty shelves. Nothing else is
affected: the API, admin and checkout all work.

---

## 8. Cashfree webhook

In the Cashfree dashboard, register:

```
https://api.yourdomain.com/hooks/payment/cashfree_cashfree
```

It must be HTTPS and publicly reachable, because order confirmation depends on
that callback. The same URL is already in `.env` as `CASHFREE_WEBHOOK_URL`.

---

## Later deploys

Push to the branch. Dokploy's **Auto Deploy** webhook rebuilds and restarts.

Data is kept: `postgres_data`, `redis_data` and `uploads` are named volumes, so
a redeploy does not touch them and Dokploy's **Volume Backups** can snapshot
them.

To start over completely, delete the volume for the compose service in Dokploy
(the delete dialog has a checkbox for it), then run `deploy-clean.sh` again.

---

## Troubleshooting

**The build fails at `pnpm install --frozen-lockfile`** — `pnpm-lock.yaml` is
not committed or is out of date. Commit it.

**The storefront loads but every request 401s** — the publishable key is missing
or was changed without rebuilding. `NEXT_PUBLIC_*` values are baked in, so a
restart is not enough.

**Admin shows a blank page behind the domain** — the `ADMIN_CORS` and
`AUTH_CORS` values still list `localhost`. They must include
`https://api.yourdomain.com`.

**Backend restarts with "Could not connect to the database ... SSL
configuration issue"** — `DATABASE_SSL` is not `disable` while Postgres is a
container in this stack.

**Images 404 or AccessDenied** — `S3_FILE_URL` is not public, or the bucket has
no read policy. `create-bucket.ts` sets it for a RustFS/self-hosted bucket; on a
managed provider set the policy in its console.

**`certificate error: challtestsrv` / Let's Encrypt fails** — the DNS record
does not point at this server yet. Add the `A` record, then retry the domain.
