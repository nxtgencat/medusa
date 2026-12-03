#!/bin/sh
# Production entrypoint for Medusa.
#
# Migrations run on every boot. They are idempotent, and a container that starts
# against an unmigrated database serves 500s until someone notices.
set -e

cd /server/apps/backend

echo "Running database migrations..."
pnpm exec medusa db:migrate

echo "Starting Medusa (production build)..."
exec pnpm exec medusa start
