#!/bin/sh
# Deploys a clean, brand-only store: no demo data, no old locations, no
# leftovers from a previous run.
#
#   ./deploy-clean.sh
#
# This DROPS the database. It is the script for a first deploy, and for
# deliberately starting over. Use ./deploy.sh instead when you want to keep the
# data and only apply changes.
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

ADMIN_EMAIL="${MEDUSA_ADMIN_EMAIL:-admin@srishtiartlier.com}"
ADMIN_PASSWORD="${MEDUSA_ADMIN_PASSWORD:-}"

if [ -z "$ADMIN_PASSWORD" ]; then
  echo "Set MEDUSA_ADMIN_PASSWORD before running this script."
  exit 1
fi

echo "This will DELETE the database volume."
echo "Press Ctrl-C to stop, or wait 5 seconds."
sleep 5

echo "==> 1/8  Removing containers and the database volume"
docker compose down -v

echo "==> 2/8  Building images"
docker compose build

echo "==> 3/8  Starting the stack"
docker compose up -d

echo "==> 4/8  Waiting for the API"
i=0
until docker compose exec -T medusa sh -c "wget -qO- http://localhost:9000/health >/dev/null 2>&1"; do
  i=$((i + 1))
  if [ "$i" -gt 90 ]; then
    echo "The API did not become healthy. Check: docker compose logs medusa"
    exit 1
  fi
  sleep 2
done

echo "==> 5/8  Store identity, region, channel, Kurnool location, publishable key"
docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/bootstrap-store.ts"

echo "==> 6/8  Bucket, free delivery and invoices"
docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/create-bucket.ts"
docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/install-free-shipping.ts"
docker compose exec -T \
  -e MEDUSA_ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e MEDUSA_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/setup-invoices.ts"

echo "==> 7/8  Admin user"
docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa user -e $ADMIN_EMAIL -p '$ADMIN_PASSWORD'"

echo "==> 8/8  Catalogue: 12 products, images uploaded to the bucket"
docker compose exec -T \
  -e MEDUSA_BACKEND_URL=http://medusa:9000 \
  -e S3_PROBE_URL=http://rustfs:9000 \
  -e STOREFRONT_URL="${STOREFRONT_URL:-http://localhost:9100}" \
  -e MEDUSA_ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e MEDUSA_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  storefront sh -c "cd /server/apps/storefront && pnpm run seed:catalogue"

KEY=$(docker compose exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/print-key.ts" | tail -1)

echo ""
echo "Done. One brand, one location, one promotion, twelve products."
echo ""
echo "Admin:  http://localhost:9000/app  ($ADMIN_EMAIL)"
echo "Store:  http://localhost:8000"
echo "Key:    $KEY"
echo ""
echo "Put the key in apps/storefront/.env.local, then:"
echo "  docker compose up storefront -d --force-recreate"
