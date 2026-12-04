# syntax=docker/dockerfile:1
# Targets: dev (nodemon + tsx, used by compose.yaml) and prod (default, used by Render).

FROM node:24-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./

# ---- dev: all deps, source bind-mounted by compose, hot reload (nodemon is global, dev image only) ----
FROM base AS dev
ENV NODE_ENV=development
RUN npm ci && npm install -g nodemon
COPY . .
EXPOSE 3000
# Polling (--legacy-watch): bind mounts from Windows/macOS do not deliver file events to the container.
CMD ["nodemon", "--legacy-watch", "--watch", "src", "--ext", "ts", "--exec", "tsx src/index.ts"]

# ---- build: compile TypeScript ----
FROM base AS build
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- prod deps only ----
FROM base AS prod-deps
RUN npm ci --omit=dev && npm cache clean --force

# ---- prod: small final image, non-root ----
FROM node:24-alpine AS prod
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
# Render injects PORT; the app falls back to 3000.
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/healthz" || exit 1
# node (not npm) as PID 1 so SIGTERM reaches the app for graceful shutdown.
CMD ["node", "dist/index.js"]
