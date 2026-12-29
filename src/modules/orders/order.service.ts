import { OrderStatus, Prisma } from "@prisma/client";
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
import {
  canTransitionOrder,
  type createDirectOrderSchema,
  type transitionOrderSchema,
} from "./order.schemas";

export class OrderError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "OrderError";
  }
}

export async function listOrders(
  ctx: AuthContext,
  params: { status?: OrderStatus; search?: string; customerId?: string } = {}
) {
  requirePermission(ctx, "orders:read");

  const where: Prisma.OrderWhereInput = { tenantId: ctx.tenantId };
  if (isScopedToAssignedRecords(ctx.role)) {
    where.assignedSalespersonId = ctx.userId;
  }
  if (params.status) where.status = params.status;
  if (params.customerId) where.customerId = params.customerId;
  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { orderNumber: { contains: q, mode: "insensitive" } },
      { customer: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  return withTenantTx(ctx.tenantId, async (tx) => {
    const items = await tx.order.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, customerCode: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return items.map((o) => ({
      ...o,
      subtotal: o.subtotal.toString(),
      totalLineDiscounts: o.totalLineDiscounts.toString(),
      documentDiscountAmount: o.documentDiscountAmount.toString(),
      taxableTotal: o.taxableTotal.toString(),
      totalTax: o.totalTax.toString(),
      grandTotal: o.grandTotal.toString(),
    }));
  });
}

export async function getOrderDetail(ctx: AuthContext, orderId: string) {
  requirePermission(ctx, "orders:read");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, tenantId: ctx.tenantId },
      include: {
        customer: {
          select: { id: true, name: true, customerCode: true, gstin: true },
        },
        sourceQuotation: { select: { id: true, quotationNumber: true } },
        items: { orderBy: { lineNumber: "asc" } },
        statusHistory: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!order) throw new OrderError("Order not found", 404);
    if (
      isScopedToAssignedRecords(ctx.role) &&
      order.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError("You can only view your assigned orders");
    }

    return order;
  });
}

/**
 * Idempotently converts an ACCEPTED quotation into one SUBMITTED order inside a transaction.
 */
export async function convertQuotationToOrder(
  ctx: AuthContext,
  quotationId: string
) {
  requirePermission(ctx, "quotations:convert");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const quotation = await tx.quotation.findFirst({
      where: { id: quotationId, tenantId: ctx.tenantId },
      include: {
        items: { orderBy: { lineNumber: "asc" } },
        convertedOrder: { select: { id: true, orderNumber: true } },
      },
    });

    if (!quotation) throw new OrderError("Quotation not found", 404);
    if (
      isScopedToAssignedRecords(ctx.role) &&
      quotation.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError("You can only convert your assigned quotations");
    }

    if (quotation.convertedOrder) {
      throw new OrderError(
        `Quotation already converted to order ${quotation.convertedOrder.orderNumber}`,
        409
      );
    }

    if (quotation.status !== "ACCEPTED") {
      throw new OrderError(
        "Only ACCEPTED quotations can be converted to an order",
        409
      );
    }

    const orderNumber = await nextSequenceCode(tx, ctx.tenantId, "ORDER");

    const order = await tx.order.create({
      data: {
        tenantId: ctx.tenantId,
        orderNumber,
        customerId: quotation.customerId,
        source: "QUOTATION",
        sourceQuotationId: quotation.id,
        assignedSalespersonId: quotation.assignedSalespersonId,
        createdByUserId: ctx.userId,
        updatedByUserId: ctx.userId,
        status: "SUBMITTED",
        currency: quotation.currency,
        taxMode: quotation.taxMode,
        billingAddressSnapshot:
          quotation.billingAddressSnapshot ?? Prisma.JsonNull,
        shippingAddressSnapshot:
          quotation.shippingAddressSnapshot ?? Prisma.JsonNull,
        subtotal: quotation.subtotal,
        totalLineDiscounts: quotation.totalLineDiscounts,
        documentDiscountType: quotation.documentDiscountType,
        documentDiscountValue: quotation.documentDiscountValue,
        documentDiscountAmount: quotation.documentDiscountAmount,
        taxableTotal: quotation.taxableTotal,
        cgstTotal: quotation.cgstTotal,
        sgstTotal: quotation.sgstTotal,
        igstTotal: quotation.igstTotal,
        totalTax: quotation.totalTax,
        grandTotal: quotation.grandTotal,
        customerNotes: quotation.customerNotes,
        internalNotes: quotation.internalNotes,
        items: {
          create: quotation.items.map((item) => ({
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
            toStatus: "SUBMITTED",
            changedByUserId: ctx.userId,
            reason: `Converted from quotation ${quotation.quotationNumber}`,
          },
        },
      },
    });

    await tx.quotation.update({
      where: { id: quotation.id },
      data: { status: "CONVERTED" },
    });

    await tx.quotationStatusHistory.create({
      data: {
        tenantId: ctx.tenantId,
        quotationId: quotation.id,
        fromStatus: "ACCEPTED",
        toStatus: "CONVERTED",
        changedByUserId: ctx.userId,
        reason: `Converted to order ${order.orderNumber}`,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "QUOTATION_CONVERTED_TO_ORDER",
      entityType: "Order",
      entityId: order.id,
      metadata: {
        orderNumber: order.orderNumber,
        sourceQuotationId: quotation.id,
      },
    });

    return order;
  });
}

export async function createDirectOrder(
  ctx: AuthContext,
  input: z.infer<typeof createDirectOrderSchema>
) {
  requirePermission(ctx, "orders:create");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: input.customerId, tenantId: ctx.tenantId, archivedAt: null },
      include: { addresses: true },
    });
    if (!customer) throw new OrderError("Customer not found", 404);
    if (
      isScopedToAssignedRecords(ctx.role) &&
      customer.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError(
        "You can only create orders for your assigned customers"
      );
    }

    const tenant = await tx.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: { state: true, defaultCurrency: true },
    });

    const billingAddr =
      customer.addresses.find((a) => a.id === input.billingAddressId) ??
      customer.addresses.find((a) => a.isDefaultBilling) ??
      null;
    const shippingAddr =
      customer.addresses.find((a) => a.id === input.shippingAddressId) ??
      customer.addresses.find((a) => a.isDefaultShipping) ??
      billingAddr;
    const buyerState = shippingAddr?.state ?? billingAddr?.state ?? null;

    const canOverride = hasPermission(ctx.role, "pricing:override_line");

    const prepared = await Promise.all(
      input.lines.map(async (line) => {
        const product = await tx.product.findFirst({
          where: { id: line.productId, tenantId: ctx.tenantId, isActive: true },
          include: { unit: { select: { symbol: true } } },
        });
        if (!product) {
          throw new OrderError(`Active product '${line.productId}' not found`, 400);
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
            customer.id,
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
      documentDiscount: input.documentDiscount,
      sellerState: tenant?.state ?? null,
      buyerState,
    });

    const initialStatus: OrderStatus = input.submitImmediately
      ? "SUBMITTED"
      : "DRAFT";
    const orderNumber = await nextSequenceCode(tx, ctx.tenantId, "ORDER");

    const order = await tx.order.create({
      data: {
        tenantId: ctx.tenantId,
        orderNumber,
        customerId: customer.id,
        source: "DIRECT",
        assignedSalespersonId: customer.assignedSalespersonId ?? ctx.userId,
        createdByUserId: ctx.userId,
        updatedByUserId: ctx.userId,
        status: initialStatus,
        requestedDeliveryDate: input.requestedDeliveryDate
          ? new Date(input.requestedDeliveryDate)
          : null,
        currency: tenant?.defaultCurrency || "INR",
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
            toStatus: initialStatus,
            changedByUserId: ctx.userId,
          },
        },
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "ORDER_CREATED",
      entityType: "Order",
      entityId: order.id,
      metadata: { orderNumber: order.orderNumber, status: initialStatus },
    });

    return order;
  });
}

