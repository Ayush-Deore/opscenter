import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { requirePermission } from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    requirePermission(ctx, "customers:import");
    const { jobId } = await context.params;

    const job = await withTenantTx(ctx.tenantId, (tx) =>
      tx.importJob.findFirst({
        where: { id: jobId, tenantId: ctx.tenantId },
      })
    );

    if (!job) {
      return NextResponse.json({ error: "Import job not found" }, { status: 404 });
    }

    return NextResponse.json({ job });
  } catch (error) {
    return handleApiError(error, "Unable to load import job");
  }
}
