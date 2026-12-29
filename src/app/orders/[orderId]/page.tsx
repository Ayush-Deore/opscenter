import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { getOrderDetail, OrderError } from "@/modules/orders/order.service";
import { ForbiddenError } from "@/modules/permissions/rbac";
import { OrderDetailClient } from "./order-detail-client";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");

  const { orderId } = await params;

  let order;
  try {
    order = await getOrderDetail(ctx, orderId);
  } catch (error) {
    if (error instanceof OrderError && error.statusCode === 404) notFound();
    if (error instanceof ForbiddenError) redirect("/orders");
    throw error;
  }

  return (
    <AppShell ctx={ctx} activeNav="orders">
      <OrderDetailClient
        order={{
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          source: order.source,
          currency: order.currency,
          taxMode: order.taxMode,
          subtotal: order.subtotal.toFixed(2),
          totalLineDiscounts: order.totalLineDiscounts.toFixed(2),
          documentDiscountAmount: order.documentDiscountAmount.toFixed(2),
          totalTax: order.totalTax.toFixed(2),
          grandTotal: order.grandTotal.toFixed(2),
          cancellationReason: order.cancellationReason,
          customer: order.customer,
          sourceQuotation: order.sourceQuotation,
          items: order.items.map((item) => ({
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
          statusHistory: order.statusHistory.map((h) => ({
            id: h.id,
            fromStatus: h.fromStatus,
            toStatus: h.toStatus,
            reason: h.reason,
            createdAt: h.createdAt.toISOString(),
          })),
        }}
      />
    </AppShell>
  );
}
