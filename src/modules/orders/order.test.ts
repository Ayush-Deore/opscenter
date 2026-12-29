import { describe, expect, it } from "vitest";
import { canTransitionOrder } from "./order.schemas";

describe("order lifecycle state machine", () => {
  it("allows valid forward transitions", () => {
    expect(canTransitionOrder("DRAFT", "SUBMITTED")).toBe(true);
    expect(canTransitionOrder("SUBMITTED", "CONFIRMED")).toBe(true);
    expect(canTransitionOrder("CONFIRMED", "PROCESSING")).toBe(true);
    expect(canTransitionOrder("PROCESSING", "READY_FOR_DISPATCH")).toBe(true);
    expect(canTransitionOrder("READY_FOR_DISPATCH", "DISPATCHED")).toBe(true);
    expect(canTransitionOrder("DISPATCHED", "DELIVERED")).toBe(true);
  });

  it("blocks skipping steps and terminal state edits", () => {
    expect(canTransitionOrder("DRAFT", "DELIVERED")).toBe(false);
    expect(canTransitionOrder("PROCESSING", "CANCELLED")).toBe(false);
    expect(canTransitionOrder("DELIVERED", "CANCELLED")).toBe(false);
    expect(canTransitionOrder("CANCELLED", "CONFIRMED")).toBe(false);
  });
});
