# Deploy

Push, deploy, done. The seed runs itself.

---

## 1. Deploy

### Dokploy

**Create Service → Docker Compose**, compose path `./docker-compose.dokploy.yml`.

Fill the **Environment** tab from `.env.production.example`, including:

```
MEDUSA_ADMIN_EMAIL=admin@srishtiartlier.com
MEDUSA_ADMIN_PASSWORD=Srishti@123
```

Add three domains:

| Domain | Service | Port |
| --- | --- | --- |
| `api.srishtiartlier.com` | `medusa` | 9000 |
| `srishtiartlier.com` | `storefront` | 8000 |
| `media.srishtiartlier.com` | `rustfs` | 9000 |

The third one is not optional: every product photograph is served from the
bucket, and without a public domain for it the catalogue renders with no
images. Set `S3_FILE_URL` to that domain **plus the bucket name**:

```
S3_FILE_URL=https://media.srishtiartlier.com/srishti-media
```

RustFS addresses objects by path (`/bucket/key`). Leaving `/srishti-media` off
makes the first segment of every object path be read as a bucket name, and the
images answer 400 even though the bucket is public and the bytes are there.

Press **Deploy**.

### Docker host

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

---

## 2. Nothing else

A one-shot `setup` service runs after the API is healthy, fills the store, and
exits. Watch it with `docker compose logs -f setup`; the last line is
`Setup complete.`

It creates:

- store name and Kurnool address
- region India / INR, default sales channel, Kurnool warehouse
- the admin user from `MEDUSA_ADMIN_EMAIL` / `MEDUSA_ADMIN_PASSWORD`
- free delivery over ₹2,000
- invoice settings, auto-generating on order completion
- twelve products, every photograph uploaded to your bucket

Every step is idempotent, so a redeploy re-runs it harmlessly.

**What a redeploy does, precisely:**

| | Result |
| --- | --- |
| Products | Matched by handle. Existing ones are updated, never duplicated. |
| Collections, region, channel, location, promotion, key | Found by name or code, reused. |
| Admin user | Found by email; the password is set to the environment value. |
| Invoice settings | Overwritten with the same values. |
| Product photographs | **Reused, not re-uploaded.** A product already pointing at the bucket keeps its picture; one pointing at local disk is re-uploaded. |
| Customer accounts and orders | Untouched. Setup never deletes commerce data. |

Verified by running setup twice and comparing: 12 products, 4 collections, 1
region, 1 promotion, 1 key, 1 user, 12 variants — identical before and after.

The catalogue seed writes a product only when its handle is missing, and it
refuses to create a product whose photograph cannot be stored. To force a fresh
photograph, delete that product's thumbnail in the admin and redeploy.

**The publishable key needs no step.** The storefront fetches it from the
backend at run time, so there is no key to copy and no second deploy.

---

## Admin

```
https://api.srishtiartlier.com/app
admin@srishtiartlier.com
Srishti@123
```

Change `MEDUSA_ADMIN_PASSWORD` in the environment and redeploy to change it:
`ensure-admin.ts` updates the existing credential, so no stale password is left
behind.

---

## Why the pieces exist

| File | Purpose |
| --- | --- |
| `docker-compose.dokploy.yml` | Dokploy: `expose` instead of `ports`, services on `dokploy-network` so Traefik routes them |
| `docker-compose.prod.yml` | Plain Docker host, bound to localhost behind your proxy |
| `Dockerfile.setup` | One-shot image carrying both apps, used only by the `setup` service |
| `setup-init.sh` | The setup steps, in order |
| `apps/backend/src/scripts/` | `bootstrap-store`, `ensure-admin`, `install-free-shipping`, `setup-invoices`, `create-bucket`, `print-key` |

---

## Environment essentials

Generated secrets are already in `.env.production.example`. You supply:

| Variable | Where |
| --- | --- |
| `MEDUSA_ADMIN_PASSWORD` | Your choice |
| `S3_FILE_URL` | `https://media.srishtiartlier.com` — the bucket domain you added above |
| `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` | Cashfree dashboard |
| `DELHIVERY_TOKEN` | Delhivery dashboard |
| `SMTP_*` | Your mail provider |

The rest of `S3_*` is already filled for the RustFS service in this stack; only
`S3_FILE_URL` has to match the domain you gave it.

Empty values disable an integration cleanly instead of stopping the server:
no Cashfree keys hides the payment method, no Delhivery token leaves manual
shipping, no SMTP host skips emails.

`S3` is the exception: with no bucket there is nowhere to put product
photographs. Setup stops and tells you, rather than seeding a catalogue whose
images all 404.

`POSTGRES_PASSWORD` must be set before the first deploy.
`DATABASE_SSL=disable` when Postgres is a container in this stack.

---

## Cashfree webhook

```
https://api.srishtiartlier.com/hooks/payment/cashfree_cashfree
```

---

## Troubleshooting

**`setup` exits non-zero.** Read its log. Each step prints its name before it
runs, so the failing step is the last one printed. Re-running is safe.

**Storefront empty, API fine.** `curl https://api.srishtiartlier.com/publishable-key`
should return a key. A 404 means setup has not completed.

**Backend: "SSL configuration issue".** `DATABASE_SSL` is not `disable`.

**Admin blank behind the domain.** `ADMIN_CORS` and `AUTH_CORS` must include
`https://api.srishtiartlier.com`.

**Admin password not accepted.** It was probably set with `medusa user`, which
does not update an existing identity. Redeploy: `ensure-admin.ts` sets it
properly.

**Products but no photographs.** The seed uploads through the backend and then
reads each image back. If it reports an unreadable URL, the bucket's domain is
wrong or its policy is not public. Check `S3_FILE_URL` matches the `rustfs`
domain, and that the URL it names returns the image in a browser.

**`a non-empty Access Key (AKID) must be provided`.** `S3_ACCESS_KEY_ID` or
`S3_SECRET_ACCESS_KEY` is blank. Setup now names this instead of skipping the
step; fill both and redeploy.
