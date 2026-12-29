import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { listCustomers } from "@/modules/customers/customer.service";
import { hasPermission } from "@/modules/permissions/rbac";
import { listProducts } from "@/modules/products/product.service";
import { listQuotations } from "@/modules/quotations/quotation.service";
import { QuotationsClient } from "./quotations-client";

export default async function QuotationsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "quotations:read")) {
    redirect("/dashboard");
  }

  const [quotations, customersRes, productsRes] = await Promise.all([
    listQuotations(ctx),
    listCustomers(ctx, { page: 1, pageSize: 100 }),
    listProducts(ctx, { activeOnly: true, page: 1, pageSize: 100 }),
  ]);

  return (
    <AppShell ctx={ctx} activeNav="quotations">
      <QuotationsClient
        initialItems={quotations.map((q) => ({
          id: q.id,
          quotationNumber: q.quotationNumber,
          status: q.status,
          currency: q.currency,
          grandTotal: q.grandTotal,
          customer: q.customer,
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
          taxRate: p.taxRate,
        }))}
        canCreate={hasPermission(ctx.role, "quotations:create")}
      />
    </AppShell>
  );
}
