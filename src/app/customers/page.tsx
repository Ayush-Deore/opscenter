import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { listCustomers } from "@/modules/customers/customer.service";
import { hasPermission } from "@/modules/permissions/rbac";
import { CustomersClient } from "./customers-client";

export default async function CustomersPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "customers:read")) {
    redirect("/dashboard");
  }

  const result = await listCustomers(ctx, { page: 1, pageSize: 20 });

  return (
    <AppShell ctx={ctx} activeNav="customers">
      <CustomersClient
        initialItems={result.items}
        initialTotal={result.total}
        canCreate={hasPermission(ctx.role, "customers:create")}
      />
    </AppShell>
  );
}
