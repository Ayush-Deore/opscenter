import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { convertQuotationToOrder } from "@/modules/orders/order.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ quotationId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { quotationId } = await context.params;
    const order = await convertQuotationToOrder(ctx, quotationId);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to convert quotation to order");
  }
}
