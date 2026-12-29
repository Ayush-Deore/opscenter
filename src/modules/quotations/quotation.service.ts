import { Prisma, QuotationStatus } from "@prisma/client";
import type { z } from "zod";
import { recordAuditLog } from "@/modules/audit/audit.service";
import type { AuthContext } from "@/modules/auth/session";
import {
  ForbiddenError,
  hasPermission,
  isScopedToAssignedRecords,
  requirePermission,
} from "@/modules/permissions/rbac";
import { calculateDocumentTotals } from "@/modules/pricing/calculator";
import { resolveEffectiveUnitPrice } from "@/modules/pricing/pricelist.service";
import { withTenantTx } from "@/modules/tenants/context";
import { nextSequenceCode } from "@/modules/tenants/sequence.service";
import type {
  createQuotationSchema,
  transitionQuotationSchema,
  updateQuotationSchema,
} from "./quotation.schemas";

export class QuotationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "QuotationError";
  }
}

const ALLOWED_TRANSITIONS: Record<QuotationStatus, readonly QuotationStatus[]> = {
  DRAFT: ["SENT", "CANCELLED"],
  SENT: ["ACCEPTED", "REJECTED", "EXPIRED", "CANCELLED"],
  ACCEPTED: ["CONVERTED", "CANCELLED"],
  REJECTED: [],
  EXPIRED: [],
  CONVERTED: [],
  CANCELLED: [],
};

export function canTransitionQuotation(
  from: QuotationStatus,
  to: QuotationStatus
): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

async function resolveAndCalculateLines(
  tx: Prisma.TransactionClient,
  ctx: AuthContext,
  customerId: string,
  buyerState: string | null,
  lines: z.infer<typeof createQuotationSchema>["lines"],
  documentDiscount?: z.infer<typeof createQuotationSchema>["documentDiscount"]
) {
  const tenant = await tx.tenant.findUnique({
    where: { id: ctx.tenantId },
    select: { state: true, defaultCurrency: true },
  });

  const canOverride = hasPermission(ctx.role, "pricing:override_line");

  const prepared = await Promise.all(
    lines.map(async (line) => {
      const product = await tx.product.findFirst({
        where: { id: line.productId, tenantId: ctx.tenantId, isActive: true },
        include: { unit: { select: { symbol: true } } },
      });
      if (!product) {
        throw new QuotationError(
          `Active product '${line.productId}' not found`,
          400
        );
      }

      let unitPrice: string;
      let priceOverrideReason: string | null = null;
      if (
        line.unitPriceOverride !== undefined &&
        line.unitPriceOverride !== null
      ) {
        if (!canOverride) {
          throw new ForbiddenError(
            "Only Owner or Sales Manager can override line unit prices"
          );
        }
        unitPrice = line.unitPriceOverride.toString();
        priceOverrideReason = line.priceOverrideReason?.trim() || "Manual override";
      } else {
        const resolved = await resolveEffectiveUnitPrice(
          tx,
          ctx.tenantId,
          customerId,
          product.id
        );
        unitPrice = resolved.unitPrice;
      }

      return {
        product,
        unitPrice,
        priceOverrideReason,
        quantity: line.quantity,
        discount: line.discount,
      };
    })
  );

  const calc = calculateDocumentTotals({
    lines: prepared.map((p) => ({
      productId: p.product.id,
      quantity: p.quantity,
      unitPrice: p.unitPrice,
      discount: p.discount,
      taxRate: p.product.taxRate.toString(),
    })),
    documentDiscount,
    sellerState: tenant?.state ?? null,
    buyerState,
  });

  return {
    currency: tenant?.defaultCurrency || "INR",
    prepared,
    calc,
  };
}

