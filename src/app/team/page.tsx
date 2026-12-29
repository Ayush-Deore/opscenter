import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getAuthContext } from "@/modules/auth/session";
import { listTeamMembersAndInvites } from "@/modules/memberships/team.service";
import { hasPermission } from "@/modules/permissions/rbac";
import { TeamManager } from "./team-manager";

export default async function TeamPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  if (!hasPermission(ctx.role, "team:read")) {
    redirect("/dashboard");
  }

  const { members, invitations } = await listTeamMembersAndInvites(ctx);
  const serializedInvites = invitations.map((inv) => ({
    id: inv.id,
    email: inv.email,
    name: inv.name,
    role: inv.role,
    expiresAt: inv.expiresAt.toISOString(),
  }));

  return (
    <AppShell ctx={ctx} activeNav="team">
      <TeamManager
        initialMembers={members}
        initialInvites={serializedInvites}
        canManage={hasPermission(ctx.role, "team:manage")}
        currentUserId={ctx.userId}
      />
    </AppShell>
  );
}
