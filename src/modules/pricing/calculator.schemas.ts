import { z } from "zod";

export const discountSpecSchema = z.object({
  type: z.enum(["NONE", "PERCENT", "FIXED"]).default("NONE"),
  value: z.coerce.number().nonnegative().default(0),
});

export const calculatePreviewSchema = z.object({
  customerId: z.string().uuid("Customer is required"),
  buyerState: z.string().trim().max(80).optional().nullable(),
  documentDiscount: discountSpecSchema.optional(),
  lines: z
    .array(
      z.object({
        productId: z.string().uuid("Product is required"),
        quantity: z.coerce.number().positive("Quantity must be greater than 0"),
        unitPriceOverride: z.coerce.number().nonnegative().optional().nullable(),
        overrideReason: z.string().trim().max(200).optional().nullable(),
        discount: discountSpecSchema.optional(),
      })
    )
    .min(1, "At least one line item is required"),
});
