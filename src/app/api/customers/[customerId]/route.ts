import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { updateCustomerSchema } from "@/modules/customers/customer.schemas";
import {
  archiveCustomer,
  getCustomer360,
  updateCustomer,
} from "@/modules/customers/customer.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { customerId } = await context.params;
    const customer = await getCustomer360(ctx, customerId);
    return NextResponse.json({ customer });
  } catch (error) {
    return handleApiError(error, "Unable to load customer");
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { customerId } = await context.params;
    const body = await request.json();
    const parsed = updateCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const customer = await updateCustomer(ctx, customerId, parsed.data);
    return NextResponse.json({ customer });
  } catch (error) {
    return handleApiError(error, "Unable to update customer");
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { customerId } = await context.params;
    const res = await archiveCustomer(ctx, customerId);
    return NextResponse.json(res);
  } catch (error) {
    return handleApiError(error, "Unable to archive customer");
  }
}
