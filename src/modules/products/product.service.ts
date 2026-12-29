import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { recordAuditLog } from "@/modules/audit/audit.service";
import type { AuthContext } from "@/modules/auth/session";
import { requirePermission } from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";
import type {
  createCategorySchema,
  createProductSchema,
  createUnitSchema,
  updateProductSchema,
} from "./product.schemas";

export class ProductError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "ProductError";
  }
}

const DEFAULT_UNITS = [
  { name: "Piece", symbol: "pcs" },
  { name: "Box", symbol: "box" },
  { name: "Carton", symbol: "ctn" },
  { name: "Packet", symbol: "pkt" },
  { name: "Kilogram", symbol: "kg" },
  { name: "Gram", symbol: "g" },
  { name: "Litre", symbol: "L" },
  { name: "Metre", symbol: "m" },
  { name: "Dozen", symbol: "dz" },
];

export async function ensureDefaultUnits(
  tx: Prisma.TransactionClient,
  tenantId: string
) {
  const count = await tx.unitOfMeasure.count({ where: { tenantId } });
  if (count === 0) {
    await tx.unitOfMeasure.createMany({
      data: DEFAULT_UNITS.map((u) => ({ tenantId, ...u })),
      skipDuplicates: true,
    });
  }
}

export async function listCatalogueMeta(ctx: AuthContext) {
  requirePermission(ctx, "products:read");

  return withTenantTx(ctx.tenantId, async (tx) => {
    await ensureDefaultUnits(tx, ctx.tenantId);

    const [categories, units] = await Promise.all([
      tx.productCategory.findMany({
        where: { tenantId: ctx.tenantId },
        orderBy: { name: "asc" },
      }),
      tx.unitOfMeasure.findMany({
        where: { tenantId: ctx.tenantId },
        orderBy: { name: "asc" },
      }),
    ]);

    return { categories, units };
  });
}

export async function createCategory(
  ctx: AuthContext,
  input: z.infer<typeof createCategorySchema>
) {
  requirePermission(ctx, "products:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.productCategory.findFirst({
      where: { tenantId: ctx.tenantId, name: input.name },
    });
    if (existing) {
      throw new ProductError("Category already exists", 409);
    }
    return tx.productCategory.create({
      data: { tenantId: ctx.tenantId, name: input.name },
    });
  });
}

export async function createUnit(
  ctx: AuthContext,
  input: z.infer<typeof createUnitSchema>
) {
  requirePermission(ctx, "products:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.unitOfMeasure.findFirst({
      where: { tenantId: ctx.tenantId, name: input.name },
    });
    if (existing) {
      throw new ProductError("Unit already exists", 409);
    }
    return tx.unitOfMeasure.create({
      data: { tenantId: ctx.tenantId, name: input.name, symbol: input.symbol },
    });
  });
}

export async function listProducts(
  ctx: AuthContext,
  params: {
    search?: string;
    categoryId?: string;
    activeOnly?: boolean;
    page?: number;
    pageSize?: number;
  } = {}
) {
  requirePermission(ctx, "products:read");

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  const where: Prisma.ProductWhereInput = { tenantId: ctx.tenantId };
  if (params.activeOnly) where.isActive = true;
  if (params.categoryId) where.categoryId = params.categoryId;
  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { brand: { contains: q, mode: "insensitive" } },
      { hsnCode: { contains: q, mode: "insensitive" } },
    ];
  }

  return withTenantTx(ctx.tenantId, async (tx) => {
    const [items, total] = await Promise.all([
      tx.product.findMany({
        where,
        include: { category: true, unit: true },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
      }),
      tx.product.count({ where }),
    ]);

    return {
      items: items.map((p) => ({
        ...p,
        taxRate: p.taxRate.toString(),
        baseSellingPrice: p.baseSellingPrice.toString(),
      })),
      total,
      page,
      pageSize,
    };
  });
}

export async function createProduct(
  ctx: AuthContext,
  input: z.infer<typeof createProductSchema>
) {
  requirePermission(ctx, "products:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.product.findFirst({
      where: { tenantId: ctx.tenantId, sku: input.sku },
      select: { id: true },
    });
    if (existing) {
      throw new ProductError(`SKU '${input.sku}' already exists`, 409);
    }

    const product = await tx.product.create({
      data: {
        tenantId: ctx.tenantId,
        sku: input.sku,
        name: input.name,
        description: input.description || null,
        brand: input.brand || null,
        hsnCode: input.hsnCode || null,
        taxRate: new Prisma.Decimal(input.taxRate),
        baseSellingPrice: new Prisma.Decimal(input.baseSellingPrice),
        minOrderQuantity: input.minOrderQuantity ?? null,
        isActive: input.isActive,
        categoryId: input.categoryId || null,
        unitId: input.unitId,
      },
      include: { category: true, unit: true },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      metadata: { sku: product.sku, name: product.name },
    });

    return {
      ...product,
      taxRate: product.taxRate.toString(),
      baseSellingPrice: product.baseSellingPrice.toString(),
    };
  });
}

export async function updateProduct(
  ctx: AuthContext,
  productId: string,
  input: z.infer<typeof updateProductSchema>
) {
  requirePermission(ctx, "products:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const existing = await tx.product.findFirst({
      where: { id: productId, tenantId: ctx.tenantId },
    });
    if (!existing) throw new ProductError("Product not found", 404);

    const updated = await tx.product.update({
      where: { id: productId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description || null }
          : {}),
        ...(input.brand !== undefined ? { brand: input.brand || null } : {}),
        ...(input.hsnCode !== undefined
          ? { hsnCode: input.hsnCode || null }
          : {}),
        ...(input.taxRate !== undefined
          ? { taxRate: new Prisma.Decimal(input.taxRate) }
          : {}),
        ...(input.baseSellingPrice !== undefined
          ? { baseSellingPrice: new Prisma.Decimal(input.baseSellingPrice) }
          : {}),
        ...(input.minOrderQuantity !== undefined
          ? { minOrderQuantity: input.minOrderQuantity ?? null }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.categoryId !== undefined
          ? { categoryId: input.categoryId || null }
          : {}),
        ...(input.unitId !== undefined ? { unitId: input.unitId } : {}),
      },
      include: { category: true, unit: true },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: updated.id,
    });

    return {
      ...updated,
      taxRate: updated.taxRate.toString(),
      baseSellingPrice: updated.baseSellingPrice.toString(),
    };
  });
}
