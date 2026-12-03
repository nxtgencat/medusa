# Production image for the storefront.
#
# Two stages: `next build` needs the whole toolchain, while the running server
# needs only the built output and the runtime dependencies. Doing this in one
# stage ships the compiler and the source to production.
FROM node:22-alpine AS deps

WORKDIR /server
RUN npm install pnpm@10.11.1 -g

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/storefront/package.json ./apps/storefront/

RUN pnpm install --frozen-lockfile --filter @dtc/storefront...

FROM node:22-alpine AS build

WORKDIR /server
RUN npm install pnpm@10.11.1 -g

COPY --from=deps /server/node_modules ./node_modules
COPY --from=deps /server/apps/storefront/node_modules ./apps/storefront/node_modules

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/storefront ./apps/storefront

# NEXT_PUBLIC_* values are compiled into the bundle, so the backend URL and the
# publishable key must be present at build time, not only at run time. Pass them
# as build args from docker-compose.
ARG NEXT_PUBLIC_MEDUSA_BACKEND_URL
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_DEFAULT_REGION=in
ARG NEXT_PUBLIC_CASHFREE_MODE=production
ARG NEXT_PUBLIC_STORE_PHONE
ARG NEXT_PUBLIC_STORE_WHATSAPP
ARG NEXT_PUBLIC_STORE_WHATSAPP_LABEL
ARG NEXT_PUBLIC_STORE_EMAIL
ARG NEXT_PUBLIC_STORE_INSTAGRAM
ARG NEXT_PUBLIC_STORE_INSTAGRAM_URL
ARG NEXT_PUBLIC_STORE_GSTIN
ARG NEXT_PUBLIC_STORE_ADDRESS

ENV NEXT_PUBLIC_MEDUSA_BACKEND_URL=$NEXT_PUBLIC_MEDUSA_BACKEND_URL \
    NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY \
    NEXT_PUBLIC_BASE_URL=$NEXT_PUBLIC_BASE_URL \
    NEXT_PUBLIC_DEFAULT_REGION=$NEXT_PUBLIC_DEFAULT_REGION \
    NEXT_PUBLIC_CASHFREE_MODE=$NEXT_PUBLIC_CASHFREE_MODE \
    NEXT_PUBLIC_STORE_PHONE=$NEXT_PUBLIC_STORE_PHONE \
    NEXT_PUBLIC_STORE_WHATSAPP=$NEXT_PUBLIC_STORE_WHATSAPP \
    NEXT_PUBLIC_STORE_WHATSAPP_LABEL=$NEXT_PUBLIC_STORE_WHATSAPP_LABEL \
    NEXT_PUBLIC_STORE_EMAIL=$NEXT_PUBLIC_STORE_EMAIL \
    NEXT_PUBLIC_STORE_INSTAGRAM=$NEXT_PUBLIC_STORE_INSTAGRAM \
    NEXT_PUBLIC_STORE_INSTAGRAM_URL=$NEXT_PUBLIC_STORE_INSTAGRAM_URL \
    NEXT_PUBLIC_STORE_GSTIN=$NEXT_PUBLIC_STORE_GSTIN \
    NEXT_PUBLIC_STORE_ADDRESS=$NEXT_PUBLIC_STORE_ADDRESS \
    NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /server/apps/storefront
RUN pnpm run build

FROM node:22-alpine AS runner

WORKDIR /server
RUN npm install pnpm@10.11.1 -g

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=8000

# Only the runtime pieces.
COPY --from=build /server/node_modules ./node_modules
COPY --from=build /server/apps/storefront/node_modules ./apps/storefront/node_modules
COPY --from=build /server/apps/storefront/.next ./apps/storefront/.next
COPY --from=build /server/apps/storefront/public ./apps/storefront/public
COPY --from=build /server/apps/storefront/package.json ./apps/storefront/package.json
COPY --from=build /server/apps/storefront/next.config.js ./apps/storefront/next.config.js
COPY --from=build /server/apps/storefront/check-env-variables.js ./apps/storefront/check-env-variables.js

# The storefront reads configuration from the environment at start, so the
# image carries no secrets.
WORKDIR /server/apps/storefront

EXPOSE 8000

# `next start` serves the build; there is no compiler in this image.
CMD ["pnpm", "run", "start"]
