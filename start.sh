#!/bin/sh
set -e

cd /server/apps/backend

echo "Running database migrations..."
pnpm exec medusa db:migrate

# The catalogue is created by the storefront's seed, which uploads every
# photograph through Medusa into object storage. It needs an admin user, so it
# runs as a separate step rather than being wired in here; see README-DEPLOY.md.

echo "Starting Medusa..."
pnpm run dev
