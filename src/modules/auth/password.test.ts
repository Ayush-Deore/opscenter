import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("hashes and verifies a valid password", async () => {
    const hash = await hashPassword("Wholesale#2026");
    expect(hash).toContain(":");
    expect(await verifyPassword("Wholesale#2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("produces unique salted hashes for the same password", async () => {
    const h1 = await hashPassword("SamePass123");
    const h2 = await hashPassword("SamePass123");
    expect(h1).not.toBe(h2);
  });
});
