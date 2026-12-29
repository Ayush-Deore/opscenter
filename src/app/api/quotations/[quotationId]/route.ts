import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { updateQuotationSchema } from "@/modules/quotations/quotation.schemas";
import {
  getQuotationDetail,
  updateDraftQuotation,
} from "@/modules/quotations/quotation.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ quotationId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { quotationId } = await context.params;
    const quotation = await getQuotationDetail(ctx, quotationId);
    return NextResponse.json({ quotation });
  } catch (error) {
    return handleApiError(error, "Unable to load quotation");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ quotationId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { quotationId } = await context.params;
    const body = await request.json();
    const parsed = updateQuotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const quotation = await updateDraftQuotation(ctx, quotationId, parsed.data);
    return NextResponse.json({ quotation });
  } catch (error) {
    return handleApiError(error, "Unable to update quotation");
  }
}
