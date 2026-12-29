import { db } from "@/lib/db";
import { recordAuditLog } from "@/modules/audit/audit.service";
import type { AuthContext } from "@/modules/auth/session";
import { requirePermission } from "@/modules/permissions/rbac";
import { withTenantTx } from "./context";
import type { BusinessProfileInput } from "./profile.schemas";

export async function getBusinessProfile(ctx: AuthContext) {
  requirePermission(ctx, "tenant:read");

  return db.tenant.findUniqueOrThrow({
    where: { id: ctx.tenantId },
    select: {
      id: true,
      name: true,
      slug: true,
      legalName: true,
      displayName: true,
      businessEmail: true,
      phone: true,
      gstin: true,
      billingAddress: true,
      state: true,
      pinCode: true,
      logoDataUrl: true,
      financialYearStartMonth: true,
      defaultCurrency: true,
      timezone: true,
      status: true,
    },
  });
}

export async function updateBusinessProfile(
  ctx: AuthContext,
  input: BusinessProfileInput
) {
  requirePermission(ctx, "tenant:update");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const updated = await tx.tenant.update({
      where: { id: ctx.tenantId },
      data: {
        legalName: input.legalName,
        displayName: input.displayName,
        businessEmail: input.businessEmail || null,
        phone: input.phone || null,
        gstin: input.gstin || null,
        billingAddress: input.billingAddress || null,
        state: input.state || null,
        pinCode: input.pinCode || null,
        defaultCurrency: input.defaultCurrency,
        timezone: input.timezone,
        financialYearStartMonth: input.financialYearStartMonth,
        logoDataUrl: input.logoDataUrl || null,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        legalName: true,
        displayName: true,
        businessEmail: true,
        phone: true,
        gstin: true,
        billingAddress: true,
        state: true,
        pinCode: true,
        logoDataUrl: true,
        financialYearStartMonth: true,
        defaultCurrency: true,
        timezone: true,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "TENANT_PROFILE_UPDATED",
      entityType: "Tenant",
      entityId: ctx.tenantId,
      metadata: {
        displayName: updated.displayName,
        gstin: updated.gstin,
        state: updated.state,
      },
    });

    return updated;
  });
}
