#!/bin/sh
# Runs once, automatically, after the API is healthy.
#
# Defined in docker-compose as the `setup` service. It creates the store
# identity, the admin user, the Kurnool location, the free-delivery promotion,
# the invoice settings and the catalogue. Every step is idempotent, so a
# redeploy re-runs it harmlessly.
#
# It is a separate service rather than part of the backend's entrypoint because
# the backend restarts on failure and would repeat this work; a one-shot
# container runs to completion and stops.
set -e

echo "==> Waiting for the API"
i=0
until wget -qO- http://medusa:9000/health >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -gt 120 ]; then
    echo "The API is not healthy. Check the medusa logs."
    exit 1
  fi
  sleep 2
done

cd /server/apps/backend

echo "==> Store identity, region, channel, Kurnool location"
pnpm exec medusa exec ./src/scripts/bootstrap-store.ts

echo "==> Bucket"
# The bucket runs in this stack on Dokploy and is managed externally on a plain
# host; either way this step is safe to run. It fails if credentials are wrong,
# which is worth seeing: a bucket that cannot be written means every product
# photograph will be missing.
if [ -z "$S3_FILE_URL" ]; then
  echo "S3_FILE_URL is not set. It must be the public address of the bucket,"
  echo "e.g. https://media.srishtiartlier.com — without it Medusa falls back to"
  echo "local disk and product photographs will not load. Set it and redeploy."
  exit 1
fi

pnpm exec medusa exec ./src/scripts/create-bucket.ts

echo "==> Free delivery over 2000"
pnpm exec medusa exec ./src/scripts/install-free-shipping.ts

echo "==> Admin user"
pnpm exec medusa exec ./src/scripts/ensure-admin.ts

echo "==> Invoice settings"
pnpm exec medusa exec ./src/scripts/setup-invoices.ts

echo "==> Catalogue and photographs"
cd /server/apps/storefront

# The seed talks to the Admin API, so it needs the same credential the admin
# user was just created with. It also reads each uploaded photograph back to
# prove the storefront can show it, and the public origin may not resolve from
# inside this network, so the probe goes to the bucket by its service name.
export MEDUSA_ADMIN_EMAIL="${MEDUSA_ADMIN_EMAIL:-admin@srishtiartlier.com}"
export MEDUSA_ADMIN_PASSWORD="${MEDUSA_ADMIN_PASSWORD}"
export MEDUSA_BACKEND_URL="${MEDUSA_BACKEND_URL:-http://medusa:9000}"

if [ -z "$S3_INTERNAL_ENDPOINT" ] && [ -n "$S3_ENDPOINT" ]; then
  export S3_INTERNAL_ENDPOINT="$S3_ENDPOINT"
fi

pnpm run seed:catalogue

echo ""
echo "Setup complete."

