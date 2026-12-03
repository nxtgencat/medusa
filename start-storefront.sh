#!/bin/sh
set -e

cd /server/apps/storefront

echo "Starting the storefront..."
pnpm run dev
