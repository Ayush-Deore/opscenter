import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { transitionQuotationSchema } from "@/modules/quotations/quotation.schemas";
import { transitionQuotationStatus } from "@/modules/quotations/quotation.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ quotationId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { quotationId } = await context.params;
    const body = await request.json();
    const parsed = transitionQuotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const quotation = await transitionQuotationStatus(
      ctx,
      quotationId,
      parsed.data
    );
    return NextResponse.json({ quotation });
  } catch (error) {
    return handleApiError(error, "Unable to update quotation status");
  }
}
