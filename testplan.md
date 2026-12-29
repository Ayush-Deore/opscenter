# Test Plan

## Current Automated Coverage (22 Unit Tests Passing, 1 DB Integration Test Ready)
- `src/lib/utils.test.ts` — Tailwind class merge utility (1 test).
- `src/modules/auth/password.test.ts` — `scrypt` password hashing and verification (2 tests).
- `src/modules/auth/schemas.test.ts` — Registration & sign-in Zod validation (3 tests).
- `src/modules/tenants/context.test.ts` — Slug generation and UUID guard on `withTenantTx` (2 tests).
- `src/modules/tenants/profile.schemas.test.ts` — Indian GSTIN & PIN code validation (2 tests).
- `src/modules/permissions/rbac.test.ts` — RBAC permission matrix across all 5 roles (4 tests).
- `src/modules/customers/customer.schemas.test.ts` — Business name normalization, PAN masking, GSTIN/PAN validation (3 tests).
- `src/modules/imports-exports/customer-import.test.ts` — CSV (UTF-8 BOM) & XLSX parsing/building, row-level validation, duplicate code checks (3 tests).
- `src/modules/pricing/pricelist.test.ts` — Price list vs base selling price resolution (2 tests).
- `src/modules/auth/tenant-isolation.integration.test.ts` — PostgreSQL RLS cross-tenant isolation test (runs when `RUN_DB_TESTS=1` with PostgreSQL running).

## Commands
- Unit tests: `pnpm test`
- DB integration tests (with Docker Postgres running): `$env:RUN_DB_TESTS="1"; pnpm test`
- Typecheck: `pnpm exec tsc --noEmit`
- Lint: `pnpm run lint`
