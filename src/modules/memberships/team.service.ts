import { createHash, randomBytes } from "crypto";
import { db } from "@/lib/db";
import { recordAuditLog } from "@/modules/audit/audit.service";
import { hashPassword } from "@/modules/auth/password";
import { createSession, type AuthContext } from "@/modules/auth/session";
import { requirePermission } from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";
import type { z } from "zod";
import type {
  acceptInviteSchema,
  createEmployeeDirectSchema,
  createInviteSchema,
  updateMemberSchema,
} from "./team.schemas";

export class TeamError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "TeamError";
  }
}

function hashInviteToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function listTeamMembersAndInvites(ctx: AuthContext) {
  requirePermission(ctx, "team:read");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const [members, invitations] = await Promise.all([
      tx.tenantMembership.findMany({
        where: { tenantId: ctx.tenantId },
        include: {
          user: {
            select: { id: true, name: true, email: true, isActive: true },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      tx.tenantInvitation.findMany({
        where: { tenantId: ctx.tenantId, acceptedAt: null },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return { members, invitations };
  });
}

export async function createInvitation(
  ctx: AuthContext,
  input: z.infer<typeof createInviteSchema>
) {
  requirePermission(ctx, "team:manage");

  const existingUser = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existingUser) {
    throw new TeamError("A user with this email already exists", 409);
  }

  const rawToken = randomBytes(24).toString("hex");
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const invitation = await withTenantTx(ctx.tenantId, async (tx) => {
    const created = await tx.tenantInvitation.create({
      data: {
        tenantId: ctx.tenantId,
        email: input.email,
        name: input.name,
        role: input.role,
        tokenHash,
        invitedByUserId: ctx.userId,
        expiresAt,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "TEAM_INVITE_CREATED",
      entityType: "TenantInvitation",
      entityId: created.id,
      metadata: { email: input.email, role: input.role },
    });

    return created;
  });

  return {
    invitation,
    invitePath: `/invite/${rawToken}`,
  };
}

export async function createEmployeeDirect(
  ctx: AuthContext,
  input: z.infer<typeof createEmployeeDirectSchema>
) {
  requirePermission(ctx, "team:manage");

  const existingUser = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existingUser) {
    throw new TeamError("A user with this email already exists", 409);
  }

  const passwordHash = await hashPassword(input.temporaryPassword);

  return withTenantTx(ctx.tenantId, async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash,
      },
    });

    const membership = await tx.tenantMembership.create({
      data: {
        tenantId: ctx.tenantId,
        userId: user.id,
        role: input.role,
        isActive: true,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, isActive: true },
        },
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "TEAM_MEMBER_CREATED",
      entityType: "TenantMembership",
      entityId: membership.id,
      metadata: { email: user.email, role: input.role },
    });

    return membership;
  });
}

export async function updateTeamMember(
  ctx: AuthContext,
  membershipId: string,
  input: z.infer<typeof updateMemberSchema>
) {
  requirePermission(ctx, "team:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.tenantMembership.findFirst({
      where: { id: membershipId, tenantId: ctx.tenantId },
    });
    if (!existing) {
      throw new TeamError("Team member not found", 404);
    }

    if (existing.userId === ctx.userId && input.isActive === false) {
      throw new TeamError("You cannot deactivate your own account", 400);
    }

    if (
      existing.userId === ctx.userId &&
      input.role &&
      input.role !== "OWNER"
    ) {
      throw new TeamError("You cannot demote yourself from OWNER", 400);
    }

    const updated = await tx.tenantMembership.update({
      where: { id: membershipId },
      data: {
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, isActive: true },
        },
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "TEAM_MEMBER_UPDATED",
      entityType: "TenantMembership",
      entityId: updated.id,
      metadata: {
        previousRole: existing.role,
        newRole: updated.role,
        previousActive: existing.isActive,
        newActive: updated.isActive,
      },
    });

    return updated;
  });
}

export async function acceptInvitation(
  input: z.infer<typeof acceptInviteSchema>
) {
  const tokenHash = hashInviteToken(input.token);

  const invite = await db.tenantInvitation.findUnique({
    where: { tokenHash },
    include: { tenant: true },
  });

  if (!invite || invite.acceptedAt || invite.expiresAt <= new Date()) {
    throw new TeamError("Invitation is invalid or has expired", 400);
  }

  const existingUser = await db.user.findUnique({
    where: { email: invite.email },
    select: { id: true },
  });
  if (existingUser) {
    throw new TeamError("An account with this email already exists", 409);
  }

  const passwordHash = await hashPassword(input.password);

  const result = await withTenantTx(invite.tenantId, async (tx) => {
    const user = await tx.user.create({
      data: {
        email: invite.email,
        name: invite.name,
        passwordHash,
      },
    });

    const membership = await tx.tenantMembership.create({
      data: {
        tenantId: invite.tenantId,
        userId: user.id,
        role: invite.role,
        isActive: true,
      },
    });

    await tx.tenantInvitation.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date() },
    });

    await recordAuditLog(tx, {
      tenantId: invite.tenantId,
      actorUserId: user.id,
      action: "TEAM_INVITE_ACCEPTED",
      entityType: "TenantMembership",
      entityId: membership.id,
      metadata: { email: user.email, role: invite.role },
    });

    return { user, membership };
  });

  const session = await createSession(result.user.id, invite.tenantId);

  return {
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.membership.role,
    },
    session,
  };
}
