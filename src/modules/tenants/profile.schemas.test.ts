import { describe, expect, it } from "vitest";
import { businessProfileSchema } from "./profile.schemas";

describe("business profile validation", () => {
  it("accepts valid Indian GSTIN and PIN code", () => {
    const parsed = businessProfileSchema.parse({
      legalName: "Shree Ganesh Distributors Pvt Ltd",
      displayName: "Shree Ganesh",
      businessEmail: "ops@shreeganesh.in",
      gstin: "27AABCU9603R1ZM",
      pinCode: "400001",
      state: "Maharashtra",
      financialYearStartMonth: 4,
    });
    expect(parsed.gstin).toBe("27AABCU9603R1ZM");
    expect(parsed.pinCode).toBe("400001");
  });

  it("rejects malformed GSTIN and PIN code", () => {
    const res = businessProfileSchema.safeParse({
      legalName: "Test Co",
      displayName: "Test Co",
      gstin: "INVALID-GSTIN",
      pinCode: "000123",
    });
    expect(res.success).toBe(false);
  });
});
