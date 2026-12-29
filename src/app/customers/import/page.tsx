import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { hasPermission } from "@/modules/permissions/rbac";
import { ImportCustomersClient } from "./import-client";

export default async function ImportCustomersPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "customers:import")) {
    redirect("/customers");
  }

  return (
    <AppShell ctx={ctx} activeNav="customers">
      <ImportCustomersClient />
    </AppShell>
  );
}
