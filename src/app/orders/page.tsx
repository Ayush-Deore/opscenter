import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { listCustomers } from "@/modules/customers/customer.service";
import { listOrders } from "@/modules/orders/order.service";
import { hasPermission } from "@/modules/permissions/rbac";
import { listProducts } from "@/modules/products/product.service";
import { OrdersClient } from "./orders-client";

export default async function OrdersPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "orders:read")) {
    redirect("/dashboard");
  }

  const [orders, customersRes, productsRes] = await Promise.all([
    listOrders(ctx),
    listCustomers(ctx, { page: 1, pageSize: 100 }),
    listProducts(ctx, { activeOnly: true, page: 1, pageSize: 100 }),
  ]);

  return (
    <AppShell ctx={ctx} activeNav="orders">
      <OrdersClient
        initialItems={orders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          status: o.status,
          source: o.source,
          currency: o.currency,
          grandTotal: o.grandTotal,
          customer: o.customer,
        }))}
        customers={customersRes.items.map((c) => ({
          id: c.id,
          name: c.name,
          customerCode: c.customerCode,
        }))}
        products={productsRes.items.map((p) => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          baseSellingPrice: p.baseSellingPrice,
        }))}
        canCreate={hasPermission(ctx.role, "orders:create")}
      />
    </AppShell>
  );
}
