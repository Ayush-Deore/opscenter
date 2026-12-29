import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { getDashboardMetrics } from "@/modules/dashboard/dashboard.service";
import { DashboardClient } from "./dashboard-client";

export default async function DashboardPage() {
  const ctx = await getAuthContext();
  if (!ctx) {
    redirect("/login");
  }

  const metrics = await getDashboardMetrics(ctx);

  return (
    <AppShell ctx={ctx} activeNav="dashboard">
      <DashboardClient initialMetrics={metrics} />
    </AppShell>
  );
}
