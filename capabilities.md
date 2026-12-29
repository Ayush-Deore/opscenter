# Capabilities

Track implemented, verified capabilities per slice.

## Slice 0 — Repository Bootstrap & Engineering Foundation (In Progress)
- Next.js App Router + TypeScript + Tailwind CSS v4 scaffolded.
- Docker Compose configured for PostgreSQL 16 and Redis 7.
- Prisma ORM configured (`prisma/schema.prisma`, `src/lib/db.ts`).
- Vitest configured for unit/integration tests.
- Healthcheck endpoint (`GET /api/health`) verifying database connectivity.

## Slice 1 — Auth, Tenant Onboarding & Tenant Isolation
- Prisma schema + SQL migration (`202612270001_slice1_auth_tenancy_rls`) with `Tenant`, `User`, `TenantMembership` (1-to-1 in MVP), `Session`, `AuditLog`, and PostgreSQL RLS policies.
- Built-in scrypt password hashing (`src/modules/auth/password.ts`).
- Server-side opaque session cookies (`src/modules/auth/session.ts`) resolving `tenantId` strictly from DB.
- `withTenantTx` helper setting `app.current_tenant_id` for RLS (`src/modules/tenants/context.ts`).
- Auth & onboarding API routes (`/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) and UI (`/onboarding`, `/login`, `/dashboard`).

## Slice 2 — Business Profile, RBAC & Team Management
- Central RBAC permission matrix (`src/modules/permissions/rbac.ts`) for `OWNER`, `SALES_MANAGER`, `SALES_EXECUTIVE`, `OPERATIONS_MANAGER`, `ACCOUNTS_EXECUTIVE`, with `SALES_EXECUTIVE` scoped to assigned records.
- Business Profile settings (`GET/PATCH /api/tenant/profile`, `/settings`) with India-first defaults (`INR`, `Asia/Kolkata`, optional GSTIN, PIN code, configurable FY start month, validated logo data URL).
- Team Management (`GET/POST /api/team`, `PATCH /api/team/[memberId]`, `POST /api/team/accept-invite`, `/team`, `/invite/[token]`) supporting both one-time invite links and direct employee creation.

## Slice 3 — Customer Management (CRM Core & 360 Profile)
- `TenantSequence`, `Customer`, `CustomerContact`, `CustomerAddress` models and RLS migration (`202612270003_slice3_customers`).
- Auto-generated tenant-scoped customer codes (`CUST-0001`) with optional manual override.
- Fixed 5 default customer types (`RETAILER`, `DEALER`, `DISTRIBUTOR`, `RESELLER`, `BUSINESS_OTHER`) in MVP.
- Optional PAN validation and role-based masking (`OWNER` & `ACCOUNTS_EXECUTIVE` unmasked; masked for others).
- Duplicate detection warnings (GSTIN, phone, normalized business name) without auto-merging.
- `/customers` list/search/filter/create UI and `/customers/[customerId]` 360 profile with Contacts & Addresses management.

## Slice 4 — Customer CSV/XLSX Import & Export
- `ImportJob` model + RLS migration (`202612270004_slice4_import_jobs`).
- CSV (UTF-8 BOM) and XLSX template download, preview/validation, and permission-scoped export (`/api/customers/import/template`, `/api/customers/import`, `/api/customers/export`).
- BullMQ background worker (`src/workers/import-worker.ts`, `src/modules/imports-exports/queue.ts`) carrying `tenantId` + `actorUserId`, supporting all-or-nothing by default or `skipInvalidRows` + downloadable row error CSV (`/api/customers/import/[jobId]/errors`).
- `/customers/import` UI and Import/Export buttons on `/customers`.

## Slice 5 — Product Catalogue & Price Lists
- `ProductCategory`, `UnitOfMeasure`, `Product`, `PriceList`, `PriceListItem` models + RLS migration (`202612270005_slice5_products_pricelists`).
- Auto-seeding of standard wholesale units (`Piece`, `Box`, `Carton`, `Packet`, `Kilogram`, `Gram`, `Litre`, `Metre`, `Dozen`) per tenant.
- Tenant-scoped SKU uniqueness, active/inactive status, named `PriceList`s, and effective price resolution (`PriceList` item > `baseSellingPrice`).
- `/products` UI with Catalogue & Price Lists tabs and `/api/products*` + `/api/price-lists*` endpoints.

## Slice 6 — Centralized Pricing, Discount & Tax Engine
- `decimal.js` calculation engine (`src/modules/pricing/calculator.ts`) with `ROUND_HALF_UP` 2-decimal precision.
- Supports line-level discounts (`PERCENT` / `FIXED`) before tax and proportional document-level discount allocation across lines.
- GST mode resolution: `INTRA_STATE` (50/50 CGST + SGST with odd-paise preservation) vs `INTER_STATE` (IGST) based on seller vs buyer state.
- Server-side pricing preview endpoint (`POST /api/pricing/calculate`) enforcing `pricing:override_line` (`OWNER` & `SALES_MANAGER` only).

## Slice 7 — Quotations & Branded PDF Generation
- `Quotation`, `QuotationItem`, `QuotationStatusHistory` models + RLS migration (`202612290001_slice7_quotations`).
- Fixed `QTN-0001` sequential numbering via `TenantSequence`.
- Server-authoritative calculation, address/product snapshots, locked commercial snapshot once `SENT`, and "Duplicate as Draft" revision workflow.
- Branded Quotation PDF via `@react-pdf/renderer` (`GET /api/quotations/[quotationId]/pdf`), strictly excluding `internalNotes`.
- `/quotations` and `/quotations/[quotationId]` UI.

## Slices 8 & 9 — Order Management, Quotation Conversion & Order Summary PDF
- `Order`, `OrderItem`, `OrderStatusHistory` models + RLS migration (`202612290002_slice8_orders`).
- Idempotent one-to-one conversion of `ACCEPTED` quotations into `SUBMITTED` orders (`POST /api/quotations/[quotationId]/convert`) enforced by `@unique` `sourceQuotationId`.
- Direct order creation (`POST /api/orders`) and order duplication (`POST /api/orders/[orderId]/duplicate`).
- Controlled server-side order state machine (`DRAFT` → `SUBMITTED` → `CONFIRMED` → `PROCESSING` → `READY_FOR_DISPATCH` → `DISPATCHED` → `DELIVERED`, plus `CANCELLED` requiring `orders:cancel_confirmed` and reason after confirmation).
- Printable Order Summary PDF (`GET /api/orders/[orderId]/pdf`) explicitly labeled `(Not a Tax Invoice)`.

## Slice 10 — Role-Aware Dashboard & Core Reports
- `src/modules/dashboard/dashboard.service.ts` calculating real persisted metrics with tenant & role scoping (`SALES_EXECUTIVE` restricted to assigned records).
- Confirmed Order Value sums `CONFIRMED`+ orders only, clearly labeled as not recognized revenue.
- Date-range presets (`7d`, `30d`, `This Month`, `Custom`) and `GET /api/dashboard` endpoint.

## Slices 11 & 12 — Activities & Follow-Ups + Lightweight Payment Tracking (P1)
- `Activity` and `PaymentRecord` models + RLS migration (`202612290003_slice11_12_activities_payments`).
- Activities & follow-ups (`/activities`, `/api/activities*`) with overdue highlighting, priority, and `Customer.lastActivityAt` tracking.
- Append-only payment recording (`/payments`, `/api/payments*`) for `OWNER` and `ACCOUNTS_EXECUTIVE`, supporting partial payments, external invoice refs, and audited reversal entries (`POST /api/payments/[paymentId]/reverse`).

## Slice 13 — Pilot Readiness & Hardening
- Separated `[DEMO]` workspace seed script (`pnpm run db:seed:demo` via `prisma/seed-demo.ts`).
- Full PRD §20 end-to-end PostgreSQL + RLS acceptance test (`src/modules/e2e/pilot-acceptance.integration.test.ts`).
