import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { duplicateOrderAsDraft } from "@/modules/orders/order.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { orderId } = await context.params;
    const order = await duplicateOrderAsDraft(ctx, orderId);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to duplicate order");
  }
}
