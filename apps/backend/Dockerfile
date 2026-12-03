# Production image for the Medusa application.
#
# `medusa build` compiles the backend and the admin into .medusa, then
# `medusa start` serves that build. It is a different command from
# `medusa develop`: no watcher, no Vite dev server, no source transpilation at
# request time.
FROM node:22-alpine AS deps

WORKDIR /server
RUN npm install pnpm@10.11.1 -g

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/backend/package.json ./apps/backend/

RUN pnpm install --frozen-lockfile --filter @dtc/backend...

FROM node:22-alpine AS build

WORKDIR /server
RUN npm install pnpm@10.11.1 -g

COPY --from=deps /server/node_modules ./node_modules
COPY --from=deps /server/apps/backend/node_modules ./apps/backend/node_modules

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/backend ./apps/backend

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /server/apps/backend
RUN pnpm run build

FROM node:22-alpine AS runner

WORKDIR /server
RUN npm install pnpm@10.11.1 -g

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=build /server/node_modules ./node_modules
COPY --from=build /server/apps/backend/node_modules ./apps/backend/node_modules
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
# The built server plus everything Medusa reads at boot: tsconfig.json for the
# config's TypeScript compile, and the app's package.json for its entry points.
COPY --from=build /server/apps/backend/.medusa ./apps/backend/.medusa
COPY --from=build /server/apps/backend/src ./apps/backend/src
COPY --from=build /server/apps/backend/tsconfig.json ./apps/backend/tsconfig.json
COPY --from=build /server/apps/backend/package.json ./apps/backend/package.json
COPY --from=build /server/apps/backend/medusa-config.ts ./apps/backend/medusa-config.ts

# The entrypoint itself. Copied from the build context, not from the built app,
# because it lives at the repository root.
COPY start-prod.sh ./start-prod.sh
RUN chmod +x ./start-prod.sh

# The local file provider writes here, and the server serves it at `/static`.
# The path is under `.medusa/server` because that is the working directory
# `medusa start` runs from, and it is what `/static` resolves against; anywhere
# else and an uploaded file is written but never served.
RUN mkdir -p /server/apps/backend/.medusa/server/static

WORKDIR /server/apps/backend

EXPOSE 9000

# start-prod.sh migrates, then serves the build.
ENTRYPOINT ["/server/start-prod.sh"]
