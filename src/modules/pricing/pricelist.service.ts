import { Prisma } from "@prisma/client";
import { z } from "zod";
import { recordAuditLog } from "@/modules/audit/audit.service";
import type { AuthContext } from "@/modules/auth/session";
import { requirePermission } from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";

export const createPriceListSchema = z.object({
  name: z.string().trim().min(2, "Price list name is required").max(100),
  description: z.string().trim().max(400).optional().or(z.literal("")),
});

export const upsertPriceListItemSchema = z.object({
  productId: z.string().uuid(),
  unitPrice: z.coerce.number().nonnegative("Unit price cannot be negative"),
});

export function selectEffectivePrice(
  baseSellingPrice: string,
  priceListUnitPrice?: string | null,
  priceListName?: string | null
): { unitPrice: string; source: "PRICE_LIST" | "BASE_PRICE"; priceListName?: string } {
  if (priceListUnitPrice !== undefined && priceListUnitPrice !== null) {
    return {
      unitPrice: priceListUnitPrice,
      source: "PRICE_LIST",
      priceListName: priceListName ?? undefined,
    };
  }
  return {
    unitPrice: baseSellingPrice,
    source: "BASE_PRICE",
  };
}

export async function listPriceLists(ctx: AuthContext) {
  requirePermission(ctx, "pricing:read");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const lists = await tx.priceList.findMany({
      where: { tenantId: ctx.tenantId },
      include: {
        items: {
          include: {
            product: { select: { id: true, sku: true, name: true, baseSellingPrice: true } },
          },
        },
        _count: { select: { customers: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return lists.map((pl) => ({
      ...pl,
      items: pl.items.map((item) => ({
        ...item,
        unitPrice: item.unitPrice.toString(),
        product: {
          ...item.product,
          baseSellingPrice: item.product.baseSellingPrice.toString(),
        },
      })),
    }));
  });
}

export async function createPriceList(
  ctx: AuthContext,
  input: z.infer<typeof createPriceListSchema>
) {
  requirePermission(ctx, "pricing:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const created = await tx.priceList.create({
      data: {
        tenantId: ctx.tenantId,
        name: input.name,
        description: input.description || null,
      },
    });

    await recordAuditLog(tx, {
      tenantId: ctx.tenantId,
      actorUserId: ctx.userId,
      action: "PRICE_LIST_CREATED",
      entityType: "PriceList",
      entityId: created.id,
      metadata: { name: created.name },
    });

    return created;
  });
}

export async function upsertPriceListItem(
  ctx: AuthContext,
  priceListId: string,
  input: z.infer<typeof upsertPriceListItemSchema>
) {
  requirePermission(ctx, "pricing:manage");

  return withTenantTx(ctx.tenantId, async (tx) => {
    const item = await tx.priceListItem.upsert({
      where: {
        tenantId_priceListId_productId: {
          tenantId: ctx.tenantId,
          priceListId,
          productId: input.productId,
        },
      },
      create: {
        tenantId: ctx.tenantId,
        priceListId,
        productId: input.productId,
        unitPrice: new Prisma.Decimal(input.unitPrice),
      },
      update: {
        unitPrice: new Prisma.Decimal(input.unitPrice),
      },
    });

    return {
      ...item,
      unitPrice: item.unitPrice.toString(),
    };
  });
}

export async function resolveEffectiveUnitPrice(
  tx: Prisma.TransactionClient,
  tenantId: string,
  customerId: string,
  productId: string
) {
  const [customer, product] = await Promise.all([
    tx.customer.findFirst({
      where: { id: customerId, tenantId },
      include: { priceList: { select: { id: true, name: true, isActive: true } } },
    }),
    tx.product.findFirst({
      where: { id: productId, tenantId },
      select: { id: true, baseSellingPrice: true },
    }),
  ]);

  if (!product) {
    throw new Error("Product not found in tenant");
  }

  let priceListUnitPrice: string | null = null;
  let priceListName: string | null = null;

  if (customer?.priceList && customer.priceList.isActive) {
    const plItem = await tx.priceListItem.findFirst({
      where: {
        tenantId,
        priceListId: customer.priceList.id,
        productId,
      },
    });
    if (plItem) {
      priceListUnitPrice = plItem.unitPrice.toString();
      priceListName = customer.priceList.name;
    }
  }

  return selectEffectivePrice(
    product.baseSellingPrice.toString(),
    priceListUnitPrice,
    priceListName
  );
}
