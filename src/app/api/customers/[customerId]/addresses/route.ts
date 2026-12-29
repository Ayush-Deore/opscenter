import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { createAddressSchema } from "@/modules/customers/customer.schemas";
import { addCustomerAddress } from "@/modules/customers/customer.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { customerId } = await context.params;
    const body = await request.json();
    const parsed = createAddressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const address = await addCustomerAddress(ctx, customerId, parsed.data);
    return NextResponse.json({ address }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to add address");
  }
}