export async function listQuotations(
  ctx: AuthContext,
  params: { status?: QuotationStatus; search?: string; customerId?: string } = {}
) {
  requirePermission(ctx, "quotations:read");

  const where: Prisma.QuotationWhereInput = { tenantId: ctx.tenantId };
  if (isScopedToAssignedRecords(ctx.role)) {
    where.assignedSalespersonId = ctx.userId;
  }
  if (params.status) where.status = params.status;
  if (params.customerId) where.customerId = params.customerId;
  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { quotationNumber: { contains: q, mode: "insensitive" } },
      { customer: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  return withTenantTx(ctx.tenantId, async (tx) => {
    const items = await tx.quotation.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, customerCode: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return items.map((q) => ({
      ...q,
      subtotal: q.subtotal.toString(),
      totalLineDiscounts: q.totalLineDiscounts.toString(),
      documentDiscountAmount: q.documentDiscountAmount.toString(),
      taxableTotal: q.taxableTotal.toString(),
      totalTax: q.totalTax.toString(),
      grandTotal: q.grandTotal.toString(),
    }));
  });
}

export async function getQuotationDetail(
  ctx: AuthContext,
  quotationId: string
) {
  requirePermission(ctx, "quotations:read");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const q = await tx.quotation.findFirst({
      where: { id: quotationId, tenantId: ctx.tenantId },
      include: {
        customer: {
          select: { id: true, name: true, customerCode: true, gstin: true },
        },
        items: { orderBy: { lineNumber: "asc" } },
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!q) throw new QuotationError("Quotation not found", 404);
    if (
      isScopedToAssignedRecords(ctx.role) &&
      q.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError("You can only view your assigned quotations");
    }

    return q;
  });
}

export async function createQuotation(
  ctx: AuthContext,
  input: z.infer<typeof createQuotationSchema>
) {
  requirePermission(ctx, "quotations:create");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: input.customerId, tenantId: ctx.tenantId, archivedAt: null },
      include: { addresses: true },
    });
    if (!customer) throw new QuotationError("Customer not found", 404);
    if (
      isScopedToAssignedRecords(ctx.role) &&
      customer.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError(
        "You can only create quotations for your assigned customers"
      );
    }

    const billingAddr =
      customer.addresses.find((a) => a.id === input.billingAddressId) ??
      customer.addresses.find((a) => a.isDefaultBilling) ??
      null;
    const shippingAddr =
      customer.addresses.find((a) => a.id === input.shippingAddressId) ??
      customer.addresses.find((a) => a.isDefaultShipping) ??
      billingAddr;

    const buyerState = shippingAddr?.state ?? billingAddr?.state ?? null;

    const { currency, prepared, calc } = await resolveAndCalculateLines(
      tx,
      ctx,
      customer.id,
      buyerState,
      input.lines,
      input.documentDiscount
    );

    const quotationNumber = await nextSequenceCode(tx, ctx.tenantId, "QUOTATION");

    const quotation = await tx.quotation.create({
      data: {
        tenantId: ctx.tenantId,
        quotationNumber,
        customerId: customer.id,
        assignedSalespersonId: customer.assignedSalespersonId ?? ctx.userId,
        createdByUserId: ctx.userId,
        status: "DRAFT",
        validUntil: input.validUntil ? new Date(input.validUntil) : null,
        currency,
        taxMode: calc.taxMode,
        billingAddressSnapshot: billingAddr
          ? (billingAddr as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        shippingAddressSnapshot: shippingAddr
          ? (shippingAddr as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        subtotal: new Prisma.Decimal(calc.subtotal),
        totalLineDiscounts: new Prisma.Decimal(calc.totalLineDiscounts),
        documentDiscountType: calc.documentDiscountType,
        documentDiscountValue: new Prisma.Decimal(calc.documentDiscountValue),
        documentDiscountAmount: new Prisma.Decimal(calc.documentDiscountAmount),
        taxableTotal: new Prisma.Decimal(calc.taxableTotal),
        cgstTotal: new Prisma.Decimal(calc.cgstTotal),
        sgstTotal: new Prisma.Decimal(calc.sgstTotal),
        igstTotal: new Prisma.Decimal(calc.igstTotal),
        totalTax: new Prisma.Decimal(calc.totalTax),
        grandTotal: new Prisma.Decimal(calc.grandTotal),
        termsAndConditions: input.termsAndConditions || null,
        customerNotes: input.customerNotes || null,
        internalNotes: input.internalNotes || null,
        items: {
          create: calc.lines.map((cl, idx) => ({
            tenantId: ctx.tenantId,
            productId: prepared[idx].product.id,
            lineNumber: idx + 1,
            skuSnapshot: prepared[idx].product.sku,
            productNameSnapshot: prepared[idx].product.name,
            unitSymbolSnapshot: prepared[idx].product.unit.symbol,
            hsnCodeSnapshot: prepared[idx].product.hsnCode,
            quantity: new Prisma.Decimal(cl.quantity),
            unitPrice: new Prisma.Decimal(cl.unitPrice),
            priceOverrideReason: prepared[idx].priceOverrideReason,
            discountType: cl.lineDiscountType,
            discountValue: new Prisma.Decimal(cl.lineDiscountValue),
            discountAmount: new Prisma.Decimal(cl.lineDiscountAmount),
            allocatedDocDiscount: new Prisma.Decimal(cl.allocatedDocDiscount),
            taxableAmount: new Prisma.Decimal(cl.taxableAmount),
            taxRate: new Prisma.Decimal(cl.taxRate),
            taxAmount: new Prisma.Decimal(cl.taxAmount),
            cgstAmount: new Prisma.Decimal(cl.cgstAmount),
            sgstAmount: new Prisma.Decimal(cl.sgstAmount),
            igstAmount: new Prisma.Decimal(cl.igstAmount),
            lineTotal: new Prisma.Decimal(cl.lineTotal),
          })),
        },
        statusHistory: {
          create: {
            tenantId: ctx.tenantId,
            fromStatus: null,
            toStatus: "DRAFT",
            changedByUserId: ctx.userId,
          },
        },
      },
      include: { items: true },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "QUOTATION_CREATED",
      entityType: "Quotation",
      entityId: quotation.id,
      metadata: {
        quotationNumber: quotation.quotationNumber,
        grandTotal: calc.grandTotal,
      },
    });

    return quotation;
  });
}

