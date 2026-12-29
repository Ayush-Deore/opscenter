import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import {
  reversePayment,
  reversePaymentSchema,
} from "@/modules/payments/payment.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { paymentId } = await context.params;
    const body = await request.json();
    const parsed = reversePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Reversal reason is required" },
        { status: 400 }
      );
    }

    const reversal = await reversePayment(ctx, paymentId, parsed.data.reason);
    return NextResponse.json({ reversal }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to reverse payment");
  }
}
