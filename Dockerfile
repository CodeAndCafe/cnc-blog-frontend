# syntax=docker/dockerfile:1

# =============================================================================
# CNC Blog Frontend — TanStack Start + Nitro Production Dockerfile
# Non-Root, Runtime-Only Env Config (/runtime-env.js), Zero Baked URLs/Secrets
# Built via GitHub Actions CI/CD -> GHCR -> Pulled by Coolify (Sop4Banh pattern)
# =============================================================================

# ---------- Stage 1: Dependencies & Production Build ----------
FROM node:24-alpine AS builder

WORKDIR /app

RUN apk add --no-cache libc6-compat

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --ignore-scripts

COPY . .
RUN yarn build

# ---------- Stage 2: Minimal Non-Root Runtime ----------
FROM node:24-alpine AS runner

ARG CNC_RELEASE_TAG=local

LABEL org.opencontainers.image.title="cnc-blog-frontend" \
      org.opencontainers.image.description="CNC Blog Web Frontend (TanStack Start + Nitro, Runtime Env Config)" \
      org.opencontainers.image.source="https://github.com/CodeAndCafe/cnc-blog-frontend" \
      org.opencontainers.image.version="${CNC_RELEASE_TAG}"

WORKDIR /app

RUN apk add --no-cache libc6-compat curl \
    && addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 --ingroup nodejs nodejs

COPY --from=builder --chown=nodejs:nodejs /app/.output ./.output
COPY --from=builder --chown=nodejs:nodejs /app/public ./public

# Only non-secret runtime mechanics; PORT, HOSTNAME, NEXT_PUBLIC_API_URL, NEXT_PUBLIC_APP_URL
# MUST be supplied via container environment variables at runtime.
ENV NODE_ENV=production \
    CNC_RELEASE_TAG="${CNC_RELEASE_TAG}"

USER nodejs

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=6 \
    CMD sh -c 'curl -fsS "http://127.0.0.1:${PORT:?PORT must be set}/api/health" >/dev/null || exit 1'

ENTRYPOINT ["sh", "-c", "export HOST=\"${HOST:-${HOSTNAME:-0.0.0.0}}\"; exec node .output/server/index.mjs"]