export async function transitionOrderStatus(
  ctx: AuthContext,
  orderId: string,
  input: z.infer<typeof transitionOrderSchema>
) {
  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.order.findFirst({
      where: { id: orderId, tenantId: ctx.tenantId },
    });
    if (!existing) throw new OrderError("Order not found", 404);

    if (!canTransitionOrder(existing.status, input.toStatus)) {
      throw new OrderError(
        `Cannot transition order from ${existing.status} to ${input.toStatus}`,
        409
      );
    }

    // Permission enforcement per transition
    if (input.toStatus === "SUBMITTED") {
      requirePermission(ctx, "orders:create");
    } else if (input.toStatus === "CONFIRMED") {
      requirePermission(ctx, "orders:confirm");
    } else if (
      input.toStatus === "PROCESSING" ||
      input.toStatus === "READY_FOR_DISPATCH" ||
      input.toStatus === "DISPATCHED" ||
      input.toStatus === "DELIVERED"
    ) {
      requirePermission(ctx, "orders:process");
    } else if (input.toStatus === "CANCELLED") {
      if (existing.status === "CONFIRMED") {
        requirePermission(ctx, "orders:cancel_confirmed");
        if (!input.reason?.trim()) {
          throw new OrderError(
            "A cancellation reason is required for confirmed orders",
            400
          );
        }
      } else {
        requirePermission(ctx, "orders:create");
      }
    }

    const updated = await tx.order.update({
      where: { id: orderId },
      data: {
        status: input.toStatus,
        updatedByUserId: ctx.userId,
        ...(input.toStatus === "CANCELLED"
          ? { cancellationReason: input.reason?.trim() || "Cancelled" }
          : {}),
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        tenantId: ctx.tenantId,
        orderId,
        fromStatus: existing.status,
        toStatus: input.toStatus,
        changedByUserId: ctx.userId,
        reason: input.reason?.trim() || null,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: `ORDER_${input.toStatus}`,
      entityType: "Order",
      entityId: orderId,
      metadata: {
        from: existing.status,
        to: input.toStatus,
        reason: input.reason,
      },
    });

    return updated;
  });
}

export async function duplicateOrderAsDraft(ctx: AuthContext, orderId: string) {
  requirePermission(ctx, "orders:create");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const source = await tx.order.findFirst({
      where: { id: orderId, tenantId: ctx.tenantId },
      include: { items: { orderBy: { lineNumber: "asc" } } },
    });
    if (!source) throw new OrderError("Order not found", 404);

    const orderNumber = await nextSequenceCode(tx, ctx.tenantId, "ORDER");

    const copy = await tx.order.create({
      data: {
        tenantId: ctx.tenantId,
        orderNumber,
        customerId: source.customerId,
        source: "DIRECT",
        assignedSalespersonId: source.assignedSalespersonId,
        createdByUserId: ctx.userId,
        updatedByUserId: ctx.userId,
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
            reason: `Duplicated from ${source.orderNumber}`,
          },
        },
      },
    });

    return copy;
  });
}
