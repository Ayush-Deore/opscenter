import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import type { CustomerImportRowError } from "@/modules/imports-exports/customer-import";
import { buildCsvBuffer } from "@/modules/imports-exports/spreadsheet";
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

    const errors = Array.isArray(job.errorsJson)
      ? (job.errorsJson as unknown as CustomerImportRowError[])
      : [];

    const buf = buildCsvBuffer(
      ["rowNumber", "error"],
      errors.map((e) => [e.rowNumber, e.message])
    );

    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="import-errors-${job.id}.csv"`,
      },
    });
  } catch (error) {
    return handleApiError(error, "Unable to export error report");
  }
}
