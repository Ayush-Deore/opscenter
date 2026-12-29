import { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { discountSpecSchema } from "@/modules/pricing/calculator.schemas";

export const ORDER_STATUS_VALUES = [
  "DRAFT",
  "SUBMITTED",
  "CONFIRMED",
  "PROCESSING",
  "READY_FOR_DISPATCH",
  "DISPATCHED",
  "DELIVERED",
  "CANCELLED",
] as const satisfies readonly OrderStatus[];

export const orderLineInputSchema = z.object({
  productId: z.string().uuid("Product is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unitPriceOverride: z.coerce.number().nonnegative().optional().nullable(),
  priceOverrideReason: z.string().trim().max(200).optional().nullable(),
  discount: discountSpecSchema.optional(),
});

export const createDirectOrderSchema = z.object({
  customerId: z.string().uuid("Customer is required"),
  billingAddressId: z.string().uuid().optional().nullable(),
  shippingAddressId: z.string().uuid().optional().nullable(),
  requestedDeliveryDate: z.string().optional().nullable(),
  submitImmediately: z.boolean().default(false),
  documentDiscount: discountSpecSchema.optional(),
  customerNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  internalNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  lines: z.array(orderLineInputSchema).min(1, "At least one line item is required"),
});

export const transitionOrderSchema = z.object({
  toStatus: z.enum(ORDER_STATUS_VALUES),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
});

export const ALLOWED_ORDER_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  DRAFT: ["SUBMITTED", "CANCELLED"],
  SUBMITTED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY_FOR_DISPATCH"],
  READY_FOR_DISPATCH: ["DISPATCHED"],
  DISPATCHED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getNextOrderStatuses(
  current: OrderStatus
): readonly OrderStatus[] {
  return ALLOWED_ORDER_TRANSITIONS[current] ?? [];
}
