import { OrderStatus, Prisma } from "@prisma/client";
import Decimal from "decimal.js";
import type { AuthContext } from "@/modules/auth/session";
import {
  isScopedToAssignedRecords,
  requirePermission,
} from "@/modules/permissions/rbac";
import { withTenantTx } from "@/modules/tenants/context";

export const CONFIRMED_ORDER_STATUSES: readonly OrderStatus[] = [
  "CONFIRMED",
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "DISPATCHED",
  "DELIVERED",
];

export function formatTenantMoney(
  amount: string | number,
  currency: string = "INR"
): string {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${currency} ${safe.toFixed(2)}`;
  }
}

export function computeConversionRate(
  totalQuotations: number,
  acceptedOrConverted: number
): string | null {
  if (totalQuotations <= 0) return null;
  return new Decimal(acceptedOrConverted)
    .div(totalQuotations)
    .mul(100)
    .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
    .toFixed(1);
}

export async function getDashboardMetrics(
  ctx: AuthContext,
  range: { from?: Date; to?: Date } = {}
) {
  requirePermission(ctx, "dashboard:read");

  const to = range.to ?? new Date();
  const from =
    range.from ?? new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);

  const scopedToUser = isScopedToAssignedRecords(ctx.role);

  return withTenantTx(ctx.tenantId, async (tx) => {
    const tenant = await tx.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: { defaultCurrency: true, timezone: true },
    });
    const currency = tenant?.defaultCurrency || "INR";

    const orderWhere: Prisma.OrderWhereInput = {
      tenantId: ctx.tenantId,
      orderDate: { gte: from, lte: to },
      ...(scopedToUser ? { assignedSalespersonId: ctx.userId } : {}),
    };

    const quotationWhere: Prisma.QuotationWhereInput = {
      tenantId: ctx.tenantId,
      createdAt: { gte: from, lte: to },
      ...(scopedToUser ? { assignedSalespersonId: ctx.userId } : {}),
    };

    const customerWhere: Prisma.CustomerWhereInput = {
      tenantId: ctx.tenantId,
      archivedAt: null,
      createdAt: { gte: from, lte: to },
      ...(scopedToUser ? { assignedSalespersonId: ctx.userId } : {}),
    };

    const [
      ordersCount,
      confirmedAgg,
      ordersByStatusRaw,
      newCustomersCount,
      quotationsCount,
      acceptedOrConvertedCount,
      recentOrders,
      topCustomersRaw,
    ] = await Promise.all([
      tx.order.count({ where: orderWhere }),
      tx.order.aggregate({
        where: {
          ...orderWhere,
          status: { in: [...CONFIRMED_ORDER_STATUSES] },
        },
        _sum: { grandTotal: true },
      }),
      tx.order.groupBy({
        by: ["status"],
        where: orderWhere,
        _count: { _all: true },
      }),
      tx.customer.count({ where: customerWhere }),
      tx.quotation.count({ where: quotationWhere }),
      tx.quotation.count({
        where: {
          ...quotationWhere,
          status: { in: ["ACCEPTED", "CONVERTED"] },
        },
      }),
      tx.order.findMany({
        where: orderWhere,
        include: {
          customer: { select: { id: true, name: true } },
        },
        orderBy: { orderDate: "desc" },
        take: 5,
      }),
      !scopedToUser
        ? tx.order.groupBy({
            by: ["customerId"],
            where: {
              ...orderWhere,
              status: { in: [...CONFIRMED_ORDER_STATUSES] },
            },
            _sum: { grandTotal: true },
            orderBy: { _sum: { grandTotal: "desc" } },
            take: 5,
          })
        : Promise.resolve([]),
    ]);

    const customerIds = topCustomersRaw.map((t) => t.customerId);
    const customerMap = new Map<string, string>();
    if (customerIds.length > 0) {
      const custRows = await tx.customer.findMany({
        where: { tenantId: ctx.tenantId, id: { in: customerIds } },
        select: { id: true, name: true },
      });
      for (const c of custRows) customerMap.set(c.id, c.name);
    }

    const confirmedOrderValue = confirmedAgg._sum.grandTotal
      ? confirmedAgg._sum.grandTotal.toFixed(2)
      : "0.00";

    return {
      role: ctx.role,
      currency,
      range: { from: from.toISOString(), to: to.toISOString() },
      ordersCount,
      confirmedOrderValue,
      newCustomersCount,
      quotationsCount,
      acceptedOrConvertedCount,
      conversionRate: computeConversionRate(
        quotationsCount,
        acceptedOrConvertedCount
      ),
      ordersByStatus: ordersByStatusRaw.map((g) => ({
        status: g.status,
        count: g._count._all,
      })),
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        customerName: o.customer.name,
        grandTotal: o.grandTotal.toFixed(2),
        orderDate: o.orderDate.toISOString(),
      })),
      topCustomers: topCustomersRaw.map((t) => ({
        customerId: t.customerId,
        customerName: customerMap.get(t.customerId) || "Customer",
        orderValue: t._sum.grandTotal ? t._sum.grandTotal.toFixed(2) : "0.00",
      })),
    };
  });
}
