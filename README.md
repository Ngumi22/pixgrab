# PixGrab Monorepo

Image extractor, converter, and bulk downloader.

```
apps/
  web/       Next.js 16 + React 19 → Vercel
  scraper/   Express 5 + Playwright → Railway (Docker)
packages/
  types/     Shared TypeScript types (consumed by both apps)
```

---

## Local setup

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. Install Playwright's Chromium browser (scraper service, local dev only)
pnpm --filter @pixgrab/scraper exec playwright install --with-deps chromium

# 3. Copy and fill in environment variables
cp .env.example .env

# 4. Run database migrations (creates the Collection table)
pnpm db:migrate

# 5. Start everything
pnpm dev
# web  → http://localhost:3000
# scraper → http://localhost:3001
```

---

## Environment variables

All vars live in a single `.env` at the repo root.
Copy `.env.example` → `.env` and fill in every value.

### Prisma Postgres
Get both connection strings from prisma.io/data → your project → Connection strings:

| Var | Which string | Purpose |
|---|---|---|
| `DATABASE_URL` | Pooled | App runtime (PgBouncer) |
| `DIRECT_URL` | Direct | Migrations only — avoids P1001 |

### Cloudflare R2
1. Cloudflare Dashboard → R2 → Create bucket (name: `pixgrab-zips`)
2. R2 → Manage R2 API Tokens → Create Token (Object Read & Write on your bucket)
3. Copy Account ID, Access Key ID, Secret Access Key from the token screen

| Var | Value |
|---|---|
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY` | R2 token Access Key ID |
| `R2_SECRET_KEY` | R2 token Secret Access Key |
| `R2_BUCKET` | `pixgrab-zips` |
| `R2_PUBLIC_URL` | Optional — enables permanent download links. Get from: bucket → Settings → Public access → R2.dev subdomain |

### Scraper service
| Var | Value |
|---|---|
| `SCRAPER_SERVICE_URL` | Railway URL after first deploy |
| `SCRAPER_SERVICE_SECRET` | `openssl rand -hex 32` — same value in both Railway and Vercel |

---

## Deployment

### Deploy apps/scraper to Railway

1. Push this repo to GitHub
2. railway.app → New Project → Deploy from GitHub repo
3. Settings → Source → Root Directory: leave blank (Railway finds the Dockerfile)
4. Variables → add `SCRAPER_SERVICE_SECRET`
5. Copy the generated public URL → use as `SCRAPER_SERVICE_URL` in Vercel

### Deploy apps/web to Vercel

1. vercel.com → New Project → Import from GitHub
2. Framework: Next.js
3. Root Directory: `apps/web`
4. Add all environment variables from `.env.example`
5. Deploy

---

## Commands

```bash
# Development
pnpm dev                               # start all apps in parallel

# Building
pnpm build                             # build all (types → web + scraper)
pnpm typecheck                         # typecheck all packages

# Database
pnpm db:migrate                        # run pending migrations (prod + first setup)
pnpm db:migrate:dev                    # create + run new migration (after schema change)
pnpm db:studio                         # open Prisma Studio GUI

# Per-package
pnpm --filter @pixgrab/web <script>
pnpm --filter @pixgrab/scraper <script>
```

---

## Notes

- `generated/prisma/client.ts` is a committed stub that lets `tsc --noEmit` pass
  before `prisma generate` has run. The real client overwrites it at build time
  via the `postinstall` and `build` scripts in `apps/web`.
- Rate limiting in `apps/web/lib/rateLimit.ts` uses an in-memory Map — fine for
  a single Vercel instance. Swap for Upstash Redis when scaling to multiple instances.
- The scraper service runs one Chromium per request. For high concurrency,
  add a BullMQ job queue in front of it (see architecture notes).
