# syntax=docker/dockerfile:1

# ── Build stage ───────────────────────────────────────────────────────────────
# Use the official Playwright image — it ships with Chromium, all system deps,
# and is actively patched. This eliminates the CVEs from node:22-slim.
FROM mcr.microsoft.com/playwright:v1.62.1-noble AS builder

WORKDIR /app

RUN npm install -g pnpm

# Copy workspace manifests first — cached until manifests change
COPY package.json pnpm-workspace.yaml ./
COPY packages/types/package.json ./packages/types/
COPY apps/scraper/package.json ./apps/scraper/

RUN pnpm install --frozen-lockfile --ignore-scripts

# Copy source and compile TypeScript
COPY packages/types ./packages/types
COPY apps/scraper ./apps/scraper

RUN pnpm --filter @pixgrab/scraper build

# ── Runtime stage ─────────────────────────────────────────────────────────────
# Same base image in runner — Chromium and all system deps already present,
# no apt-get needed, no CVEs from a bare slim image.
FROM mcr.microsoft.com/playwright:v1.62.1-noble AS runner

ENV NODE_ENV=production
# Playwright image ships Chromium here
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

WORKDIR /app

RUN npm install -g pnpm

COPY package.json pnpm-workspace.yaml ./
COPY packages/types/package.json ./packages/types/
COPY apps/scraper/package.json ./apps/scraper/

# Production deps only
RUN pnpm install --frozen-lockfile --ignore-scripts --prod

# Copy compiled output from builder
COPY --from=builder /app/apps/scraper/dist ./apps/scraper/dist
COPY --from=builder /app/packages/types ./packages/types

EXPOSE 3001
CMD ["node", "apps/scraper/dist/index.js"]
