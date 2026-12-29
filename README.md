# Wholesale CRM & Order Management SaaS (Opscenter)

Multi-tenant B2B Wholesale CRM built with Next.js (App Router), TypeScript, Tailwind CSS, Prisma 7, PostgreSQL 16, and Redis 7 + BullMQ.

**Current progress:** All 14 slices (Slices 0–13) implemented and verified. See [tasks.md](tasks.md) and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

## Prerequisites
- **Node.js** 20+ (tested on v24.13.0)
- **pnpm** 10+
- **Docker Desktop** (for PostgreSQL 16 and Redis 7)

## Getting Started

1. **Configure environment variables**
   Ensure `.env` exists (copied from `.env.example`):
   ```powershell
   Copy-Item .env.example .env
   ```

2. **Start PostgreSQL and Redis**
   Start Docker Desktop, then run:
   ```powershell
   docker compose up -d postgres redis
   ```

3. **Install dependencies and generate Prisma Client**
   ```powershell
   pnpm install
   pnpm exec prisma generate
   ```

4. **Apply database migrations (includes PostgreSQL RLS policies)**
   ```powershell
   pnpm exec prisma migrate deploy
   ```

5. **Start the Next.js development server**
   ```powershell
   pnpm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
   - Healthcheck: `GET /api/health`
   - Create your first workspace: `/onboarding`
   - Sign in: `/login`

6. **Start the BullMQ import worker (required for CSV/XLSX customer imports)**
   In a separate terminal:
   ```powershell
   pnpm exec tsx src/workers/import-worker.ts
   ```

## Verification Commands
```powershell
pnpm test
pnpm exec tsc --noEmit
pnpm run lint
```

To run PostgreSQL RLS integration tests against your running Docker database:
```powershell
$env:RUN_DB_TESTS="1"; pnpm test
```
