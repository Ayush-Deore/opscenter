import { OrderStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { createDirectOrderSchema } from "@/modules/orders/order.schemas";
import {
  createDirectOrder,
  listOrders,
} from "@/modules/orders/order.service";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const items = await listOrders(ctx, {
      status: (searchParams.get("status") as OrderStatus | null) ?? undefined,
      search: searchParams.get("search") ?? undefined,
      customerId: searchParams.get("customerId") ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Unable to list orders");
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = createDirectOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const order = await createDirectOrder(ctx, parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to create order");
  }
}
