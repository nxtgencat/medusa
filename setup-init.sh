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
# Only a self-hosted bucket needs creating. With a managed provider the bucket
# already exists and its credentials may not be set yet on a first deploy; a
# failure here must not stop the store from being seeded.
pnpm exec medusa exec ./src/scripts/create-bucket.ts || \
  echo "    (skipped: bucket is managed outside this stack, or S3_* is not set yet)"

echo "==> Free delivery over 2000"
pnpm exec medusa exec ./src/scripts/install-free-shipping.ts

echo "==> Admin user"
pnpm exec medusa exec ./src/scripts/ensure-admin.ts

echo "==> Invoice settings"
pnpm exec medusa exec ./src/scripts/setup-invoices.ts

echo "==> Catalogue and photographs"
cd /server/apps/storefront

# The seed talks to the Admin API, so it needs the same credential the admin
# user was just created with. It also verifies each uploaded image is readable,
# and the public URL may not resolve from inside the container, so the probe
# uses the internal address.
export MEDUSA_ADMIN_EMAIL="${MEDUSA_ADMIN_EMAIL:-admin@srishtiartlier.com}"
export MEDUSA_ADMIN_PASSWORD="${MEDUSA_ADMIN_PASSWORD}"
export MEDUSA_BACKEND_URL="${MEDUSA_BACKEND_URL:-http://medusa:9000}"

if [ -n "$S3_INTERNAL_ENDPOINT" ]; then
  export S3_PROBE_URL="$S3_INTERNAL_ENDPOINT"
fi

pnpm run seed:catalogue

echo ""
echo "Setup complete."

