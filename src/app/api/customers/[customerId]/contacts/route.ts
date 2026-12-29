import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { createContactSchema } from "@/modules/customers/customer.schemas";
import { addCustomerContact } from "@/modules/customers/customer.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ customerId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { customerId } = await context.params;
    const body = await request.json();
    const parsed = createContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const contact = await addCustomerContact(ctx, customerId, parsed.data);
    return NextResponse.json({ contact }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to add contact");
  }
}
