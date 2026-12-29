import { z } from "zod";

export const createProductSchema = z.object({
  sku: z.string().trim().min(1, "SKU is required").max(60),
  name: z.string().trim().min(2, "Product name is required").max(160),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  brand: z.string().trim().max(80).optional().or(z.literal("")),
  hsnCode: z.string().trim().max(20).optional().or(z.literal("")),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  baseSellingPrice: z.coerce.number().nonnegative("Base price cannot be negative"),
  minOrderQuantity: z.coerce.number().int().positive().optional().nullable(),
  isActive: z.boolean().default(true),
  categoryId: z.string().uuid().optional().nullable().or(z.literal("")),
  unitId: z.string().uuid("Unit of measure is required"),
});

export const updateProductSchema = createProductSchema.partial();

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(80),
});

export const createUnitSchema = z.object({
  name: z.string().trim().min(1, "Unit name is required").max(40),
  symbol: z.string().trim().min(1, "Symbol is required").max(12),
});
