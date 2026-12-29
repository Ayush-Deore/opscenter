import { CustomerStatus, CustomerType, Prisma } from "@prisma/client";
import type { z } from "zod";
import { recordAuditLog } from "@/modules/audit/audit.service";
import type { AuthContext } from "@/modules/auth/session";
import {
  ForbiddenError,
  isScopedToAssignedRecords,
  requirePermission,
} from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";
import { nextSequenceCode } from "@/modules/tenants/sequence.service";
import {
  createAddressSchema,
  createContactSchema,
  createCustomerSchema,
  maskPanForRole,
  normalizeBusinessName,
  updateCustomerSchema,
} from "./customer.schemas";

export class CustomerError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "CustomerError";
  }
}

export interface ListCustomersParams {
  search?: string;
  type?: CustomerType;
  status?: CustomerStatus;
  salespersonId?: string;
  tag?: string;
  page?: number;
  pageSize?: number;
}

export async function listCustomers(
  ctx: AuthContext,
  params: ListCustomersParams = {}
) {
  requirePermission(ctx, "customers:read");

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  const where: Prisma.CustomerWhereInput = {
    tenantId: ctx.tenantId,
    archivedAt: null,
  };

  if (isScopedToAssignedRecords(ctx.role)) {
    where.assignedSalespersonId = ctx.userId;
  } else if (params.salespersonId) {
    where.assignedSalespersonId = params.salespersonId;
  }

  if (params.type) where.customerType = params.type;
  if (params.status) where.status = params.status;
  if (params.tag) where.tags = { has: params.tag };

  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { customerCode: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { gstin: { contains: q, mode: "insensitive" } },
    ];
  }

  return withTenantTx(ctx.tenantId, async (tx) => {
    const [items, total] = await Promise.all([
      tx.customer.findMany({
        where,
        include: {
          assignedSalesperson: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
      }),
      tx.customer.count({ where }),
    ]);

    return {
      items: items.map((c) => ({
        ...c,
        pan: maskPanForRole(c.pan, ctx.role),
        creditLimit: c.creditLimit ? c.creditLimit.toString() : null,
      })),
      total,
      page,
      pageSize,
    };
  });
}

export async function getCustomer360(ctx: AuthContext, customerId: string) {
  requirePermission(ctx, "customers:read");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: customerId, tenantId: ctx.tenantId },
      include: {
        assignedSalesperson: { select: { id: true, name: true, email: true } },
        contacts: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
        addresses: {
          orderBy: [
            { isDefaultBilling: "desc" },
            { isDefaultShipping: "desc" },
            { createdAt: "asc" },
          ],
        },
      },
    });

    if (!customer) {
      throw new CustomerError("Customer not found", 404);
    }

    if (
      isScopedToAssignedRecords(ctx.role) &&
      customer.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError("You can only view your assigned customers");
    }

    return {
      ...customer,
      pan: maskPanForRole(customer.pan, ctx.role),
      creditLimit: customer.creditLimit ? customer.creditLimit.toString() : null,
    };
  });
}

