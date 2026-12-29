import { describe, expect, it } from "vitest";
import {
  createCustomerSchema,
  maskPanForRole,
  normalizeBusinessName,
} from "./customer.schemas";

describe("customer schemas & helpers", () => {
  it("normalizes business names for duplicate detection", () => {
    expect(normalizeBusinessName("Shree Ganesh Traders Pvt. Ltd.")).toBe(
      "shree ganesh"
    );
    expect(normalizeBusinessName("Shree Ganesh Enterprises")).toBe(
      "shree ganesh"
    );
  });

  it("masks PAN for non-owner and non-accounts roles", () => {
    expect(maskPanForRole("ABCDE1234F", "OWNER")).toBe("ABCDE1234F");
    expect(maskPanForRole("ABCDE1234F", "ACCOUNTS_EXECUTIVE")).toBe("ABCDE1234F");
    expect(maskPanForRole("ABCDE1234F", "SALES_EXECUTIVE")).toBe("ABCDE****F");
    expect(maskPanForRole("ABCDE1234F", "SALES_MANAGER")).toBe("ABCDE****F");
  });

  it("validates PAN and GSTIN formats", () => {
    expect(
      createCustomerSchema.safeParse({
        name: "Metro Mart",
        pan: "ABCDE1234F",
        gstin: "27AABCU9603R1ZM",
      }).success
    ).toBe(true);

    expect(
      createCustomerSchema.safeParse({
        name: "Metro Mart",
        pan: "BADPAN",
      }).success
    ).toBe(false);
  });
});
