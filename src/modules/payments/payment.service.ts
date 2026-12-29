import { PaymentMethod, Prisma } from "@prisma/client";
import Decimal from "decimal.js";
import { z } from "zod";
import { recordAuditLog } from "@/modules/audit/audit.service";
import type { AuthContext } from "@/modules/auth/session";
import { requirePermission } from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";

export class PaymentError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

export const recordPaymentSchema = z
  .object({
    orderId: z.string().uuid().optional().nullable(),
    externalInvoiceRef: z.string().trim().max(100).optional().or(z.literal("")),
    amount: z.coerce.number().positive("Payment amount must be positive"),
    paymentDate: z.string().min(1, "Payment date is required"),
    method: z
      .enum(["BANK_TRANSFER", "UPI", "CHEQUE", "CASH", "CARD", "OTHER"])
      .default("BANK_TRANSFER"),
    referenceNumber: z.string().trim().max(120).optional().or(z.literal("")),
    notes: z.string().trim().max(1000).optional().or(z.literal("")),
  })
  .refine((v) => Boolean(v.orderId || v.externalInvoiceRef?.trim()), {
    message: "Provide either an Order or an external invoice reference",
  });

export const reversePaymentSchema = z.object({
  reason: z.string().trim().min(3, "Reversal reason is required").max(500),
});

export function sumNetRecordedPayments(
  records: Array<{ amount: string | number }>
): string {
  const total = records.reduce(
    (acc, r) => acc.plus(new Decimal(r.amount)),
    new Decimal(0)
  );
  return total.toFixed(2);
}

export async function listPayments(
  ctx: AuthContext,
  params: { orderId?: string } = {}
) {
  requirePermission(ctx, "payments:read");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const items = await tx.paymentRecord.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(params.orderId ? { orderId: params.orderId } : {}),
      },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            grandTotal: true,
            customer: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
      take: 100,
    });

    const formatted = items.map((p) => ({
      ...p,
      amount: p.amount.toFixed(2),
      paymentDate: p.paymentDate.toISOString().slice(0, 10),
      order: p.order
        ? { ...p.order, grandTotal: p.order.grandTotal.toFixed(2) }
        : null,
    }));

    return {
      items: formatted,
      netTotal: sumNetRecordedPayments(formatted),
    };
  });
}

export async function recordPayment(
  ctx: AuthContext,
  input: z.infer<typeof recordPaymentSchema>
) {
  requirePermission(ctx, "payments:record");

  return withTenantTx(ctx.tenantId, async (tx) => {
    if (input.orderId) {
      const order = await tx.order.findFirst({
        where: { id: input.orderId, tenantId: ctx.tenantId },
        select: { id: true },
      });
      if (!order) throw new PaymentError("Order not found", 404);
    }

    const created = await tx.paymentRecord.create({
      data: {
        tenantId: ctx.tenantId,
        orderId: input.orderId || null,
        externalInvoiceRef: input.externalInvoiceRef || null,
        amount: new Prisma.Decimal(input.amount),
        paymentDate: new Date(input.paymentDate),
        method: input.method as PaymentMethod,
        referenceNumber: input.referenceNumber || null,
        notes: input.notes || null,
        recordedByUserId: ctx.userId,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "PAYMENT_RECORDED",
      entityType: "PaymentRecord",
      entityId: created.id,
      metadata: {
        amount: created.amount.toFixed(2),
        orderId: created.orderId,
        externalInvoiceRef: created.externalInvoiceRef,
      },
    });

    return created;
  });
}

export async function reversePayment(
  ctx: AuthContext,
  paymentId: string,
  reason: string
) {
  requirePermission(ctx, "payments:record");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const original = await tx.paymentRecord.findFirst({
      where: { id: paymentId, tenantId: ctx.tenantId },
    });
    if (!original) throw new PaymentError("Payment record not found", 404);
    if (original.isReversal) {
      throw new PaymentError("Cannot reverse a reversal entry", 400);
    }

    const alreadyReversed = await tx.paymentRecord.findFirst({
      where: { tenantId: ctx.tenantId, reversedPaymentId: original.id },
      select: { id: true },
    });
    if (alreadyReversed) {
      throw new PaymentError("Payment has already been reversed", 409);
    }

    const reversal = await tx.paymentRecord.create({
      data: {
        tenantId: ctx.tenantId,
        orderId: original.orderId,
        externalInvoiceRef: original.externalInvoiceRef,
        amount: original.amount.negated(),
        paymentDate: new Date(),
        method: original.method,
        referenceNumber: original.referenceNumber,
        notes: `Reversal: ${reason}`,
        isReversal: true,
        reversedPaymentId: original.id,
        reversalReason: reason,
        recordedByUserId: ctx.userId,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "PAYMENT_REVERSED",
      entityType: "PaymentRecord",
      entityId: reversal.id,
      metadata: { reversedPaymentId: original.id, reason },
    });

    return reversal;
  });
}
