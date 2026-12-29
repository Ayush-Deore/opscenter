import { TenantRole } from "@prisma/client";
import { z } from "zod";

export const TENANT_ROLE_VALUES = [
  "OWNER",
  "SALES_MANAGER",
  "SALES_EXECUTIVE",
  "OPERATIONS_MANAGER",
  "ACCOUNTS_EXECUTIVE",
] as const satisfies readonly TenantRole[];

export const createInviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  name: z.string().trim().min(2, "Name is required").max(100),
  role: z.enum(TENANT_ROLE_VALUES),
});

export const createEmployeeDirectSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  name: z.string().trim().min(2, "Name is required").max(100),
  role: z.enum(TENANT_ROLE_VALUES),
  temporaryPassword: z
    .string()
    .min(8, "Temporary password must be at least 8 characters")
    .max(128),
});

export const updateMemberSchema = z.object({
  role: z.enum(TENANT_ROLE_VALUES).optional(),
  isActive: z.boolean().optional(),
});

export const acceptInviteSchema = z.object({
  token: z.string().trim().min(10, "Invalid invitation token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});
