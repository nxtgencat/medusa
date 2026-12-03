# Production image for the storefront.
#
# Two stages: `next build` needs the whole toolchain, while the running server
# needs only the built output and the runtime dependencies.
#
# The image carries NO configuration. Every value is read from the environment
# when the container starts, which means one image works for staging and
# production, and changing a domain or a key never needs a rebuild.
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

# The backend URL is compiled into the browser bundle, so it is a build
# argument. It is knowable before the first deploy, unlike the publishable key,
# which is fetched at run time and needs no build step.
ARG NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_MEDUSA_BACKEND_URL=$NEXT_PUBLIC_MEDUSA_BACKEND_URL

WORKDIR /server/apps/storefront
RUN pnpm run build

FROM node:22-alpine AS runner

WORKDIR /server
RUN npm install pnpm@10.11.1 -g

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=8000

COPY --from=build /server/node_modules ./node_modules
COPY --from=build /server/apps/storefront/node_modules ./apps/storefront/node_modules
COPY --from=build /server/apps/storefront/.next ./apps/storefront/.next
COPY --from=build /server/apps/storefront/public ./apps/storefront/public
COPY --from=build /server/apps/storefront/package.json ./apps/storefront/package.json
COPY --from=build /server/apps/storefront/next.config.js ./apps/storefront/next.config.js
COPY --from=build /server/apps/storefront/check-env-variables.js ./apps/storefront/check-env-variables.js

WORKDIR /server/apps/storefront

EXPOSE 8000

CMD ["pnpm", "run", "start"]
