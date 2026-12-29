# Context Log

## 2026-12-27 — Slice 0 Bootstrap
- Initialized git repository and scaffolded Next.js (App Router, TypeScript, Tailwind CSS) modular monolith.
- Selected Prisma + PostgreSQL 16 + shadcn/ui (Radix) + PRD §1 lowercase docs (`architecture.md`, `capabilities.md`, `security.md`, `testplan.md`, `tasks.md`, `context.md`).
- Added `docker-compose.yml` (Postgres 16 + Redis 7), `.env.example`, `vitest.config.ts`, `src/lib/db.ts`, `src/app/api/health/route.ts`.

## 2026-12-27 — Slice 1 Auth & Tenant Onboarding
- Implemented built-in email/password auth (`crypto.scrypt`), HTTP-only DB sessions, strict 1-to-1 `TenantMembership` in MVP, and PostgreSQL RLS migration on `tenant_memberships` and `audit_logs`.
- Added `/onboarding`, `/login`, `/dashboard`, and `/api/auth/*` endpoints.
- Added unit tests for password hashing, auth schemas, and tenant context; added `RUN_DB_TESTS=1` PostgreSQL RLS integration test.

## 2026-12-27 — Slice 2 Business Profile, RBAC & Team
- Added `TenantInvitation` and business profile columns (`legalName`, `gstin`, `state`, `pinCode`, `logoDataUrl`, `financialYearStartMonth`) with RLS migration `202612270002_slice2_profile_invites`.
- Implemented central RBAC matrix (`rbac.ts`), Business Profile API/UI (`/settings`), and Team/Invite API/UI (`/team`, `/invite/[token]`).

## 2026-12-27 — Slice 3 Customer Management
- Added `TenantSequence`, `Customer`, `CustomerContact`, `CustomerAddress` with PostgreSQL RLS (`202612270003_slice3_customers`).
- Implemented `/api/customers/*` routes, duplicate detection warnings, PAN masking, and `/customers` + `/customers/[customerId]` UI.

## 2026-12-27 — Slice 4 Customer Import & Export
- Installed `papaparse`, `exceljs`, `bullmq`, `ioredis`; added `ImportJob` with PostgreSQL RLS.
- Implemented CSV/XLSX templates, preview/validation, BullMQ import worker (`src/workers/import-worker.ts`), error report CSV, and `/customers/import` UI.

## 2026-12-27 — Slice 5 Product Catalogue & Price Lists
- Added `ProductCategory`, `UnitOfMeasure`, `Product`, `PriceList`, `PriceListItem` with PostgreSQL RLS.
- Implemented catalogue CRUD, standard unit auto-seeding, price list management, and `/products` UI.

## 2026-12-27 — Local Postgres Port & Non-Superuser RLS Role
- Mapped Docker PostgreSQL to `5433:5432` in `docker-compose.yml` to avoid colliding with the local Windows PostgreSQL service on port `5432`.
- Added migration `202612270006_app_rls_role` creating non-superuser `opscenter_app` (`NOBYPASSRLS`) for `DATABASE_URL` while `DIRECT_URL` runs migrations as `opscenter`.
- Verified all 6 migrations apply cleanly and all 23 tests (including PostgreSQL RLS cross-tenant isolation) pass.

## 2026-12-29 — Slice 6 Pricing, Discount & Tax Engine
- Implemented `src/modules/pricing/calculator.ts` (`calculateDocumentTotals`, `determineTaxMode`) using `decimal.js` with line + document discounts and CGST/SGST vs IGST breakdown.
- Added `POST /api/pricing/calculate` enforcing `pricing:override_line` permission and active product checks.
- Added 5 unit tests in `src/modules/pricing/calculator.test.ts`.

## 2026-12-29 — Slice 7 Quotations & Branded PDF
- Installed `@react-pdf/renderer`; added `Quotation`, `QuotationItem`, `QuotationStatusHistory` with PostgreSQL RLS.
- Implemented quotation CRUD, status state machine, "Duplicate as Draft", branded PDF endpoint, and `/quotations` UI.

## 2026-12-29 — Slices 8 & 9 Order Management & State Machine
- Added `Order`, `OrderItem`, `OrderStatusHistory` with PostgreSQL RLS (`202612290002_slice8_orders`).
- Implemented idempotent quotation-to-order conversion, direct orders, controlled state machine, Order Summary PDF, and `/orders` + `/orders/[orderId]` UI.

## 2026-12-29 — Slice 10 Role-Aware Dashboard
- Implemented `dashboard.service.ts`, `GET /api/dashboard`, and role-aware `/dashboard` UI with date presets and confirmed order value metrics.
- Added 3 unit tests in `src/modules/dashboard/dashboard.test.ts`.

## 2026-12-29 — Slices 11 & 12 Activities & Payments (P1)
- Added `Activity` and `PaymentRecord` with PostgreSQL RLS (`202612290003_slice11_12_activities_payments`).
- Implemented `/activities` and `/payments` with append-only payment reversals and RBAC updates.

## 2026-12-29 — Slice 13 Pilot Readiness & Hardening
- Added `prisma/seed-demo.ts` (`pnpm run db:seed:demo`) for clearly separated `[DEMO]` workspaces.
- Added PRD §20 full-lifecycle PostgreSQL + RLS integration test (`src/modules/e2e/pilot-acceptance.integration.test.ts`).
- Completed all planned slices (Slices 0–13).
