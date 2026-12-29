# Security

## Implemented Controls (Slices 0–5)
1. **Tenant Isolation:**
   - Every tenant-owned table includes `tenantId` (UUID) with composite indexes.
   - `getAuthContext()` resolves `tenantId` and `role` strictly from the server-side `Session` + `TenantMembership` tables; client-supplied `tenantId` is never trusted.
   - `withTenantTx(tenantId, fn)` sets `app.current_tenant_id` locally inside PostgreSQL transactions, enforced by `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` policies across all tenant-owned tables (`tenant_memberships`, `audit_logs`, `tenant_invitations`, `tenant_sequences`, `customers`, `customer_contacts`, `customer_addresses`, `import_jobs`, `product_categories`, `units_of_measure`, `products`, `price_lists`, `price_list_items`).
   - Background import jobs (`CustomerImportJobPayload`) carry `tenantId` and execute inside `withTenantTx`.
2. **Authorization (RBAC):**
   - Deny-by-default `requirePermission(ctx, permission)` checks on every API route and server page.
   - `SALES_EXECUTIVE` is scoped to assigned customers (`assignedSalespersonId = ctx.userId`).
   - Customer PAN is masked (`ABCDE****F`) for all roles except `OWNER` and `ACCOUNTS_EXECUTIVE`.
3. **Authentication:**
   - `crypto.scrypt` with 16-byte random salt and `timingSafeEqual`.
   - Opaque 32-byte session tokens hashed with SHA-256 in DB; HTTP-only, `SameSite=Lax`, `Secure` in production.
4. **Auditability:**
   - Immutable `AuditLog` records for tenant creation, sign-in, profile updates, team invites/updates, customer CRUD, customer imports, product CRUD, and price list creation.
