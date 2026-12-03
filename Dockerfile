# The Medusa application and the storefront share this image.
#
# docker-compose.yml builds it once and both services run from it, with the
# storefront overriding the entrypoint. Node 22 is the floor Medusa requires.
FROM node:22-alpine

WORKDIR /server

# Pin the package manager to the version in package.json, so the lockfile this
# image installs is the same one developers use.
RUN npm install pnpm@10.11.1 -g

# Copy only the workspace manifests first. This layer is cached until a
# dependency changes, which keeps routine rebuilds fast.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .npmrc ./
COPY apps/backend/package.json ./apps/backend/
COPY apps/storefront/package.json ./apps/storefront/

RUN pnpm install --frozen-lockfile

COPY . .

EXPOSE 9000 5173 8000

# start.sh must have LF line endings or the container fails with
# "exec: ./start.sh: not found". .gitattributes enforces that.
ENTRYPOINT ["./start.sh"]
