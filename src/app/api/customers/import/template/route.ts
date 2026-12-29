import { NextResponse } from "next/server";
import { getAuthContext } from "@/modules/auth/session";
import { CUSTOMER_IMPORT_FIELDS } from "@/modules/imports-exports/customer-import";
import {
  buildCsvBuffer,
  buildXlsxBuffer,
} from "@/modules/imports-exports/spreadsheet";
import { requirePermission } from "@/modules/permissions/rbac";
import { handleApiError } from "@/lib/api-response";

const SAMPLE_ROW = [
  "Shree Ganesh Traders",
  "",
  "RETAILER",
  "Ramesh Gupta",
  "9820012345",
  "ramesh@ganeshtraders.in",
  "27AABCU9603R1ZM",
  "AABCU9603R",
  "Net 30",
  "Key Mumbai distributor",
];

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    requirePermission(ctx, "customers:import");
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
    const headers = [...CUSTOMER_IMPORT_FIELDS];

    if (format === "xlsx") {
      const buf = await buildXlsxBuffer("CustomersTemplate", headers, [SAMPLE_ROW]);
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="customers-template.xlsx"',
        },
      });
    }

    const buf = buildCsvBuffer(headers, [SAMPLE_ROW]);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="customers-template.csv"',
      },
    });
  } catch (error) {
    return handleApiError(error, "Unable to generate template");
  }
}
