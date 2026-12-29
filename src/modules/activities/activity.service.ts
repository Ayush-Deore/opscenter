import { ActivityPriority, ActivityStatus, ActivityType, Prisma } from "@prisma/client";
import { z } from "zod";
import type { AuthContext } from "@/modules/auth/session";
import {
  isScopedToAssignedRecords,
  requirePermission,
} from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";

export const createActivitySchema = z.object({
  customerId: z.string().uuid("Customer is required"),
  type: z
    .enum(["CALL", "MEETING", "VISIT", "EMAIL", "NOTE", "FOLLOW_UP"])
    .default("NOTE"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  subject: z.string().trim().min(2, "Subject is required").max(200),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  dueAt: z.string().optional().nullable(),
  assignedUserId: z.string().uuid().optional().nullable(),
});

export const updateActivityStatusSchema = z.object({
  status: z.enum(["OPEN", "COMPLETED", "CANCELLED"]),
});

export async function listActivities(
  ctx: AuthContext,
  params: {
    customerId?: string;
    status?: ActivityStatus;
    overdueOnly?: boolean;
  } = {}
) {
  requirePermission(ctx, "activities:read");

  const where: Prisma.ActivityWhereInput = { tenantId: ctx.tenantId };
  if (isScopedToAssignedRecords(ctx.role)) {
    where.assignedUserId = ctx.userId;
  }
  if (params.customerId) where.customerId = params.customerId;
  if (params.status) where.status = params.status;
  if (params.overdueOnly) {
    where.status = "OPEN";
    where.dueAt = { lt: new Date() };
  }

  return withTenantTx(ctx.tenantId, (tx) =>
    tx.activity.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, customerCode: true } },
      },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      take: 100,
    })
  );
}

export async function createActivity(
  ctx: AuthContext,
  input: z.infer<typeof createActivitySchema>
) {
  requirePermission(ctx, "activities:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: input.customerId, tenantId: ctx.tenantId, archivedAt: null },
      select: { id: true },
    });
    if (!customer) throw new Error("Customer not found");

    const activity = await tx.activity.create({
      data: {
        tenantId: ctx.tenantId,
        customerId: input.customerId,
        assignedUserId: input.assignedUserId || ctx.userId,
        createdByUserId: ctx.userId,
        type: input.type as ActivityType,
        status: "OPEN",
        priority: input.priority as ActivityPriority,
        subject: input.subject,
        notes: input.notes || null,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
      },
    });

    await tx.customer.update({
      where: { id: input.customerId },
      data: { lastActivityAt: new Date() },
    });

    return activity;
  });
}

export async function updateActivityStatus(
  ctx: AuthContext,
  activityId: string,
  status: ActivityStatus
) {
  requirePermission(ctx, "activities:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.activity.findFirst({
      where: { id: activityId, tenantId: ctx.tenantId },
    });
    if (!existing) throw new Error("Activity not found");

    return tx.activity.update({
      where: { id: activityId },
      data: {
        status,
        completedAt: status === "COMPLETED" ? new Date() : null,
      },
    });
  });
}
