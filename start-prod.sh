#!/bin/sh
# Production entrypoint for Medusa.
#
# Migrations run on every boot. They are idempotent, and a container that starts
# against an unmigrated database serves 500s until someone notices.
#
# `medusa start` serves the build in .medusa/server, and it looks for the admin
# bundle relative to that directory. Running it from apps/backend is therefore
# not enough: the process has to work from .medusa/server, where `medusa build`
# placed the compiled server, the admin HTML and the copied public assets.
set -e

cd /server/apps/backend

echo "Running database migrations..."
pnpm exec medusa db:migrate

echo "Starting Medusa (production build)..."
cd /server/apps/backend/.medusa/server
exec /server/apps/backend/node_modules/.bin/medusa start
