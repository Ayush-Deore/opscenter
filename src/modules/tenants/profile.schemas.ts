import { z } from "zod";

export const GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const PIN_CODE_REGEX = /^[1-9][0-9]{5}$/;

export const LOGO_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

export const businessProfileSchema = z.object({
  legalName: z.string().trim().min(2, "Legal name is required").max(160),
  displayName: z.string().trim().min(2, "Display name is required").max(120),
  businessEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Valid business email is required")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || GSTIN_REGEX.test(v), {
      message: "Invalid GSTIN format (expected 15-character GSTIN)",
    })
    .optional()
    .or(z.literal("")),
  billingAddress: z.string().trim().max(500).optional().or(z.literal("")),
  state: z.string().trim().max(80).optional().or(z.literal("")),
  pinCode: z
    .string()
    .trim()
    .refine((v) => v === "" || PIN_CODE_REGEX.test(v), {
      message: "Invalid 6-digit PIN code",
    })
    .optional()
    .or(z.literal("")),
  defaultCurrency: z.string().trim().min(3).max(5).default("INR"),
  timezone: z.string().trim().min(2).max(64).default("Asia/Kolkata"),
  financialYearStartMonth: z.coerce.number().int().min(1).max(12).default(4),
  logoDataUrl: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (v.length <= 700_000 && LOGO_DATA_URL_REGEX.test(v)),
      {
        message: "Logo must be a PNG, JPEG, or WebP data URL under 512 KB",
      }
    )
    .optional()
    .or(z.literal("")),
});

export type BusinessProfileInput = z.infer<typeof businessProfileSchema>;
