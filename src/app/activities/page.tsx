import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { listActivities } from "@/modules/activities/activity.service";
import { getAuthContext } from "@/modules/auth/session";
import { listCustomers } from "@/modules/customers/customer.service";
import { hasPermission } from "@/modules/permissions/rbac";
import { ActivitiesClient } from "./activities-client";

export default async function ActivitiesPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "activities:read")) {
    redirect("/dashboard");
  }

  const [activities, customersRes] = await Promise.all([
    listActivities(ctx),
    listCustomers(ctx, { page: 1, pageSize: 100 }),
  ]);

  const currentTime = new Date().getTime();

  return (
    <AppShell ctx={ctx} activeNav="activities">
      <ActivitiesClient
        initialItems={activities.map((a) => ({
          ...a,
          dueAt: a.dueAt ? a.dueAt.toISOString() : null,
          isOverdue:
            a.status === "OPEN" &&
            a.dueAt !== null &&
            a.dueAt.getTime() < currentTime,
        }))}
        customers={customersRes.items.map((c) => ({
          id: c.id,
          name: c.name,
          customerCode: c.customerCode,
        }))}
        canManage={hasPermission(ctx.role, "activities:manage")}
      />
    </AppShell>
  );
}
