import { CustomerStatus, CustomerType } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { listCustomers } from "@/modules/customers/customer.service";
import {
  buildCsvBuffer,
  buildXlsxBuffer,
} from "@/modules/imports-exports/spreadsheet";
import { requirePermission } from "@/modules/permissions/rbac";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    requirePermission(ctx, "customers:export");

    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

    const result = await listCustomers(ctx, {
      search: searchParams.get("search") ?? undefined,
      type: (searchParams.get("type") as CustomerType | null) ?? undefined,
      status: (searchParams.get("status") as CustomerStatus | null) ?? undefined,
      page: 1,
      pageSize: 100,
    });

    const headers = [
      "customerCode",
      "name",
      "customerType",
      "status",
      "primaryContactName",
      "phone",
      "email",
      "gstin",
      "pan",
      "paymentTerms",
    ];

    const rows = result.items.map((c) => [
      c.customerCode,
      c.name,
      c.customerType,
      c.status,
      c.primaryContactName,
      c.phone,
      c.email,
      c.gstin,
      c.pan,
      c.paymentTerms,
    ]);

    if (format === "xlsx") {
      const buf = await buildXlsxBuffer("Customers", headers, rows);
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="customers-export.xlsx"',
        },
      });
    }

    const buf = buildCsvBuffer(headers, rows);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="customers-export.csv"',
      },
    });
  } catch (error) {
    return handleApiError(error, "Unable to export customers");
  }
}
