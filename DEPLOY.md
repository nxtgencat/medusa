# Deploy

Two commands. One setup script. No build-time secrets, no second deploy.

---

## 1. Deploy the containers

### Dokploy

**Create Service → Docker Compose**, compose path `./docker-compose.dokploy.yml`.
Add env vars in the **Environment** tab, then **Domains**:

| Domain                 | Service        | Port |
| ---------------------- | -------------- | ---- |
| `api.yourdomain.com` | `medusa`     | 9000 |
| `yourdomain.com`     | `storefront` | 8000 |

Press **Deploy**.

### Docker host

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

Either way the storefront builds and runs with an empty catalogue. It never
refuses to start.

---

## 2. Fill the store

```bash
MEDUSA_ADMIN_PASSWORD='choose-a-strong-password' ./setup.sh
```

That is the whole setup: store name and Kurnool address, region, currency, sales
channel, warehouse, bucket policy, free delivery over ₹2,000, invoice settings,
admin user, and the twelve products with every photograph uploaded.

Safe to re-run. It never drops data.

**Nothing else is needed.** The publishable key is fetched by the storefront
from the backend at run time, so there is no key to copy, no build argument, and
no second deploy.

---

## Why it is this simple

The old flow made the key a build-time value. That forced a loop: the
storefront could not start without the key, but the key only existed after the
backend had a database and had been seeded. So you had to deploy, run a script,
copy a key, and deploy again.

Now:

- A publishable key is **public by design** — the browser sends it on every
  catalogue request. It was never a secret.
- The backend serves it at `GET /publishable-key`.
- The storefront asks for it once, on first use, and sends it with every
  request.
- The image carries no configuration at all beyond the backend URL.

Remove the key from the environment entirely. If `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`
is set it is used first, which is only useful for local development.

---

## Environment

Copy `.env.production.example` to `.env` (Dokploy: paste into the Environment
tab). Generated secrets are already filled in; you supply:

| Variable                                           | Where                                        |
| -------------------------------------------------- | -------------------------------------------- |
| `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` | Cashfree dashboard → Developers → API Keys |
| `DELHIVERY_TOKEN`                                | Delhivery dashboard                          |
| `SMTP_*`                                         | Your mail provider                           |
| `S3_*`                                           | Your bucket                                  |

Anything left empty disables that integration cleanly instead of stopping the
server:

- no Cashfree keys → the payment method is hidden at checkout
- no Delhivery token → manual shipping only
- no SMTP host → order emails skipped

`POSTGRES_PASSWORD` must be set before the first deploy, and `DATABASE_SSL=disable`
when Postgres runs in the same compose network.

---

## Cashfree webhook

Register in the Cashfree dashboard:

```
https://api.yourdomain.com/hooks/payment/cashfree_cashfree
```

---

## Routine

Push to the branch; Dokploy rebuilds. To run setup again after adding products
or changing the promotion:

```bash
MEDUSA_ADMIN_PASSWORD='...' ./setup.sh
```

---

## If something is wrong

**Storefront serves but the catalogue is empty.** The backend is unreachable or
has no key yet. Check `curl https://api.yourdomain.com/publishable-key`; if it
returns 404, run `./setup.sh`.

**Backend restarts with "SSL configuration issue".** `DATABASE_SSL` is not
`disable` while Postgres is a container in this stack.

**Admin blank behind the domain.** `ADMIN_CORS` and `AUTH_CORS` must include
`https://api.yourdomain.com`.

**Images return AccessDenied.** The bucket has no public-read policy, or
`S3_FILE_URL` is not public.

**Setup script cannot find the containers.** Run it from the directory that
holds the compose file, or set `COMPOSE_FILE`:

```bash
COMPOSE_FILE=docker-compose.dokploy.yml MEDUSA_ADMIN_PASSWORD='...' ./setup.sh
```
