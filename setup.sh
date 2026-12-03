#!/bin/sh
# The only script to run. It sets up the store, then gets out of the way.
#
#   ./setup.sh
#
# It is safe to run again at any time: every step checks for existing data
# before creating more, so re-running repairs a half-finished setup instead of
# duplicating it. Nothing here drops the database.
#
# What it does:
#   1. waits for the API
#   2. store identity, region, currency, sales channel, Kurnool location
#   3. object storage bucket and its public-read policy
#   4. the free-delivery promotion
#   5. invoice settings
#   6. admin user
#   7. twelve products, with every photograph uploaded to the bucket
#
# The publishable key needs no step at all: the storefront fetches it from the
# backend when it starts. There is no build argument and no second deploy.
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

ADMIN_EMAIL="${MEDUSA_ADMIN_EMAIL:-admin@srishtiartlier.com}"
ADMIN_PASSWORD="${MEDUSA_ADMIN_PASSWORD:-}"

if [ -z "$ADMIN_PASSWORD" ]; then
  echo "Set MEDUSA_ADMIN_PASSWORD, for example:"
  echo "  MEDUSA_ADMIN_PASSWORD='a-strong-password' ./setup.sh"
  exit 1
fi

# Dokploy renames the compose file it runs, and a plain docker host uses
# docker-compose.yml. Both are tried so the script needs no argument.
if [ -n "$COMPOSE_FILE" ]; then
  COMPOSE="docker compose -f $COMPOSE_FILE"
elif [ -f docker-compose.dokploy.yml ] && docker network inspect dokploy-network >/dev/null 2>&1; then
  COMPOSE="docker compose -f docker-compose.dokploy.yml"
else
  COMPOSE="docker compose"
fi

echo "Using: $COMPOSE"
echo ""

wait_for_api() {
  i=0
  until $COMPOSE exec -T medusa sh -c "wget -qO- http://localhost:9000/health >/dev/null 2>&1"; do
    i=$((i + 1))
    if [ "$i" -gt 120 ]; then
      echo "The API is not healthy. Check the backend logs."
      exit 1
    fi
    sleep 2
  done
}

run_script() {
  $COMPOSE exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/$1"
}

echo "==> 1/7  Waiting for the API"
wait_for_api

echo "==> 2/7  Store identity, region, channel, Kurnool location"
run_script bootstrap-store.ts

echo "==> 3/7  Object storage bucket"
run_script create-bucket.ts

echo "==> 4/7  Free delivery over 2000"
run_script install-free-shipping.ts

echo "==> 5/7  Invoice settings"
$COMPOSE exec -T \
  -e MEDUSA_ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e MEDUSA_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  medusa sh -c "cd /server/apps/backend && pnpm exec medusa exec ./src/scripts/setup-invoices.ts"

echo "==> 6/7  Admin user"
# Fails harmlessly when the user already exists.
$COMPOSE exec -T medusa sh -c "cd /server/apps/backend && pnpm exec medusa user -e $ADMIN_EMAIL -p '$ADMIN_PASSWORD'" || true

echo "==> 7/7  Catalogue and photographs"
$COMPOSE exec -T \
  -e MEDUSA_BACKEND_URL=http://medusa:9000 \
  -e MEDUSA_ADMIN_EMAIL="$ADMIN_EMAIL" \
  -e MEDUSA_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
  storefront sh -c "cd /server/apps/storefront && pnpm run seed:catalogue"

echo ""
echo "Done."
echo ""
echo "Store:  ${STOREFRONT_URL:-http://localhost:8000}"
echo "Admin:  ${BACKEND_URL:-http://localhost:9000}/app"
echo "Login:  $ADMIN_EMAIL"
echo ""
echo "Twelve products, one Kurnool location, one promotion, invoices ready."
echo "The storefront picks up its API key by itself on the next request."
