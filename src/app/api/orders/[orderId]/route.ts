import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { getOrderDetail } from "@/modules/orders/order.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { orderId } = await context.params;
    const order = await getOrderDetail(ctx, orderId);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error, "Unable to load order");
  }
}
