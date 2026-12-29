import { describe, expect, it } from "vitest";
import { buildTenantSlug, withTenantTx } from "./context";

describe("tenant context", () => {
  it("builds clean URL-safe tenant slugs", () => {
    expect(buildTenantSlug("Shree Ganesh Traders Pvt. Ltd.", "a1b2")).toBe(
      "shree-ganesh-traders-pvt-ltd-a1b2"
    );
    expect(buildTenantSlug("   ", "ff00")).toBe("workspace-ff00");
  });

  it("rejects non-UUID tenantId before opening a transaction", async () => {
    await expect(withTenantTx("not-a-uuid", async () => true)).rejects.toThrow(
      "Invalid tenantId format"
    );
  });
});
