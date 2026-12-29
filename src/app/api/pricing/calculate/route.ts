import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import {
  ForbiddenError,
  hasPermission,
  requirePermission,
} from "@/modules/permissions/rbac";
import {
  calculateDocumentTotals,
  CalculationError,
} from "@/modules/pricing/calculator";
import { calculatePreviewSchema } from "@/modules/pricing/calculator.schemas";
import { resolveEffectiveUnitPrice } from "@/modules/pricing/pricelist.service";
import { withTenantTx } from "@/modules/tenants/context";

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    requirePermission(ctx, "pricing:read");
    const body = await request.json();
    const parsed = calculatePreviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const canOverride = hasPermission(ctx.role, "pricing:override_line");

    const calculated = await withTenantTx(ctx.tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: ctx.tenantId },
        select: { state: true },
      });

      const resolvedLines = await Promise.all(
        parsed.data.lines.map(async (line) => {
          const product = await tx.product.findFirst({
            where: { id: line.productId, tenantId: ctx.tenantId, isActive: true },
            select: { id: true, taxRate: true },
          });
          if (!product) {
            throw new CalculationError(`Active product ${line.productId} not found`);
          }

          let unitPrice: string;
          if (
            line.unitPriceOverride !== undefined &&
            line.unitPriceOverride !== null
          ) {
            if (!canOverride) {
              throw new ForbiddenError(
                "You do not have permission to override line prices"
              );
            }
            unitPrice = line.unitPriceOverride.toString();
          } else {
            const resolved = await resolveEffectiveUnitPrice(
              tx,
              ctx.tenantId,
              parsed.data.customerId,
              line.productId
            );
            unitPrice = resolved.unitPrice;
          }

          return {
            productId: line.productId,
            quantity: line.quantity,
            unitPrice,
            discount: line.discount,
            taxRate: product.taxRate.toString(),
          };
        })
      );

      return calculateDocumentTotals({
        lines: resolvedLines,
        documentDiscount: parsed.data.documentDiscount,
        sellerState: tenant?.state ?? null,
        buyerState: parsed.data.buyerState ?? null,
      });
    });

    return NextResponse.json({ calculation: calculated });
  } catch (error) {
    return handleApiError(error, "Unable to calculate totals");
  }
}
