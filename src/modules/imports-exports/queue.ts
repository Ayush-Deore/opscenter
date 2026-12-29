import { Queue } from "bullmq";
import IORedis from "ioredis";
import { recordAuditLog } from "@/modules/audit/audit.service";
import { normalizeBusinessName } from "@/modules/customers/customer.schemas";
import { withTenantTx } from "@/modules/tenants/context";
import { nextSequenceCode } from "@/modules/tenants/sequence.service";
import type {
  CustomerImportRowError,
  ValidatedCustomerRow,
} from "./customer-import";

export interface CustomerImportJobPayload {
  importJobId: string;
  tenantId: string;
  actorUserId: string;
  validRows: ValidatedCustomerRow[];
  initialErrors: CustomerImportRowError[];
  skipInvalidRows: boolean;
}

const globalForRedis = globalThis as unknown as {
  redisConnection: IORedis | undefined;
  importQueue: Queue<CustomerImportJobPayload> | undefined;
};

export function getRedisConnection(): IORedis {
  if (!globalForRedis.redisConnection) {
    globalForRedis.redisConnection = new IORedis(
      process.env.REDIS_URL || "redis://localhost:6379",
      { maxRetriesPerRequest: null }
    );
  }
  return globalForRedis.redisConnection;
}

export function getImportQueue(): Queue<CustomerImportJobPayload> {
  if (!globalForRedis.importQueue) {
    globalForRedis.importQueue = new Queue<CustomerImportJobPayload>(
      "customer-imports",
      { connection: getRedisConnection() }
    );
  }
  return globalForRedis.importQueue;
}

/**
 * Processes a tenant-scoped customer import job inside an RLS-enforced transaction.
 */
export async function processCustomerImportJob(
  payload: CustomerImportJobPayload
) {
  const { importJobId, tenantId, actorUserId, validRows, initialErrors, skipInvalidRows } =
    payload;

  return withTenantTx(tenantId, async (tx) => {
    const job = await tx.importJob.findFirst({
      where: { id: importJobId, tenantId },
    });
    if (!job) {
      throw new Error(`ImportJob ${importJobId} not found for tenant ${tenantId}`);
    }

    await tx.importJob.update({
      where: { id: importJobId },
      data: { status: "PROCESSING" },
    });

    if (initialErrors.length > 0 && !skipInvalidRows) {
      return tx.importJob.update({
        where: { id: importJobId },
        data: {
          status: "FAILED",
          importedRows: 0,
          failedRows: initialErrors.length,
          errorsJson: initialErrors as unknown as object,
          completedAt: new Date(),
        },
      });
    }

    const runtimeErrors: CustomerImportRowError[] = [...initialErrors];
    let importedCount = 0;

    for (const row of validRows) {
      const code =
        row.customerCode?.trim() ||
        (await nextSequenceCode(tx, tenantId, "CUSTOMER"));

      const existing = await tx.customer.findFirst({
        where: { tenantId, customerCode: code },
        select: { id: true },
      });

      if (existing) {
        runtimeErrors.push({
          rowNumber: row.rowNumber,
          message: `Customer code '${code}' already exists`,
        });
        if (!skipInvalidRows) {
          throw new Error(
            `All-or-nothing import aborted at row ${row.rowNumber}: duplicate code '${code}'`
          );
        }
        continue;
      }

      await tx.customer.create({
        data: {
          tenantId,
          customerCode: code,
          name: row.name,
          normalizedName: normalizeBusinessName(row.name),
          customerType: row.customerType,
          primaryContactName: row.primaryContactName || null,
          phone: row.phone || null,
          email: row.email || null,
          gstin: row.gstin || null,
          pan: row.pan || null,
          paymentTerms: row.paymentTerms || null,
          notes: row.notes || null,
          createdByUserId: actorUserId,
        },
      });
      importedCount++;
    }

    const finalStatus =
      runtimeErrors.length > 0 ? "COMPLETED_WITH_ERRORS" : "COMPLETED";

    const updatedJob = await tx.importJob.update({
      where: { id: importJobId },
      data: {
        status: finalStatus,
        importedRows: importedCount,
        failedRows: runtimeErrors.length,
        errorsJson: runtimeErrors as unknown as object,
        completedAt: new Date(),
      },
    });

    await recordAuditLog(tx, {
      tenantId,
      actorUserId,
      action: "CUSTOMERS_IMPORTED",
      entityType: "ImportJob",
      entityId: importJobId,
      metadata: {
        fileName: job.fileName,
        totalRows: job.totalRows,
        importedRows: importedCount,
        failedRows: runtimeErrors.length,
      },
    });

    return updatedJob;
  });
}
