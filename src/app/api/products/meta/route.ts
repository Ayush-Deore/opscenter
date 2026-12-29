import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import {
  createCategorySchema,
  createUnitSchema,
} from "@/modules/products/product.schemas";
import {
  createCategory,
  createUnit,
  listCatalogueMeta,
} from "@/modules/products/product.service";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const meta = await listCatalogueMeta(ctx);
    return NextResponse.json(meta);
  } catch (error) {
    return handleApiError(error, "Unable to load catalogue metadata");
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    if (body?.kind === "unit") {
      const parsed = createUnitSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }
      const unit = await createUnit(ctx, parsed.data);
      return NextResponse.json({ unit }, { status: 201 });
    }

    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const category = await createCategory(ctx, parsed.data);
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to create metadata item");
  }
}
