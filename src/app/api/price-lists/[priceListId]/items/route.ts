import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import {
  upsertPriceListItem,
  upsertPriceListItemSchema,
} from "@/modules/pricing/pricelist.service";

export async function PUT(
  request: Request,
  context: { params: Promise<{ priceListId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { priceListId } = await context.params;
    const body = await request.json();
    const parsed = upsertPriceListItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const item = await upsertPriceListItem(ctx, priceListId, parsed.data);
    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error, "Unable to update price list item");
  }
}
