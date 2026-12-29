import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import {
  CUSTOMER_IMPORT_FIELDS,
  validateCustomerImportRows,
  type CustomerImportField,
} from "@/modules/imports-exports/customer-import";
import { getImportQueue } from "@/modules/imports-exports/queue";
import { parseSpreadsheet } from "@/modules/imports-exports/spreadsheet";
import { requirePermission } from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    requirePermission(ctx, "customers:import");

    const formData = await request.formData();
    const file = formData.get("file");
    const action = formData.get("action") === "commit" ? "commit" : "preview";
    const skipInvalidRows = formData.get("skipInvalidRows") === "true";
    const mappingRaw = formData.get("mapping");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileHash = createHash("sha256").update(buffer).digest("hex");
    const parsed = await parseSpreadsheet(buffer, file.name);

    let columnMapping: Partial<Record<CustomerImportField, string>> = {};
    if (typeof mappingRaw === "string" && mappingRaw.trim()) {
      columnMapping = JSON.parse(mappingRaw);
    }

    const validation = validateCustomerImportRows(parsed.rows, columnMapping);

    if (action === "preview") {
      return NextResponse.json({
        fileName: file.name,
        headers: parsed.headers,
        expectedFields: CUSTOMER_IMPORT_FIELDS,
        totalRows: validation.totalRows,
        validCount: validation.validRows.length,
        errorCount: validation.errors.length,
        errors: validation.errors.slice(0, 50),
        sampleRows: parsed.rows.slice(0, 5),
      });
    }

    if (validation.errors.length > 0 && !skipInvalidRows) {
      return NextResponse.json(
        {
          error:
            "Import contains invalid rows. Fix the errors or enable 'Skip invalid rows'.",
          errorCount: validation.errors.length,
          errors: validation.errors.slice(0, 100),
        },
        { status: 400 }
      );
    }

    const job = await withTenantTx(ctx.tenantId, async (tx) => {
      const duplicateJob = await tx.importJob.findFirst({
        where: {
          tenantId: ctx.tenantId,
          entityType: "CUSTOMER",
          fileHash,
          status: { in: ["QUEUED", "PROCESSING", "COMPLETED"] },
        },
        select: { id: true, status: true },
      });

      if (duplicateJob) {
        throw new Error(
          `This exact file was already imported or queued (Job ${duplicateJob.id})`
        );
      }

      return tx.importJob.create({
        data: {
          tenantId: ctx.tenantId,
          createdByUserId: ctx.userId,
          entityType: "CUSTOMER",
          fileName: file.name,
          fileHash,
          skipInvalidRows,
          status: "QUEUED",
          totalRows: validation.totalRows,
          errorsJson: validation.errors as unknown as object,
        },
      });
    });

    await getImportQueue().add("customer-import", {
      importJobId: job.id,
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      validRows: validation.validRows,
      initialErrors: validation.errors,
      skipInvalidRows,
    });

    return NextResponse.json({ job }, { status: 202 });
  } catch (error) {
    return handleApiError(error, "Unable to process customer import");
  }
}
