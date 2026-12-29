import { CustomerStatus, CustomerType } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { createCustomerSchema } from "@/modules/customers/customer.schemas";
import {
  createCustomer,
  listCustomers,
} from "@/modules/customers/customer.service";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const result = await listCustomers(ctx, {
      search: searchParams.get("search") ?? undefined,
      type: (searchParams.get("type") as CustomerType | null) ?? undefined,
      status: (searchParams.get("status") as CustomerStatus | null) ?? undefined,
      salespersonId: searchParams.get("salespersonId") ?? undefined,
      tag: searchParams.get("tag") ?? undefined,
      page: Number(searchParams.get("page") ?? 1),
      pageSize: Number(searchParams.get("pageSize") ?? 20),
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Unable to list customers");
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = createCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createCustomer(ctx, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to create customer");
  }
}
