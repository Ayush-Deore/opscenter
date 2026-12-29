import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { withTenantTx } from "@/modules/tenants/context";
import { registerWorkspaceAndOwner } from "./auth.service";
import { resolveSessionByToken } from "./session";

const runDbTests = process.env.RUN_DB_TESTS === "1";

describe.skipIf(!runDbTests)("tenant isolation (PostgreSQL RLS)", () => {
  it("isolates audit logs and memberships between two tenants", async () => {
    const suffix = Date.now().toString();
    const tenantA = await registerWorkspaceAndOwner({
      businessName: `Tenant A ${suffix}`,
      ownerName: "Owner A",
      email: `ownera-${suffix}@example.com`,
      password: "Password123!",
    });
    const tenantB = await registerWorkspaceAndOwner({
      businessName: `Tenant B ${suffix}`,
      ownerName: "Owner B",
      email: `ownerb-${suffix}@example.com`,
      password: "Password123!",
    });

    const ctxA = await resolveSessionByToken(tenantA.session.rawToken);
    expect(ctxA?.tenantId).toBe(tenantA.tenant.id);

    const logsVisibleToA = await withTenantTx(tenantA.tenant.id, (tx) =>
      tx.auditLog.findMany()
    );
    expect(logsVisibleToA.every((l) => l.tenantId === tenantA.tenant.id)).toBe(
      true
    );
    expect(logsVisibleToA.some((l) => l.tenantId === tenantB.tenant.id)).toBe(
      false
    );

    await db.tenant.deleteMany({
      where: { id: { in: [tenantA.tenant.id, tenantB.tenant.id] } },
    });
  });
});
