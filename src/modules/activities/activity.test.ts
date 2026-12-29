import { describe, expect, it } from "vitest";
import { createActivitySchema } from "./activity.service";

describe("activities schema", () => {
  it("validates a customer follow-up activity", () => {
    const parsed = createActivitySchema.safeParse({
      customerId: "11111111-1111-4111-8111-111111111111",
      type: "FOLLOW_UP",
      priority: "HIGH",
      subject: "Confirm Diwali stock order",
      dueAt: "2026-12-30",
    });
    expect(parsed.success).toBe(true);
  });
});