export async function updateDraftQuotation(
  ctx: AuthContext,
  quotationId: string,
  input: z.infer<typeof updateQuotationSchema>
) {
  requirePermission(ctx, "quotations:update");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.quotation.findFirst({
      where: { id: quotationId, tenantId: ctx.tenantId },
      include: { customer: { include: { addresses: true } } },
    });
    if (!existing) throw new QuotationError("Quotation not found", 404);
    if (existing.status !== "DRAFT") {
      throw new QuotationError(
        "Issued quotations are locked. Use 'Duplicate as Draft' to revise.",
        409
      );
    }
    if (
      isScopedToAssignedRecords(ctx.role) &&
      existing.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError("You can only edit your assigned quotations");
    }

    if (input.lines) {
      const shippingSnap = existing.shippingAddressSnapshot as { state?: string } | null;
      const { calc, prepared } = await resolveAndCalculateLines(
        tx,
        ctx,
        existing.customerId,
        shippingSnap?.state ?? null,
        input.lines,
        input.documentDiscount
      );

      await tx.quotationItem.deleteMany({
        where: { tenantId: ctx.tenantId, quotationId },
      });

      return tx.quotation.update({
        where: { id: quotationId },
        data: {
          validUntil: input.validUntil ? new Date(input.validUntil) : existing.validUntil,
          termsAndConditions:
            input.termsAndConditions !== undefined
              ? input.termsAndConditions || null
              : existing.termsAndConditions,
          customerNotes:
            input.customerNotes !== undefined
              ? input.customerNotes || null
              : existing.customerNotes,
          internalNotes:
            input.internalNotes !== undefined
              ? input.internalNotes || null
              : existing.internalNotes,
          taxMode: calc.taxMode,
          subtotal: new Prisma.Decimal(calc.subtotal),
          totalLineDiscounts: new Prisma.Decimal(calc.totalLineDiscounts),
          documentDiscountType: calc.documentDiscountType,
          documentDiscountValue: new Prisma.Decimal(calc.documentDiscountValue),
          documentDiscountAmount: new Prisma.Decimal(calc.documentDiscountAmount),
          taxableTotal: new Prisma.Decimal(calc.taxableTotal),
          cgstTotal: new Prisma.Decimal(calc.cgstTotal),
          sgstTotal: new Prisma.Decimal(calc.sgstTotal),
          igstTotal: new Prisma.Decimal(calc.igstTotal),
          totalTax: new Prisma.Decimal(calc.totalTax),
          grandTotal: new Prisma.Decimal(calc.grandTotal),
          items: {
            create: calc.lines.map((cl, idx) => ({
              tenantId: ctx.tenantId,
              productId: prepared[idx].product.id,
              lineNumber: idx + 1,
              skuSnapshot: prepared[idx].product.sku,
              productNameSnapshot: prepared[idx].product.name,
              unitSymbolSnapshot: prepared[idx].product.unit.symbol,
              hsnCodeSnapshot: prepared[idx].product.hsnCode,
              quantity: new Prisma.Decimal(cl.quantity),
              unitPrice: new Prisma.Decimal(cl.unitPrice),
              priceOverrideReason: prepared[idx].priceOverrideReason,
              discountType: cl.lineDiscountType,
              discountValue: new Prisma.Decimal(cl.lineDiscountValue),
              discountAmount: new Prisma.Decimal(cl.lineDiscountAmount),
              allocatedDocDiscount: new Prisma.Decimal(cl.allocatedDocDiscount),
              taxableAmount: new Prisma.Decimal(cl.taxableAmount),
              taxRate: new Prisma.Decimal(cl.taxRate),
              taxAmount: new Prisma.Decimal(cl.taxAmount),
              cgstAmount: new Prisma.Decimal(cl.cgstAmount),
              sgstAmount: new Prisma.Decimal(cl.sgstAmount),
              igstAmount: new Prisma.Decimal(cl.igstAmount),
              lineTotal: new Prisma.Decimal(cl.lineTotal),
            })),
          },
        },
        include: { items: { orderBy: { lineNumber: "asc" } } },
      });
    }

    return tx.quotation.update({
      where: { id: quotationId },
      data: {
        validUntil: input.validUntil ? new Date(input.validUntil) : existing.validUntil,
        termsAndConditions:
          input.termsAndConditions !== undefined
            ? input.termsAndConditions || null
            : existing.termsAndConditions,
        customerNotes:
          input.customerNotes !== undefined
            ? input.customerNotes || null
            : existing.customerNotes,
        internalNotes:
          input.internalNotes !== undefined
            ? input.internalNotes || null
            : existing.internalNotes,
      },
      include: { items: { orderBy: { lineNumber: "asc" } } },
    });
  });
}

