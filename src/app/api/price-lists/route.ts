import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import {
  createPriceList,
  createPriceListSchema,
  listPriceLists,
} from "@/modules/pricing/pricelist.service";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const priceLists = await listPriceLists(ctx);
    return NextResponse.json({ priceLists });
  } catch (error) {
    return handleApiError(error, "Unable to load price lists");
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = createPriceListSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const priceList = await createPriceList(ctx, parsed.data);
    return NextResponse.json({ priceList }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to create price list");
  }
}
