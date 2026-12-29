import { z } from "zod";

export const registerWorkspaceSchema = z.object({
  businessName: z.string().trim().min(2, "Business name must be at least 2 characters").max(120),
  ownerName: z.string().trim().min(2, "Your name must be at least 2 characters").max(100),
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export type RegisterWorkspaceInput = z.infer<typeof registerWorkspaceSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
