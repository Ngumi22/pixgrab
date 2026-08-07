# syntax=docker/dockerfile:1


FROM mcr.microsoft.com/playwright:v1.62.1-noble AS builder

WORKDIR /app

RUN npm install -g pnpm


COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/types/package.json ./packages/types/
COPY apps/scraper/package.json ./apps/scraper/

RUN pnpm install --frozen-lockfile --ignore-scripts


COPY packages/types ./packages/types
COPY apps/scraper ./apps/scraper

RUN pnpm --filter @pixgrab/scraper build


FROM mcr.microsoft.com/playwright:v1.62.1-noble AS runner

ENV NODE_ENV=production

ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

WORKDIR /app

RUN npm install -g pnpm


COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/types/package.json ./packages/types/
COPY apps/scraper/package.json ./apps/scraper/


RUN pnpm install --frozen-lockfile --ignore-scripts --prod


COPY --from=builder /app/apps/scraper/dist ./apps/scraper/dist
COPY --from=builder /app/packages/types ./packages/types

EXPOSE 3001
CMD ["node", "apps/scraper/dist/index.js"]