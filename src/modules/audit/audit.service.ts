import { Prisma } from "@prisma/client";

export interface AuditLogInput {
  tenantId: string;
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  requestId?: string | null;
}

/**
 * Appends an immutable audit log entry within the provided transaction or Prisma client.
 */
export async function recordAuditLog(
  tx: Prisma.TransactionClient,
  input: AuditLogInput
) {
  return tx.auditLog.create({
    data: {
      tenantId: input.tenantId,
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata,
      requestId: input.requestId ?? null,
    },
  });
}
