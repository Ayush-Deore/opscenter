import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { listOrders } from "@/modules/orders/order.service";
import { listPayments } from "@/modules/payments/payment.service";
import { hasPermission } from "@/modules/permissions/rbac";
import { PaymentsClient } from "./payments-client";

export default async function PaymentsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "payments:read")) {
    redirect("/dashboard");
  }

  const [paymentsRes, orders] = await Promise.all([
    listPayments(ctx),
    listOrders(ctx),
  ]);

  return (
    <AppShell ctx={ctx} activeNav="payments">
      <PaymentsClient
        initialItems={paymentsRes.items}
        initialNetTotal={paymentsRes.netTotal}
        orders={orders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: o.customer.name,
        }))}
        canRecord={hasPermission(ctx.role, "payments:record")}
      />
    </AppShell>
  );
}
