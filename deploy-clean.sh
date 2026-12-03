#!/bin/sh
# One-time setup for a store deployed through Dokploy.
#
# Dokploy builds and starts the containers; this fills them with the brand.
# Run it once after the first successful deploy, from a shell inside the medusa
# container (Dokploy -> your compose -> Docker -> Containers -> medusa ->
# Terminal), or from the server itself:
#
#   cd /etc/dokploy/compose/<your-app>/code
#   ./deploy-clean.sh
#
# It is safe to re-run: every step finds existing data before creating more.
# It does NOT drop the database; deleting the compose volumes in Dokploy is how
# you start truly over.
set -e

ADMIN_EMAIL="${MEDUSA_ADMIN_EMAIL:-admin@srishtiartlier.com}"
ADMIN_PASSWORD="${MEDUSA_ADMIN_PASSWORD:-}"

if [ -z "$ADMIN_PASSWORD" ]; then
  echo "Set MEDUSA_ADMIN_PASSWORD before running this script."
  exit 1
fi

COMPOSE="docker compose -f docker-compose.dokploy.yml"

echo "==> 1/5  Waiting for the API"
i=0
until $COMPOSE exec -T medusa sh -c "wget -qO- http://localhost:9000/health >/dev/null 2>&1"; do
  i=$((i + 1))
  if [ "$i" -gt 90 ]; then
    echo "The API is not healthy. Check the medusa logs in Dokploy."
    exit 1
  fi
  sleep 2
done

echo "==> 2/5  Store identity, region, channel, Kurnool location, publishable key"
$COMPOSE exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/bootstrap-store.ts"

echo "==> 3/5  Bucket, free delivery and invoices"
$COMPOSE exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/create-bucket.ts"
$COMPOSE exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/install-free-shipping.ts"
$COMPOSE exec -T \
  -e MEDUSA_ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e MEDUSA_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/setup-invoices.ts"

echo "==> 4/5  Admin user"
# Fails harmlessly when the user already exists.
$COMPOSE exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa user -e $ADMIN_EMAIL -p '$ADMIN_PASSWORD'" || true

echo "==> 5/5  Catalogue: 12 products, photographs uploaded to your bucket"
# S3_PROBE_URL is not needed when the bucket is a real public endpoint.
$COMPOSE exec -T \
  -e MEDUSA_BACKEND_URL=http://medusa:9000 \
  -e MEDUSA_ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e MEDUSA_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  storefront sh -c "cd /server/apps/storefront && pnpm run seed:catalogue"

KEY=$($COMPOSE exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/print-key.ts" | tail -1)

echo ""
echo "Done."
echo ""
echo "Admin:  https://<your-api-domain>/app   ($ADMIN_EMAIL)"
echo "Store:  https://<your-storefront-domain>"
echo ""
echo "Publishable key: $KEY"
echo ""
echo "NEXT_PUBLIC_ values are compiled into the storefront, so:"
echo "  1. put this key in Dokploy -> Environment as NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY"
echo "  2. redeploy the storefront once (Rebuild button)"
echo ""
echo "That second deploy is the only step that cannot be skipped: the key does"
echo "not exist until this script has run."
