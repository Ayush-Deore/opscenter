import { describe, expect, it } from "vitest";
import {
  calculateDocumentTotals,
  CalculationError,
  determineTaxMode,
} from "./calculator";

describe("pricing & GST calculation engine", () => {
  it("determines intra-state vs inter-state tax mode case-insensitively", () => {
    expect(determineTaxMode("Maharashtra", " maharashtra ")).toBe("INTRA_STATE");
    expect(determineTaxMode("Maharashtra", "Gujarat")).toBe("INTER_STATE");
    expect(determineTaxMode("Maharashtra", null)).toBe("UNSPECIFIED");
  });

  it("calculates line discounts before tax with 50/50 CGST+SGST split", () => {
    const res = calculateDocumentTotals({
      sellerState: "Maharashtra",
      buyerState: "Maharashtra",
      lines: [
        {
          productId: "p1",
          quantity: 10,
          unitPrice: "100.00",
          discount: { type: "PERCENT", value: 10 },
          taxRate: 18,
        },
      ],
    });

    expect(res.taxMode).toBe("INTRA_STATE");
    expect(res.subtotal).toBe("1000.00");
    expect(res.totalLineDiscounts).toBe("100.00");
    expect(res.taxableTotal).toBe("900.00");
    expect(res.cgstTotal).toBe("81.00");
    expect(res.sgstTotal).toBe("81.00");
    expect(res.igstTotal).toBe("0.00");
    expect(res.grandTotal).toBe("1062.00");
  });

  it("allocates document-level discount proportionally across mixed tax lines", () => {
    const res = calculateDocumentTotals({
      sellerState: "Maharashtra",
      buyerState: "Karnataka",
      lines: [
        { productId: "p1", quantity: 1, unitPrice: "200.00", taxRate: 18 },
        { productId: "p2", quantity: 1, unitPrice: "100.00", taxRate: 5 },
      ],
      documentDiscount: { type: "FIXED", value: 30 },
    });

    expect(res.taxMode).toBe("INTER_STATE");
    expect(res.subtotal).toBe("300.00");
    expect(res.documentDiscountAmount).toBe("30.00");
    expect(res.taxableTotal).toBe("270.00");
    expect(res.lines[0].allocatedDocDiscount).toBe("20.00");
    expect(res.lines[0].taxableAmount).toBe("180.00");
    expect(res.lines[0].igstAmount).toBe("32.40");
    expect(res.lines[1].allocatedDocDiscount).toBe("10.00");
    expect(res.lines[1].taxableAmount).toBe("90.00");
    expect(res.lines[1].igstAmount).toBe("4.50");
    expect(res.totalTax).toBe("36.90");
    expect(res.grandTotal).toBe("306.90");
  });

  it("handles odd-paise CGST+SGST split without losing 1 paisa", () => {
    const res = calculateDocumentTotals({
      sellerState: "Delhi",
      buyerState: "Delhi",
      lines: [
        { productId: "p1", quantity: 1, unitPrice: "100.00", taxRate: 5 },
        { productId: "p2", quantity: 1, unitPrice: "1.00", taxRate: 5 },
      ],
    });
    // 5% of 1.00 = 0.05 -> CGST 0.03 + SGST 0.02 = 0.05
    expect(res.lines[1].taxAmount).toBe("0.05");
    expect(res.lines[1].cgstAmount).toBe("0.03");
    expect(res.lines[1].sgstAmount).toBe("0.02");
  });

  it("rejects negative quantities, >100% discounts, and excessive fixed discounts", () => {
    expect(() =>
      calculateDocumentTotals({
        lines: [{ productId: "p1", quantity: 0, unitPrice: 10, taxRate: 18 }],
      })
    ).toThrow(CalculationError);

    expect(() =>
      calculateDocumentTotals({
        lines: [
          {
            productId: "p1",
            quantity: 1,
            unitPrice: 100,
            discount: { type: "PERCENT", value: 120 },
            taxRate: 18,
          },
        ],
      })
    ).toThrow(CalculationError);

    expect(() =>
      calculateDocumentTotals({
        lines: [{ productId: "p1", quantity: 1, unitPrice: 100, taxRate: 18 }],
        documentDiscount: { type: "FIXED", value: 150 },
      })
    ).toThrow(CalculationError);
  });
});
