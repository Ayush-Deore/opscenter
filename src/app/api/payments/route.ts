import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import {
  listPayments,
  recordPayment,
  recordPaymentSchema,
} from "@/modules/payments/payment.service";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const result = await listPayments(ctx, {
      orderId: searchParams.get("orderId") ?? undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Unable to list payments");
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = recordPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const payment = await recordPayment(ctx, parsed.data);
    return NextResponse.json({ payment }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to record payment");
  }
}
