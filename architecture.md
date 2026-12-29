# Architecture

## Overview
Wholesale CRM & Order Management SaaS built as a **Next.js App Router modular monolith** with TypeScript, Tailwind CSS, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL 16, and Redis 7 + BullMQ.

## Implemented Modules (`src/modules/`) — Slices 0–5
- `auth` — Built-in email/password auth (`crypto.scrypt`), HTTP-only DB session cookies (`src/modules/auth/session.ts`), workspace onboarding (`src/modules/auth/auth.service.ts`).
- `tenants` — `withTenantTx` RLS transaction helper (`src/modules/tenants/context.ts`), business profile (`src/modules/tenants/profile.service.ts`), atomic `TenantSequence` numbering (`src/modules/tenants/sequence.service.ts`).
- `memberships` — Team list, one-time invite links, direct employee creation, role/active updates (`src/modules/memberships/team.service.ts`).
- `permissions` — Central RBAC matrix (`src/modules/permissions/rbac.ts`) for `OWNER`, `SALES_MANAGER`, `SALES_EXECUTIVE`, `OPERATIONS_MANAGER`, `ACCOUNTS_EXECUTIVE`.
- `customers` — Customer CRUD, contacts, addresses, duplicate detection warnings, PAN masking (`src/modules/customers/customer.service.ts`).
- `imports-exports` — CSV (UTF-8 BOM) & XLSX parsing/generation (`spreadsheet.ts`), customer row validation (`customer-import.ts`), and BullMQ background job processor (`queue.ts`, `src/workers/import-worker.ts`).
- `products` — Product catalogue, categories, auto-seeded `UnitOfMeasure` (`src/modules/products/product.service.ts`).
- `pricing` — Named `PriceList`s and effective price resolution (`src/modules/pricing/pricelist.service.ts`).
- `audit` — Append-only `AuditLog` writer (`src/modules/audit/audit.service.ts`).

## Database & Migrations (`prisma/`)
5 versioned SQL migrations with PostgreSQL Row Level Security (RLS):
1. `202612270001_slice1_auth_tenancy_rls` — `tenants`, `users`, `tenant_memberships`, `sessions`, `audit_logs`.
2. `202612270002_slice2_profile_invites` — Business profile fields on `tenants`, `tenant_invitations`.
3. `202612270003_slice3_customers` — `tenant_sequences`, `customers`, `customer_contacts`, `customer_addresses`.
4. `202612270004_slice4_import_jobs` — `import_jobs`.
5. `202612270005_slice5_products_pricelists` — `product_categories`, `units_of_measure`, `products`, `price_lists`, `price_list_items`, `customers.priceListId`.

## Planned Modules (Slices 6–13)
- `pricing` (tax/discount engine), `quotations`, `orders`, `dashboard`, `activities`, `payments`, `platform-admin`.
