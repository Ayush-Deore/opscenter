import { describe, expect, it } from "vitest";
import { recordPaymentSchema, sumNetRecordedPayments } from "./payment.service";

describe("payments module", () => {
  it("computes net recorded payments across positive entries and reversals", () => {
    expect(
      sumNetRecordedPayments([
        { amount: "5000.00" },
        { amount: "2500.50" },
        { amount: "-2500.50" },
      ])
    ).toBe("5000.00");
  });

  it("requires either orderId or externalInvoiceRef", () => {
    expect(
      recordPaymentSchema.safeParse({
        amount: 1000,
        paymentDate: "2026-12-29",
      }).success
    ).toBe(false);

    expect(
      recordPaymentSchema.safeParse({
        externalInvoiceRef: "INV-2026-009",
        amount: 1000,
        paymentDate: "2026-12-29",
      }).success
    ).toBe(true);
  });
});
