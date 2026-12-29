import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { db } from "@/lib/db";
import { getAuthContext } from "@/modules/auth/session";
import { renderQuotationPdfBuffer } from "@/modules/quotations/quotation-pdf";
import { getQuotationDetail } from "@/modules/quotations/quotation.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ quotationId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { quotationId } = await context.params;
    const [q, tenant] = await Promise.all([
      getQuotationDetail(ctx, quotationId),
      db.tenant.findUniqueOrThrow({
        where: { id: ctx.tenantId },
        select: {
          name: true,
          legalName: true,
          gstin: true,
          billingAddress: true,
          state: true,
          pinCode: true,
          phone: true,
          businessEmail: true,
          logoDataUrl: true,
        },
      }),
    ]);

    const pdfBuffer = await renderQuotationPdfBuffer({
      tenant,
      quotation: {
        quotationNumber: q.quotationNumber,
        status: q.status,
        issueDate: q.issueDate.toISOString().slice(0, 10),
        validUntil: q.validUntil ? q.validUntil.toISOString().slice(0, 10) : null,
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
        termsAndConditions: q.termsAndConditions,
        customerNotes: q.customerNotes,
        customer: q.customer,
        items: q.items.map((item) => ({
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
      },
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${q.quotationNumber}.pdf"`,
      },
    });
  } catch (error) {
    return handleApiError(error, "Unable to generate quotation PDF");
  }
}
