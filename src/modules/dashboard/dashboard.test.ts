import { describe, expect, it } from "vitest";
import {
  computeConversionRate,
  CONFIRMED_ORDER_STATUSES,
  formatTenantMoney,
} from "./dashboard.service";

describe("dashboard helpers", () => {
  it("excludes DRAFT, SUBMITTED, and CANCELLED from confirmed order value statuses", () => {
    expect(CONFIRMED_ORDER_STATUSES).toContain("CONFIRMED");
    expect(CONFIRMED_ORDER_STATUSES).toContain("DELIVERED");
    expect(CONFIRMED_ORDER_STATUSES).not.toContain("DRAFT");
    expect(CONFIRMED_ORDER_STATUSES).not.toContain("SUBMITTED");
    expect(CONFIRMED_ORDER_STATUSES).not.toContain("CANCELLED");
  });

  it("computes conversion rate only when quotations exist", () => {
    expect(computeConversionRate(0, 0)).toBeNull();
    expect(computeConversionRate(4, 1)).toBe("25.0");
  });

  it("formats INR currency cleanly", () => {
    const formatted = formatTenantMoney("12500.50", "INR");
    expect(formatted).toContain("12,500.50");
  });
});
