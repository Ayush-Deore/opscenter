import { describe, expect, it } from "vitest";
import {
  ForbiddenError,
  hasPermission,
  isScopedToAssignedRecords,
  requirePermission,
} from "./rbac";
import type { AuthContext } from "@/modules/auth/session";

function makeCtx(role: AuthContext["role"]): AuthContext {
  return {
    sessionId: "sess-1",
    userId: "user-1",
    email: "test@example.com",
    name: "Test User",
    tenantId: "00000000-0000-0000-0000-000000000001",
    tenantName: "Test Wholesale",
    tenantSlug: "test-wholesale",
    tenantStatus: "ACTIVE",
    role,
  };
}

describe("RBAC permission matrix", () => {
  it("grants OWNER all permissions including tenant and team management", () => {
    expect(hasPermission("OWNER", "tenant:update")).toBe(true);
    expect(hasPermission("OWNER", "team:manage")).toBe(true);
    expect(hasPermission("OWNER", "orders:cancel_confirmed")).toBe(true);
  });

  it("denies SALES_EXECUTIVE from owner settings, team management, and confirmed order cancellation", () => {
    const ctx = makeCtx("SALES_EXECUTIVE");
    expect(() => requirePermission(ctx, "tenant:update")).toThrow(ForbiddenError);
    expect(() => requirePermission(ctx, "team:manage")).toThrow(ForbiddenError);
    expect(() => requirePermission(ctx, "orders:cancel_confirmed")).toThrow(ForbiddenError);
    expect(isScopedToAssignedRecords("SALES_EXECUTIVE")).toBe(true);
  });

  it("allows OPERATIONS_MANAGER to process and confirm orders but not manage team", () => {
    expect(hasPermission("OPERATIONS_MANAGER", "orders:process")).toBe(true);
    expect(hasPermission("OPERATIONS_MANAGER", "orders:confirm")).toBe(true);
    expect(hasPermission("OPERATIONS_MANAGER", "team:manage")).toBe(false);
  });

  it("keeps ACCOUNTS_EXECUTIVE read-only on commercial records", () => {
    expect(hasPermission("ACCOUNTS_EXECUTIVE", "orders:read")).toBe(true);
    expect(hasPermission("ACCOUNTS_EXECUTIVE", "quotations:read")).toBe(true);
    expect(hasPermission("ACCOUNTS_EXECUTIVE", "orders:create")).toBe(false);
    expect(hasPermission("ACCOUNTS_EXECUTIVE", "customers:create")).toBe(false);
  });
});
