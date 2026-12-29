import { NextResponse } from "next/server";
import { AuthError } from "@/modules/auth/auth.service";
import { CustomerError } from "@/modules/customers/customer.service";
import { TeamError } from "@/modules/memberships/team.service";
import { ForbiddenError } from "@/modules/permissions/rbac";
import { OrderError } from "@/modules/orders/order.service";
import { PaymentError } from "@/modules/payments/payment.service";
import { CalculationError } from "@/modules/pricing/calculator";
import { ProductError } from "@/modules/products/product.service";
import { QuotationError } from "@/modules/quotations/quotation.service";

export function handleApiError(error: unknown, fallbackMessage: string) {
  if (error instanceof ForbiddenError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (
    error instanceof AuthError ||
    error instanceof TeamError ||
    error instanceof CustomerError ||
    error instanceof ProductError ||
    error instanceof CalculationError ||
    error instanceof QuotationError ||
    error instanceof OrderError ||
    error instanceof PaymentError
  ) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode }
    );
  }
  console.error(fallbackMessage, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
