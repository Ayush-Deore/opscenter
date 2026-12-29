import { CustomerStatus, CustomerType, TenantRole } from "@prisma/client";
import { z } from "zod";
import { GSTIN_REGEX, PIN_CODE_REGEX } from "@/modules/tenants/profile.schemas";

export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

export const CUSTOMER_TYPE_VALUES = [
  "RETAILER",
  "DEALER",
  "DISTRIBUTOR",
  "RESELLER",
  "BUSINESS_OTHER",
] as const satisfies readonly CustomerType[];

export const CUSTOMER_STATUS_VALUES = [
  "ACTIVE",
  "INACTIVE",
  "BLOCKED",
] as const satisfies readonly CustomerStatus[];

export function normalizeBusinessName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(pvt|private|ltd|limited|llp|inc|co|company|traders|enterprises)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Masks PAN for roles other than OWNER and ACCOUNTS_EXECUTIVE.
 */
export function maskPanForRole(
  pan: string | null | undefined,
  role: TenantRole
): string | null {
  if (!pan) return null;
  if (role === "OWNER" || role === "ACCOUNTS_EXECUTIVE") {
    return pan;
  }
  if (pan.length !== 10) return "**********";
  return `${pan.slice(0, 5)}****${pan.slice(9)}`;
}

export const createCustomerSchema = z.object({
  customerCode: z.string().trim().max(40).optional().or(z.literal("")),
  name: z.string().trim().min(2, "Customer name is required").max(160),
  customerType: z.enum(CUSTOMER_TYPE_VALUES).default("RETAILER"),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || GSTIN_REGEX.test(v), {
      message: "Invalid GSTIN format",
    })
    .optional()
    .or(z.literal("")),
  pan: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || PAN_REGEX.test(v), {
      message: "Invalid PAN format (expected 10-character PAN)",
    })
    .optional()
    .or(z.literal("")),
  status: z.enum(CUSTOMER_STATUS_VALUES).default("ACTIVE"),
  primaryContactName: z.string().trim().max(100).optional().or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Valid email is required")
    .optional()
    .or(z.literal("")),
  paymentTerms: z.string().trim().max(120).optional().or(z.literal("")),
  creditLimit: z.coerce.number().nonnegative().optional().nullable(),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  leadSource: z.string().trim().max(80).optional().or(z.literal("")),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  assignedSalespersonId: z.string().uuid().optional().nullable().or(z.literal("")),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const createContactSchema = z.object({
  name: z.string().trim().min(2, "Contact name is required").max(100),
  designation: z.string().trim().max(80).optional().or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Valid email is required")
    .optional()
    .or(z.literal("")),
  isPrimary: z.boolean().default(false),
});

export const createAddressSchema = z.object({
  label: z.string().trim().max(60).optional().or(z.literal("")),
  addressLine1: z.string().trim().min(3, "Address line 1 is required").max(200),
  addressLine2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  pinCode: z
    .string()
    .trim()
    .refine((v) => v === "" || PIN_CODE_REGEX.test(v), {
      message: "Invalid 6-digit PIN code",
    })
    .optional()
    .or(z.literal("")),
  country: z.string().trim().min(2).max(60).default("India"),
  isDefaultBilling: z.boolean().default(false),
  isDefaultShipping: z.boolean().default(false),
});