export async function createCustomer(
  ctx: AuthContext,
  input: z.infer<typeof createCustomerSchema>
) {
  requirePermission(ctx, "customers:create");

  const normalizedName = normalizeBusinessName(input.name);
  const assignedSalespersonId = isScopedToAssignedRecords(ctx.role)
    ? ctx.userId
    : input.assignedSalespersonId || null;

  return withTenantTx(ctx.tenantId, async (tx) => {
    const code =
      input.customerCode?.trim() ||
      (await nextSequenceCode(tx, ctx.tenantId, "CUSTOMER"));

    const existingCode = await tx.customer.findFirst({
      where: { tenantId: ctx.tenantId, customerCode: code },
      select: { id: true },
    });
    if (existingCode) {
      throw new CustomerError(
        `Customer code '${code}' already exists in this workspace`,
        409
      );
    }

    // Duplicate detection warnings (never auto-merge)
    const duplicateOr: Prisma.CustomerWhereInput[] = [];
    if (input.gstin) duplicateOr.push({ gstin: input.gstin });
    if (input.phone) duplicateOr.push({ phone: input.phone });
    if (normalizedName) duplicateOr.push({ normalizedName });

    const duplicateCandidates =
      duplicateOr.length > 0
        ? await tx.customer.findMany({
            where: {
              tenantId: ctx.tenantId,
              archivedAt: null,
              OR: duplicateOr,
            },
            select: { id: true, customerCode: true, name: true, gstin: true, phone: true },
            take: 5,
          })
        : [];

    const customer = await tx.customer.create({
      data: {
        tenantId: ctx.tenantId,
        customerCode: code,
        name: input.name,
        normalizedName,
        customerType: input.customerType,
        gstin: input.gstin || null,
        pan: input.pan || null,
        status: input.status,
        primaryContactName: input.primaryContactName || null,
        phone: input.phone || null,
        email: input.email || null,
        paymentTerms: input.paymentTerms || null,
        creditLimit:
          input.creditLimit !== undefined && input.creditLimit !== null
            ? new Prisma.Decimal(input.creditLimit)
            : null,
        notes: input.notes || null,
        leadSource: input.leadSource || null,
        tags: input.tags ?? [],
        assignedSalespersonId,
        createdByUserId: ctx.userId,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "CUSTOMER_CREATED",
      entityType: "Customer",
      entityId: customer.id,
      metadata: { customerCode: customer.customerCode, name: customer.name },
    });

    return {
      customer: {
        ...customer,
        pan: maskPanForRole(customer.pan, ctx.role),
        creditLimit: customer.creditLimit ? customer.creditLimit.toString() : null,
      },
      duplicateWarnings: duplicateCandidates,
    };
  });
}

export async function updateCustomer(
  ctx: AuthContext,
  customerId: string,
  input: z.infer<typeof updateCustomerSchema>
) {
  requirePermission(ctx, "customers:update");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.customer.findFirst({
      where: { id: customerId, tenantId: ctx.tenantId },
    });
    if (!existing) {
      throw new CustomerError("Customer not found", 404);
    }

    if (
      isScopedToAssignedRecords(ctx.role) &&
      existing.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError("You can only edit your assigned customers");
    }

    const updated = await tx.customer.update({
      where: { id: customerId },
      data: {
        ...(input.name !== undefined
          ? {
              name: input.name,
              normalizedName: normalizeBusinessName(input.name),
            }
          : {}),
        ...(input.customerType !== undefined
          ? { customerType: input.customerType }
          : {}),
        ...(input.gstin !== undefined ? { gstin: input.gstin || null } : {}),
        ...(input.pan !== undefined ? { pan: input.pan || null } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.primaryContactName !== undefined
          ? { primaryContactName: input.primaryContactName || null }
          : {}),
        ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
        ...(input.email !== undefined ? { email: input.email || null } : {}),
        ...(input.paymentTerms !== undefined
          ? { paymentTerms: input.paymentTerms || null }
          : {}),
        ...(input.creditLimit !== undefined
          ? {
              creditLimit:
                input.creditLimit !== null
                  ? new Prisma.Decimal(input.creditLimit)
                  : null,
            }
          : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
        ...(input.leadSource !== undefined
          ? { leadSource: input.leadSource || null }
          : {}),
        ...(input.tags !== undefined ? { tags: input.tags } : {}),
        ...(!isScopedToAssignedRecords(ctx.role) &&
        input.assignedSalespersonId !== undefined
          ? { assignedSalespersonId: input.assignedSalespersonId || null }
          : {}),
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "CUSTOMER_UPDATED",
      entityType: "Customer",
      entityId: updated.id,
    });

    return {
      ...updated,
      pan: maskPanForRole(updated.pan, ctx.role),
      creditLimit: updated.creditLimit ? updated.creditLimit.toString() : null,
    };
  });
}

export async function archiveCustomer(ctx: AuthContext, customerId: string) {
  requirePermission(ctx, "customers:archive");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.customer.findFirst({
      where: { id: customerId, tenantId: ctx.tenantId },
    });
    if (!existing) throw new CustomerError("Customer not found", 404);

    await tx.customer.update({
      where: { id: customerId },
      data: { archivedAt: new Date(), status: "INACTIVE" },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "CUSTOMER_ARCHIVED",
      entityType: "Customer",
      entityId: customerId,
    });

    return { ok: true };
  });
}

export async function addCustomerContact(
  ctx: AuthContext,
  customerId: string,
  input: z.infer<typeof createContactSchema>
) {
  requirePermission(ctx, "customers:update");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: customerId, tenantId: ctx.tenantId },
    });
    if (!customer) throw new CustomerError("Customer not found", 404);
    if (
      isScopedToAssignedRecords(ctx.role) &&
      customer.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError("You can only edit your assigned customers");
    }

    if (input.isPrimary) {
      await tx.customerContact.updateMany({
        where: { tenantId: ctx.tenantId, customerId },
        data: { isPrimary: false },
      });
    }

    return tx.customerContact.create({
      data: {
        tenantId: ctx.tenantId,
        customerId,
        name: input.name,
        designation: input.designation || null,
        phone: input.phone || null,
        email: input.email || null,
        isPrimary: input.isPrimary,
      },
    });
  });
}

export async function addCustomerAddress(
  ctx: AuthContext,
  customerId: string,
  input: z.infer<typeof createAddressSchema>
) {
  requirePermission(ctx, "customers:update");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: customerId, tenantId: ctx.tenantId },
    });
    if (!customer) throw new CustomerError("Customer not found", 404);
    if (
      isScopedToAssignedRecords(ctx.role) &&
      customer.assignedSalespersonId !== ctx.userId
    ) {
      throw new ForbiddenError("You can only edit your assigned customers");
    }

    if (input.isDefaultBilling) {
      await tx.customerAddress.updateMany({
        where: { tenantId: ctx.tenantId, customerId },
        data: { isDefaultBilling: false },
      });
    }
    if (input.isDefaultShipping) {
      await tx.customerAddress.updateMany({
        where: { tenantId: ctx.tenantId, customerId },
        data: { isDefaultShipping: false },
      });
    }

    return tx.customerAddress.create({
      data: {
        tenantId: ctx.tenantId,
        customerId,
        label: input.label || null,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2 || null,
        city: input.city,
        state: input.state,
        pinCode: input.pinCode || null,
        country: input.country,
        isDefaultBilling: input.isDefaultBilling,
        isDefaultShipping: input.isDefaultShipping,
      },
    });
  });
}
