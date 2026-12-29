import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { db } from "@/lib/db";
import { getAuthContext } from "@/modules/auth/session";
import { renderOrderSummaryPdfBuffer } from "@/modules/orders/order-pdf";
import { getOrderDetail } from "@/modules/orders/order.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { orderId } = await context.params;
    const [order, tenant] = await Promise.all([
      getOrderDetail(ctx, orderId),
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

    const pdfBuffer = await renderOrderSummaryPdfBuffer({
      tenant,
      order: {
        orderNumber: order.orderNumber,
        status: order.status,
        source: order.source,
        orderDate: order.orderDate.toISOString().slice(0, 10),
        currency: order.currency,
        taxMode: order.taxMode,
        subtotal: order.subtotal.toFixed(2),
        totalLineDiscounts: order.totalLineDiscounts.toFixed(2),
        documentDiscountAmount: order.documentDiscountAmount.toFixed(2),
        taxableTotal: order.taxableTotal.toFixed(2),
        cgstTotal: order.cgstTotal.toFixed(2),
        sgstTotal: order.sgstTotal.toFixed(2),
        igstTotal: order.igstTotal.toFixed(2),
        totalTax: order.totalTax.toFixed(2),
        grandTotal: order.grandTotal.toFixed(2),
        customerNotes: order.customerNotes,
        customer: order.customer,
        items: order.items.map((item) => ({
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
        "Content-Disposition": `inline; filename="${order.orderNumber}-summary.pdf"`,
      },
    });
  } catch (error) {
    return handleApiError(error, "Unable to generate order summary PDF");
  }
}
