import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { updateProductSchema } from "@/modules/products/product.schemas";
import { updateProduct } from "@/modules/products/product.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ productId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { productId } = await context.params;
    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const product = await updateProduct(ctx, productId, parsed.data);
    return NextResponse.json({ product });
  } catch (error) {
    return handleApiError(error, "Unable to update product");
  }
}
