#!/bin/sh
# Brings a freshly deployed store from an empty database to a sellable one.
#
#   ./deploy.sh
#
# Safe to re-run: every step checks for existing data first. It is the only
# script to run after a deploy, and it ends by printing the publishable key the
# storefront needs.
#
# Requires in apps/backend/.env: DATABASE_URL, S3_* and the admin credentials
# below. Run it from the repository root, on the host that runs the containers.
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

ADMIN_EMAIL="${MEDUSA_ADMIN_EMAIL:-admin@srishtiartlier.com}"
ADMIN_PASSWORD="${MEDUSA_ADMIN_PASSWORD:-}"

if [ -z "$ADMIN_PASSWORD" ]; then
  echo "Set MEDUSA_ADMIN_PASSWORD before running this script."
  exit 1
fi

echo "==> 1/7  Building images"
docker compose build

echo "==> 2/7  Starting the stack"
docker compose up -d
docker compose up -d --wait postgres redis rustfs 2>/dev/null || true

echo "==> 3/7  Waiting for the API"
i=0
until docker compose exec -T medusa sh -c "wget -qO- http://localhost:9000/health >/dev/null 2>&1"; do
  i=$((i + 1))
  if [ "$i" -gt 90 ]; then
    echo "The API did not become healthy. Check: docker compose logs medusa"
    exit 1
  fi
  sleep 2
done

echo "==> 4/7  Store identity, region, channel, location, publishable key"
docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/bootstrap-store.ts"

echo "==> 5/7  Object storage and the free-delivery offer"
docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/create-bucket.ts"
docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/install-free-shipping.ts"

echo "==> 6/7  Invoice settings"
docker compose exec -T \
  -e MEDUSA_ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e MEDUSA_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/setup-invoices.ts"

echo "==> 7/7  Admin user and catalogue"
# `medusa user` fails if the user exists, which is fine on a re-run.
docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa user -e $ADMIN_EMAIL -p '$ADMIN_PASSWORD'" || true

docker compose exec -T \
  -e MEDUSA_BACKEND_URL=http://medusa:9000 \
  -e S3_PROBE_URL=http://rustfs:9000 \
  -e STOREFRONT_URL="${STOREFRONT_URL:-http://localhost:9100}" \
  -e MEDUSA_ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e MEDUSA_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  storefront sh -c "cd /server/apps/storefront && pnpm run seed:catalogue"

KEY=$(docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/print-key.ts" | tail -1)

echo ""
echo "Done."
echo ""
echo "Admin:    http://localhost:9000/app  ($ADMIN_EMAIL)"
echo "Store:    http://localhost:8000"
echo "Publishable key: $KEY"
echo ""
echo "Put this in apps/storefront/.env.local, then:"
echo "  docker compose up storefront -d --force-recreate"
echo ""
echo "For production also set NODE_ENV=production, change start.sh to"
echo "  pnpm run start, and replace the JWT/COOKIE secrets."
