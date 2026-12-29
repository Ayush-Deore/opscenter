import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { transitionOrderSchema } from "@/modules/orders/order.schemas";
import { transitionOrderStatus } from "@/modules/orders/order.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { orderId } = await context.params;
    const body = await request.json();
    const parsed = transitionOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const order = await transitionOrderStatus(ctx, orderId, parsed.data);
    return NextResponse.json({ order });
  } catch (error) {
    return handleApiError(error, "Unable to update order status");
  }
}
