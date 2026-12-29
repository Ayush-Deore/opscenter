import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { ForbiddenError } from "@/modules/permissions/rbac";
import {
  getQuotationDetail,
  QuotationError,
} from "@/modules/quotations/quotation.service";
import { QuotationDetailClient } from "./quotation-detail-client";

export default async function QuotationDetailPage({
  params,
}: {
  params: Promise<{ quotationId: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const { quotationId } = await params;

  let q;
  try {
    q = await getQuotationDetail(ctx, quotationId);
  } catch (error) {
    if (error instanceof QuotationError && error.statusCode === 404) notFound();
    if (error instanceof ForbiddenError) redirect("/quotations");
    throw error;
  }

  return (
    <AppShell ctx={ctx} activeNav="quotations">
      <QuotationDetailClient
        quotation={{
          id: q.id,
          quotationNumber: q.quotationNumber,
          status: q.status,
          currency: q.currency,
          taxMode: q.taxMode,
          subtotal: q.subtotal.toFixed(2),
          totalLineDiscounts: q.totalLineDiscounts.toFixed(2),
          documentDiscountAmount: q.documentDiscountAmount.toFixed(2),
          taxableTotal: q.taxableTotal.toFixed(2),
          cgstTotal: q.cgstTotal.toFixed(2),
          sgstTotal: q.sgstTotal.toFixed(2),
          igstTotal: q.igstTotal.toFixed(2),
          totalTax: q.totalTax.toFixed(2),
          grandTotal: q.grandTotal.toFixed(2),
          customerNotes: q.customerNotes,
          internalNotes: q.internalNotes,
          customer: q.customer,
          items: q.items.map((item) => ({
            id: item.id,
            lineNumber: item.lineNumber,
            skuSnapshot: item.skuSnapshot,
            productNameSnapshot: item.productNameSnapshot,
            unitSymbolSnapshot: item.unitSymbolSnapshot,
            quantity: item.quantity.toString(),
            unitPrice: item.unitPrice.toFixed(2),
            discountAmount: item.discountAmount.toFixed(2),
            taxRate: item.taxRate.toFixed(2),
            lineTotal: item.lineTotal.toFixed(2),
          })),
        }}
      />
    </AppShell>
  );
}
