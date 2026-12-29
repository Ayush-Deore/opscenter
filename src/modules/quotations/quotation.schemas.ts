import { QuotationStatus } from "@prisma/client";
import { z } from "zod";
import { discountSpecSchema } from "@/modules/pricing/calculator.schemas";

export const QUOTATION_STATUS_VALUES = [
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
  "CONVERTED",
  "CANCELLED",
] as const satisfies readonly QuotationStatus[];

export const quotationLineInputSchema = z.object({
  productId: z.string().uuid("Product is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unitPriceOverride: z.coerce.number().nonnegative().optional().nullable(),
  priceOverrideReason: z.string().trim().max(200).optional().nullable(),
  discount: discountSpecSchema.optional(),
});

export const createQuotationSchema = z.object({
  customerId: z.string().uuid("Customer is required"),
  billingAddressId: z.string().uuid().optional().nullable(),
  shippingAddressId: z.string().uuid().optional().nullable(),
  validUntil: z.string().optional().nullable(),
  documentDiscount: discountSpecSchema.optional(),
  termsAndConditions: z.string().trim().max(4000).optional().or(z.literal("")),
  customerNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  internalNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  lines: z.array(quotationLineInputSchema).min(1, "At least one line item is required"),
});

export const updateQuotationSchema = createQuotationSchema.partial().extend({
  lines: z.array(quotationLineInputSchema).min(1).optional(),
});

export const transitionQuotationSchema = z.object({
  toStatus: z.enum(QUOTATION_STATUS_VALUES),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
});
