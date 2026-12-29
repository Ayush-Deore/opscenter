import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { hasPermission } from "@/modules/permissions/rbac";
import { getBusinessProfile } from "@/modules/tenants/profile.service";
import { ProfileForm } from "./profile-form";

export default async function SettingsPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "tenant:update")) {
    redirect("/dashboard");
  }

  const profile = await getBusinessProfile(ctx);

  return (
    <AppShell ctx={ctx} activeNav="settings">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Business profile &amp; workspace settings
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            These details appear on your generated quotations and order
            summaries.
          </p>
        </div>
        <ProfileForm initial={profile} />
      </div>
    </AppShell>
  );
}
