# =============================================================================
# Backend image — NestJS on Fastify.
#
# Three stages: the dependencies, the build, and a slim runtime image that only
# holds the production dependencies and the compiled code.
# =============================================================================

ARG NODE_VERSION=24

# --- Dependencies --- #
FROM node:${NODE_VERSION}-trixie-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- Build --- #
FROM deps AS build
COPY . .
RUN npm run build && npm prune --omit=dev

# --- Runtime --- #
FROM node:${NODE_VERSION}-trixie-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
EXPOSE 3000
# The slim image has no curl: Node's fetch does the job.
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
	CMD node -e "fetch('http://127.0.0.1:' + (process.env.BACKEND_PORT ?? 3000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "dist/main.js"]
