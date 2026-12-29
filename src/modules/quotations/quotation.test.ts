import { describe, expect, it } from "vitest";
import { canTransitionQuotation } from "./quotation.service";

describe("quotation status state machine", () => {
  it("allows valid lifecycle transitions", () => {
    expect(canTransitionQuotation("DRAFT", "SENT")).toBe(true);
    expect(canTransitionQuotation("SENT", "ACCEPTED")).toBe(true);
    expect(canTransitionQuotation("ACCEPTED", "CONVERTED")).toBe(true);
  });

  it("blocks invalid transitions and edits after terminal states", () => {
    expect(canTransitionQuotation("DRAFT", "CONVERTED")).toBe(false);
    expect(canTransitionQuotation("REJECTED", "ACCEPTED")).toBe(false);
    expect(canTransitionQuotation("CONVERTED", "CANCELLED")).toBe(false);
  });
});