export async function transitionQuotationStatus(
  ctx: AuthContext,
  quotationId: string,
  input: z.infer<typeof transitionQuotationSchema>
) {
  requirePermission(
    ctx,
    input.toStatus === "SENT" ? "quotations:issue" : "quotations:update"
  );

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.quotation.findFirst({
      where: { id: quotationId, tenantId: ctx.tenantId },
    });
    if (!existing) throw new QuotationError("Quotation not found", 404);

    if (!canTransitionQuotation(existing.status, input.toStatus)) {
      throw new QuotationError(
        `Cannot transition quotation from ${existing.status} to ${input.toStatus}`,
        409
      );
    }

    const updated = await tx.quotation.update({
      where: { id: quotationId },
      data: {
        status: input.toStatus,
        ...(input.toStatus === "SENT" ? { issueDate: new Date() } : {}),
      },
    });

    await tx.quotationStatusHistory.create({
      data: {
        tenantId: ctx.tenantId,
        quotationId,
        fromStatus: existing.status,
        toStatus: input.toStatus,
        changedByUserId: ctx.userId,
        reason: input.reason || null,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: `QUOTATION_${input.toStatus}`,
      entityType: "Quotation",
      entityId: quotationId,
      metadata: { from: existing.status, to: input.toStatus, reason: input.reason },
    });

    return updated;
  });
}

export async function duplicateQuotationAsDraft(
  ctx: AuthContext,
  quotationId: string
) {
  requirePermission(ctx, "quotations:create");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const source = await tx.quotation.findFirst({
      where: { id: quotationId, tenantId: ctx.tenantId },
      include: { items: { orderBy: { lineNumber: "asc" } } },
    });
    if (!source) throw new QuotationError("Quotation not found", 404);

    const quotationNumber = await nextSequenceCode(tx, ctx.tenantId, "QUOTATION");

    const copy = await tx.quotation.create({
      data: {
        tenantId: ctx.tenantId,
        quotationNumber,
        customerId: source.customerId,
        assignedSalespersonId: source.assignedSalespersonId,
        createdByUserId: ctx.userId,
        status: "DRAFT",
        currency: source.currency,
        taxMode: source.taxMode,
        billingAddressSnapshot:
          source.billingAddressSnapshot ?? Prisma.JsonNull,
        shippingAddressSnapshot:
          source.shippingAddressSnapshot ?? Prisma.JsonNull,
        subtotal: source.subtotal,
        totalLineDiscounts: source.totalLineDiscounts,
        documentDiscountType: source.documentDiscountType,
        documentDiscountValue: source.documentDiscountValue,
        documentDiscountAmount: source.documentDiscountAmount,
        taxableTotal: source.taxableTotal,
        cgstTotal: source.cgstTotal,
        sgstTotal: source.sgstTotal,
        igstTotal: source.igstTotal,
        totalTax: source.totalTax,
        grandTotal: source.grandTotal,
        termsAndConditions: source.termsAndConditions,
        customerNotes: source.customerNotes,
        internalNotes: source.internalNotes,
        items: {
          create: source.items.map((item) => ({
            tenantId: ctx.tenantId,
            productId: item.productId,
            lineNumber: item.lineNumber,
            skuSnapshot: item.skuSnapshot,
            productNameSnapshot: item.productNameSnapshot,
            unitSymbolSnapshot: item.unitSymbolSnapshot,
            hsnCodeSnapshot: item.hsnCodeSnapshot,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            priceOverrideReason: item.priceOverrideReason,
            discountType: item.discountType,
            discountValue: item.discountValue,
            discountAmount: item.discountAmount,
            allocatedDocDiscount: item.allocatedDocDiscount,
            taxableAmount: item.taxableAmount,
            taxRate: item.taxRate,
            taxAmount: item.taxAmount,
            cgstAmount: item.cgstAmount,
            sgstAmount: item.sgstAmount,
            igstAmount: item.igstAmount,
            lineTotal: item.lineTotal,
          })),
        },
        statusHistory: {
          create: {
            tenantId: ctx.tenantId,
            fromStatus: null,
            toStatus: "DRAFT",
            changedByUserId: ctx.userId,
            reason: `Duplicated from ${source.quotationNumber}`,
          },
        },
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "QUOTATION_DUPLICATED",
      entityType: "Quotation",
      entityId: copy.id,
      metadata: { sourceQuotationId: source.id, newNumber: copy.quotationNumber },
    });

    return copy;
  });
}
