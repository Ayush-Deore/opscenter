import { TenantRole } from "@prisma/client";
import type { AuthContext } from "@/modules/auth/session";

export const PERMISSIONS = [
  "tenant:read",
  "tenant:update",
  "team:read",
  "team:manage",
  "customers:read",
  "customers:read_all",
  "customers:create",
  "customers:update",
  "customers:archive",
  "customers:import",
  "customers:export",
  "products:read",
  "products:manage",
  "products:import",
  "products:export",
  "pricing:read",
  "pricing:manage",
  "pricing:override_line",
  "quotations:read",
  "quotations:create",
  "quotations:update",
  "quotations:issue",
  "quotations:convert",
  "orders:read",
  "orders:create",
  "orders:confirm",
  "orders:process",
  "orders:cancel_confirmed",
  "activities:read",
  "activities:manage",
  "payments:read",
  "payments:record",
  "dashboard:read",
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<TenantRole, ReadonlySet<Permission>> = {
  OWNER: new Set(PERMISSIONS),
  SALES_MANAGER: new Set<Permission>([
    "tenant:read",
    "team:read",
    "customers:read",
    "customers:read_all",
    "customers:create",
    "customers:update",
    "customers:archive",
    "customers:import",
    "customers:export",
    "products:read",
    "products:manage",
    "products:export",
    "pricing:read",
    "pricing:manage",
    "pricing:override_line",
    "quotations:read",
    "quotations:create",
    "quotations:update",
    "quotations:issue",
    "quotations:convert",
    "orders:read",
    "orders:create",
    "orders:confirm",
    "orders:cancel_confirmed",
    "activities:read",
    "activities:manage",
    "dashboard:read",
  ]),
  SALES_EXECUTIVE: new Set<Permission>([
    "tenant:read",
    "customers:read",
    "customers:create",
    "customers:update",
    "products:read",
    "pricing:read",
    "quotations:read",
    "quotations:create",
    "quotations:update",
    "quotations:issue",
    "quotations:convert",
    "orders:read",
    "orders:create",
    "activities:read",
    "activities:manage",
    "dashboard:read",
  ]),
  OPERATIONS_MANAGER: new Set<Permission>([
    "tenant:read",
    "customers:read",
    "customers:read_all",
    "products:read",
    "products:manage",
    "pricing:read",
    "quotations:read",
    "orders:read",
    "orders:confirm",
    "orders:process",
    "orders:cancel_confirmed",
    "activities:read",
    "dashboard:read",
  ]),
  ACCOUNTS_EXECUTIVE: new Set<Permission>([
    "tenant:read",
    "customers:read",
    "customers:read_all",
    "customers:export",
    "products:read",
    "pricing:read",
    "quotations:read",
    "orders:read",
    "activities:read",
    "payments:read",
    "payments:record",
    "dashboard:read",
  ]),
};

export class ForbiddenError extends Error {
  public readonly statusCode = 403;
  constructor(message = "You do not have permission to perform this action") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function hasPermission(role: TenantRole, permission: Permission): boolean {
  const allowed = ROLE_PERMISSIONS[role];
  if (!allowed) return false;
  return allowed.has(permission);
}

export function requirePermission(ctx: AuthContext, permission: Permission): void {
  if (!hasPermission(ctx.role, permission)) {
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }
}

export function isScopedToAssignedRecords(role: TenantRole): boolean {
  return !hasPermission(role, "customers:read_all");
}
