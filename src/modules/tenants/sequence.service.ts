import { Prisma, SequenceEntityType } from "@prisma/client";

const DEFAULT_PREFIX: Record<SequenceEntityType, string> = {
  CUSTOMER: "CUST",
  QUOTATION: "QTN",
  ORDER: "ORD",
};

/**
 * Atomically allocates the next tenant-scoped document/record code (e.g. CUST-0001).
 */
export async function nextSequenceCode(
  tx: Prisma.TransactionClient,
  tenantId: string,
  entityType: SequenceEntityType
): Promise<string> {
  const defaultPrefix = DEFAULT_PREFIX[entityType];

  const existing = await tx.tenantSequence.findUnique({
    where: { tenantId_entityType: { tenantId, entityType } },
  });

  if (!existing) {
    const created = await tx.tenantSequence.create({
      data: {
        tenantId,
        entityType,
        prefix: defaultPrefix,
        nextNumber: 2,
      },
    });
    return `${created.prefix}-0001`;
  }

  const updated = await tx.tenantSequence.update({
    where: { id: existing.id },
    data: { nextNumber: { increment: 1 } },
  });

  const allocated = updated.nextNumber - 1;
  return `${updated.prefix}-${String(allocated).padStart(4, "0")}`;
}
