import { describe, expect, it } from "vitest";
import { registerWorkspaceSchema, signInSchema } from "./schemas";

describe("auth schemas", () => {
  it("normalizes email to lowercase and trims whitespace", () => {
    const parsed = registerWorkspaceSchema.parse({
      businessName: "  Apex Distributors  ",
      ownerName: "  Riya Patel ",
      email: "  Riya@Apex.IN ",
      password: "StrongPassword123",
    });

    expect(parsed.businessName).toBe("Apex Distributors");
    expect(parsed.ownerName).toBe("Riya Patel");
    expect(parsed.email).toBe("riya@apex.in");
  });

  it("rejects short passwords on registration", () => {
    const result = registerWorkspaceSchema.safeParse({
      businessName: "Apex",
      ownerName: "Riya",
      email: "riya@apex.in",
      password: "short",
    });
    expect(result.success).toBe(false);
  });

  it("validates sign-in payload", () => {
    expect(
      signInSchema.safeParse({ email: "a@b.com", password: "x" }).success
    ).toBe(true);
    expect(
      signInSchema.safeParse({ email: "not-an-email", password: "x" }).success
    ).toBe(false);
  });
});
