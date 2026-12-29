# Wholesale CRM & Order Management SaaS — Implementation Plan

**Source PRD:** [Wholesale_CRM_PRD_Antigravity.md](file:///c:/AyushDD/code/layersdeep/opscenter/Wholesale_CRM_PRD_Antigravity.md)  
**Status:** Draft for review (no application code written yet, per PRD §1)  
**Date:** 2026-12-27

---

## 1. Repository & Stack Assessment

### Current Workspace State
- **Directory:** `c:\AyushDD\code\layersdeep\opscenter`
- **Existing files:** Only `Wholesale_CRM_PRD_Antigravity.md` (greenfield repository; `.git` is not yet initialized).
- **Available local runtimes:**
  - Node.js `v24.13.0`
  - pnpm `10.28.0`
  - Python `3.14.2`
  - Docker `29.1.3` (PostgreSQL `psql` CLI is not installed natively, so local PostgreSQL and Redis should run via Docker Compose).

### Recommended Stack (Modular Monolith)
Aligned with PRD §15 and optimized for fast vertical-slice delivery:

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Single modular monolith for UI + BFF/API route handlers & server actions; avoids premature split unless a separate NestJS API is explicitly preferred. |
| Styling & UI | **Tailwind CSS + shadcn/ui (Radix)** | Accessible, keyboard-friendly B2B UI components. |
| Database | **PostgreSQL 16 (Docker for local dev)** | Shared database, shared schema with `tenant_id` + RLS. |
| ORM & Migrations | **Prisma** (or Drizzle ORM) | Strong TypeScript types, declarative schema, reproducible SQL migrations. |
| Auth & Sessions | **Server-side HTTP-only sessions** (e.g., Auth.js / Lucia pattern or custom Argon2 + DB session) | Supports explicit `activeTenantId` resolution, role checks, and easy session invalidation. |
| Validation | **Zod** | Shared schemas across API boundary and forms. |
| Arithmetic | **decimal.js** | Exact decimal math for pricing, discounts, taxes, and rounding (no JS `number` floats for money). |
| PDF Generation | **Playwright / Puppeteer HTML-to-PDF or `@react-pdf/renderer`** | Clean branded quotation and order summary PDFs from immutable snapshots. |
| Import/Export | **PapaParse (CSV) + ExcelJS / SheetJS (XLSX)** | Template generation, preview, row-level validation, and error report downloads. |
| Testing | **Vitest (unit/integration) + Playwright (E2E)** | Real PostgreSQL test DB for tenant-isolation and transactional tests. |

---

## 2. Proposed Architecture & Module Boundaries

All domain logic lives in `src/modules/<module>/` separated from HTTP/UI layers:

- `auth` — Sign-in, sign-up, password reset, session management, active tenant resolution.
- `tenants` — Workspace creation, business profile, settings, document numbering sequences (`TenantSequence`).
- `memberships` — User-to-tenant memberships, employee invitations, activation/deactivation.
- `permissions` — Central RBAC permission matrix, server-side `requirePermission()` guards.
- `customers` — Customer CRUD, contacts, addresses, tags, 360 profile, duplicate detection.
- `products` — Product catalogue, categories, units of measure (`UnitOfMeasure`).
- `pricing` — Price lists, price list items, customer price overrides, quantity tiers (if enabled), centralized decimal pricing & tax calculation engine.
- `quotations` — Quotation lifecycle, server-side totals, immutable snapshots, PDF generation, idempotent conversion to order.
- `orders` — Direct orders, order state machine, `OrderStatusHistory`, cancellation controls, order summary PDF.
- `activities` — Customer interactions & follow-ups (P1).
- `payments` — Lightweight payment recording (P1 / discovery-dependent).
- `imports-exports` — Async/validated CSV & XLSX import pipelines and permission-scoped exports.
- `dashboard` — Role-aware aggregations and date-range metrics from persisted data.
- `audit` — Append-only `AuditLog` writer and query service.
- `platform-admin` — Minimal tenant lifecycle & operational visibility without default access to tenant commercial data.

---

## 3. Proposed Database Entities & Relationships

All tenant-owned tables include `tenant_id` (UUID) and `created_at` / `updated_at`:

- **Tenancy & Auth:** `Tenant`, `User`, `TenantMembership` (supports future multi-tenant membership), `Role` / `Permission` (enum/table-backed), `Branch` (schema provision), `TenantSequence` (per-tenant atomic numbering for customers, quotations, orders).
- **CRM:** `Customer` (unique `(tenant_id, customer_code)`), `CustomerContact`, `CustomerAddress` (billing/shipping defaults), `CustomerTag`, `CustomerTagAssignment`.
- **Catalogue & Pricing:** `ProductCategory`, `UnitOfMeasure`, `Product` (unique `(tenant_id, sku)`), `PriceList`, `PriceListItem`, `CustomerPriceOverride`.
- **Quotations:** `Quotation` (unique `(tenant_id, quotation_number)`), `QuotationItem` (immutable snapshot of SKU, name, unit, tax rate, unit price, discounts, totals), `QuotationStatusHistory`.
- **Orders:** `Order` (unique `(tenant_id, order_number)`, optional `source_quotation_id` unique when non-null to prevent duplicate conversion), `OrderItem` (snapshot), `OrderStatusHistory`.
- **Operations & Governance:** `Activity`, `Attachment`, `AuditLog`, `ImportJob` (tracks import initiator, status, row errors).

---

## 4. Tenant-Isolation Strategy

1. **Database Schema:** Shared PostgreSQL DB with `tenant_id` on every tenant-owned table and composite foreign keys/indexes (`(tenant_id, id)`).
2. **Session-Derived Context:** `tenant_id` is resolved strictly on the server from the authenticated session + `TenantMembership` record—never trusted from request body, query params, or headers.
3. **Data-Access Enforcement:** Central tenant-scoped DB helper/middleware sets PostgreSQL session variable (`SET LOCAL app.current_tenant_id = ...`) inside transactions.
4. **PostgreSQL Row Level Security (RLS):** Enabled on all tenant-owned tables using a non-superuser application role so queries cannot accidentally leak across tenants.
5. **Storage & Jobs:** Uploaded files, logos, and generated PDFs are stored under tenant-prefixed paths and served only through authorized, tenant-checked endpoints.
6. **Automated Verification:** Cross-tenant integration tests for every resource (read, update, delete, export, PDF download).

---

## 5. Authentication & Authorization Approach

- **Authentication:** Secure password hashing (Argon2id), HTTP-only `Secure` `SameSite=Lax` session cookies, configurable session expiry, rate-limited auth endpoints, and token-based password reset.
- **Authorization (RBAC):**
  - Initial roles: `OWNER`, `SALES_MANAGER`, `SALES_EXECUTIVE`, `OPERATIONS_MANAGER`, `ACCOUNTS_EXECUTIVE`.
  - **Deny-by-default:** Every API handler/server action calls `requirePermission(ctx, 'resource:action')`.
  - **Row-level ownership rules:** `SALES_EXECUTIVE` scope can be restricted to assigned customers/quotations/orders where required.
  - **Audit logging:** Sensitive actions (role changes, price overrides, order confirmations/cancellations, exports, imports) write immutable `AuditLog` entries with actor, tenant, entity, timestamp, and request correlation ID.

---

## 6. Implementation Plan (Divided into Vertical Slices)

Each slice delivers a runnable, tested, end-to-end increment (DB migration + domain logic + API + UI + tests).

### Slice 0 — Repository Bootstrap & Engineering Foundation *(Milestone 0)*
- **Goal:** Initialize git, Next.js + TypeScript + Tailwind + shadcn/ui, Docker Compose (PostgreSQL + Redis), ORM, test runner (Vitest + Playwright), linting, and project docs (`ARCHITECTURE.md`, `DATA_MODEL.md`, `OPEN_QUESTIONS.md`, `CHANGELOG.md`, `context.md`).
- **Exit Criteria:** App boots locally, healthcheck endpoint connects to PostgreSQL, CI/test commands pass.

### Slice 1 — Auth, Tenant Onboarding & Tenant Isolation *(Milestone 1)*
- **Goal:** Sign-up, sign-in, sign-out, password reset flow, workspace creation (first user becomes `OWNER`), server-side session & `tenant_id` resolution, RLS policies, and `AuditLog` foundation.
- **Exit Criteria:** Two test tenants can sign up independently; automated cross-tenant isolation tests prove Tenant A cannot read/modify Tenant B data.

### Slice 2 — Business Profile, RBAC & Team Management *(Milestone 1 + §5.8)*
- **Goal:** Business profile settings (legal/display name, GSTIN validation, address, currency, timezone, logo, FY start), central RBAC permission matrix, employee invite/create, role assignment, and activate/deactivate access.
- **Exit Criteria:** Permission matrix is enforced server-side and tested for all 5 roles; unauthorized roles are blocked from settings and team management.

### Slice 3 — Customer Management (CRM Core & 360 Profile) *(Milestone 2)*
- **Goal:** Configurable customer types, customer CRUD, tenant-scoped `customer_code`, multiple contacts and billing/shipping addresses, salesperson assignment, tags, search/filters/pagination, duplicate detection warnings (GSTIN, phone, normalized name), and Customer 360 profile tabs.
- **Exit Criteria:** Users can manage customers with multiple contacts/addresses; duplicate warnings trigger without auto-merging; cross-tenant tests pass.

### Slice 4 — Customer CSV/XLSX Import & Export *(Milestone 2 + §12)*
- **Goal:** Downloadable CSV/XLSX templates, file validation, column mapping/preview, row-level validation & duplicate warnings, downloadable error report, `ImportJob` audit, and permission-scoped filtered export.
- **Exit Criteria:** Invalid rows are reported cleanly without silent partial corruption; exported files respect tenant and role permissions.

### Slice 5 — Product Catalogue & Price Lists *(Milestone 3)*
- **Goal:** Product CRUD, tenant-scoped SKU uniqueness, configurable `ProductCategory` and `UnitOfMeasure`, active/inactive status, named `PriceList` & `PriceListItem`, customer price list assignment, customer-specific price overrides, and product CSV/XLSX import/export.
- **Exit Criteria:** Inactive products cannot be added to new documents; effective price resolves cleanly (override > price list > base price).

### Slice 6 — Centralized Pricing, Discount & Tax Engine *(Milestone 3 + §10)*
- **Goal:** Pure, tested `decimal.js` calculation module handling line quantities, line discounts (% or fixed), taxable amount, configurable tax rates (CGST+SGST / IGST readiness), rounding rules, and price-override audit events.
- **Exit Criteria:** 100% unit test coverage on edge cases (zero/fractional qty, rounding, tax splits, negative value rejection); server never trusts client totals.

### Slice 7 — Quotations & Branded PDF Generation *(Milestone 4)*
- **Goal:** Quotation CRUD, configurable `TenantSequence` numbering, keyboard-friendly line-item entry, server-side calculation & snapshot persistence, status lifecycle (`Draft`, `Sent`, `Accepted`, `Rejected`, `Expired`, `Cancelled`), internal vs customer-visible notes, and branded PDF generation.
- **Exit Criteria:** Generated PDF matches persisted snapshot; internal notes never appear on PDF; issued quotations remain immutable if catalogue prices change.

### Slice 8 — Quotation-to-Order Conversion & Direct Orders *(Milestone 4 & 5)*
- **Goal:** Transactional, idempotent conversion of `Accepted` quotation into `Order` (preserving line-item and address snapshots; preventing duplicate conversion), plus direct order creation and order duplication.
- **Exit Criteria:** Repeated conversion requests cannot create duplicate orders; orders retain snapshots even if products/customers are later archived.

### Slice 9 — Order Lifecycle State Machine & Order Summary PDF *(Milestone 5)*
- **Goal:** Controlled server-side order state machine (`Draft` → `Submitted` → `Confirmed` → `Processing` → `Ready for Dispatch` → `Dispatched` → `Delivered`, plus `Cancelled` with role & reason rules), `OrderStatusHistory`, search/filters, and printable order summary PDF (explicitly not labeled as a tax invoice).
- **Exit Criteria:** Disallowed transitions are rejected on the server; every transition logs actor, timestamp, old/new status, and reason.

### Slice 10 — Role-Aware Dashboard & Core Reports *(Milestone 6)*
- **Goal:** Owner, Sales Manager, and Sales Executive dashboards with working date-range filters, tenant currency formatting, real persisted metrics (orders, order value, status breakdown, conversion rate, top customers), and empty states.
- **Exit Criteria:** Zero fabricated metrics; metrics strictly obey tenant and role scoping.

### Slice 11 — Activities & Follow-Ups *(P1 — §5.7)*
- **Goal:** Log calls, meetings, visits, emails, notes, and follow-ups against customers; due dates, priority, completion/cancellation, customer timeline integration, and overdue follow-ups on dashboard.
- **Exit Criteria:** Sales teams can track and filter follow-ups by owner, due date, and status.

### Slice 12 — Lightweight Payment Tracking *(P1 / Discovery-Dependent — §5.9)*
- **Goal:** Record payments (amount, date, method, reference, notes, partial payments) against orders/external invoice refs with audit history, clearly labeled as recorded payments (not an authoritative accounting ledger).
- **Exit Criteria:** Authorized corrections are audited; UI clearly states balance scope.

### Slice 13 — Pilot Readiness & Hardening *(Milestone 7)*
- **Goal:** Clearly separated seed/demo tenant generator, backup/restore verification script, security & RLS audit, performance indexing review, deployment checklist, and E2E regression suite for the PRD §20 acceptance scenario.
- **Exit Criteria:** Full PRD §20 end-to-end scenario passes automatically.

---

## 7. Test Plan Summary

Aligned with PRD §16:
- **Unit Tests:** Decimal pricing/tax engine, order state machine transitions, quotation status rules, duplicate detection normalization, GSTIN/input validators.
- **Integration Tests (Real PostgreSQL):** Tenant isolation (reads, writes, deletes, exports, PDF access) across 2+ tenants; RBAC permission matrix across all 5 roles; transactional idempotency of quotation-to-order conversion; tenant-scoped unique constraints.
- **E2E Tests (Playwright):** Full §20 pilot acceptance journey (sign-up → profile → invite → customer → product/price list → quotation → PDF → convert to order → dispatch/deliver → dashboard verification → cross-tenant isolation check).

---

## 8. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Cross-tenant data leak | Server-only tenant resolution + PostgreSQL RLS + automated cross-tenant test suite in every slice. |
| Scope creep into full ERP/accounting | Strict adherence to PRD §3.3 non-goals; keep orders distinct from tax invoices. |
| Floating-point rounding errors | Mandatory `decimal.js` + DB `NUMERIC(14,4)` / `NUMERIC(14,2)` + centralized rounding tests. |
| Duplicate orders on double-click/retry | DB unique constraint on `Order.source_quotation_id` + DB transaction row locking. |
| Historical document mutation | Immutable line-item and address snapshots on issued quotations and orders. |

---

## 9. Next Step

Review this plan and the open questions in [OPEN_QUESTIONS.md](file:///c:/AyushDD/code/layersdeep/opscenter/OPEN_QUESTIONS.md). Once approved, we will begin **Slice 0**.
