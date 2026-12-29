import { QuotationStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { createQuotationSchema } from "@/modules/quotations/quotation.schemas";
import {
  createQuotation,
  listQuotations,
} from "@/modules/quotations/quotation.service";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const items = await listQuotations(ctx, {
      status: (searchParams.get("status") as QuotationStatus | null) ?? undefined,
      search: searchParams.get("search") ?? undefined,
      customerId: searchParams.get("customerId") ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Unable to list quotations");
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = createQuotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const quotation = await createQuotation(ctx, parsed.data);
    return NextResponse.json({ quotation }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to create quotation");
  }
}
