#!/bin/sh
# Seeds the Srishti catalogue from inside the storefront container.
#
# MEDUSA_BACKEND_URL must be set by the caller to the backend's address on the
# compose network (http://medusa:9000): inside the container, "localhost" is
# the storefront itself.
set -e

cd /server/apps/storefront

echo "Backend: ${MEDUSA_BACKEND_URL:?set MEDUSA_BACKEND_URL to the backend service}"
echo "Storage: ${STOREFRONT_URL:?set STOREFRONT_URL to the public media origin}"

node -e '
const url = process.env.MEDUSA_BACKEND_URL + "/health";
fetch(url).then(r => { console.log("health:", r.status); process.exit(r.ok ? 0 : 1); })
  .catch(e => { console.error("cannot reach", url, e.message); process.exit(1); });
'

pnpm run seed:catalogue
